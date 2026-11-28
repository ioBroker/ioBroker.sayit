const assert = require('node:assert');
const { convertOutput, messageOutput, OUTPUT_FIELDS, routeOutputs, withIds } = require('../build/lib/outputs');
const jsonConfig = require('../admin/jsonConfig.json');
const ioPackage = require('../io-package.json');

/** FORBIDDEN_CHARS of js-controller: the characters that are not allowed in an ID */
const FORBIDDEN = /[^._\-/ :!#$%&()+=@^{}|~\p{Ll}\p{Lu}\p{Nd}]+/gu;

const fully = { name: 'Küche', type: 'fully', fullyDevice: 'fullybrowser.0.Kitchen' };
const browser = { name: 'Browser', type: 'browser', browserInstance: 'FFFFFFFF' };
const bluetooth = { name: 'Bad', type: 'bluetoothPlayer', bluetoothPlayerDevice: 'bluetooth-player.0' };
const phone = { name: 'Telefon', type: 'asterisk', asteriskInstance: 'asterisk.0', playAll: false };
const off = { name: 'Aus', type: 'sonos', sonosDevice: 'sonos.0.root.1', enabled: false };

describe('outputs', () => {
    it('converts the single output of the older versions', () => {
        const output = convertOutput({
            ...ioPackage.native,
            type: 'fully',
            fullyDevice: 'fullybrowser.0.Kitchen',
            announce: 'gong.mp3',
            engine: 'de',
            cache: true,
        });
        assert.strictEqual(output.type, 'fully');
        assert.strictEqual(output.name, 'fully');
        assert.strictEqual(output.enabled, true);
        assert.strictEqual(output.playAll, true);
        assert.strictEqual(output.fullyDevice, 'fullybrowser.0.Kitchen');
        assert.strictEqual(output.announce, 'gong.mp3');
        // The voice and the cache belong to all outputs
        assert.strictEqual(output.engine, undefined);
        assert.strictEqual(output.cache, undefined);
        assert.strictEqual(convertOutput({}).type, 'system');
    });

    it('gives the outputs unique IDs made of their names', () => {
        const outputs = withIds(
            [
                { name: 'Küche', type: 'fully' },
                { name: 'Bad oben', type: 'browser' },
                { name: 'küche', type: 'sonos' },
                { name: '', type: 'mpd' },
                { name: 'a.b*c', type: 'kodi' },
            ],
            FORBIDDEN,
        );
        assert.deepStrictEqual(
            outputs.map(o => o.id),
            ['Küche', 'Bad_oben', 'küche_2', 'mpd', 'a_b_c'],
        );
    });

    it('plays on all outputs that play the texts for all', () => {
        const all = [fully, browser, bluetooth, phone, off];
        assert.deepStrictEqual(
            routeOutputs(all).map(o => o.name),
            ['Küche', 'Browser', 'Bad'],
        );
        // An option of a type, which no output has, changes nothing (as before with one output)
        assert.deepStrictEqual(
            routeOutputs(all, { sonosDevice: 'sonos.0.root.2' }).map(o => o.name),
            ['Küche', 'Browser', 'Bad'],
        );
        // Empty options do not choose an output
        assert.deepStrictEqual(
            routeOutputs(all, { fullyDevice: '', browserVis: '' }).map(o => o.name),
            ['Küche', 'Browser', 'Bad'],
        );
    });

    it('plays only on the output, whose device the message chooses', () => {
        const all = [fully, { ...fully, name: 'Flur' }, browser, phone];
        assert.deepStrictEqual(
            routeOutputs(all, { fullyDevice: 'fullybrowser.0.Bath' }).map(o => o.name),
            ['Küche'],
        );
        // Also an output, which does not play the texts for all
        assert.deepStrictEqual(
            routeOutputs(all, { asteriskTelnr: '0123' }).map(o => o.name),
            ['Telefon'],
        );
        assert.deepStrictEqual(
            routeOutputs(all, { fullyDevice: 'fullybrowser.0.Bath', browserVis: '2' }).map(o => o.name),
            ['Küche', 'Browser'],
        );
        assert.deepStrictEqual(routeOutputs([off], { sonosDevice: 'sonos.0.root.1' }), []);
    });

    it('builds the output of a message with a type (the test button)', () => {
        const outputs = withIds([fully, { ...fully, name: 'Flur', fullyDevice: 'fullybrowser.0.Floor' }], FORBIDDEN);
        const test = messageOutput(outputs, { type: 'fully', name: 'Flur', announce: '', volume: 30 });
        assert.strictEqual(test.id, 'Flur');
        assert.strictEqual(test.fullyDevice, 'fullybrowser.0.Floor');
        assert.strictEqual(test.volume, 30);
        assert.strictEqual(test.announce, '');
        assert.strictEqual(test.enabled, true);

        const other = messageOutput(outputs, { type: 'sonos', sonosDevice: 'sonos.0.root.1' });
        assert.strictEqual(other.type, 'sonos');
        assert.strictEqual(other.name, 'sonos');
        assert.strictEqual(other.sonosDevice, 'sonos.0.root.1');
    });

    it('has every setting of an output in the dialog and in io-package', () => {
        const accordion = jsonConfig.items._outputs.items.outputs;
        assert.strictEqual(accordion.type, 'accordion');
        const attrs = accordion.items.map(item => item.attr);
        for (const field of OUTPUT_FIELDS) {
            assert.ok(attrs.includes(field), `${field} is missing in the dialog`);
            assert.ok(field in ioPackage.native, `${field} is missing in io-package.json`);
        }
        assert.ok(Array.isArray(ioPackage.native.outputs));
        // The test button sends the output and the web server, which all outputs share
        const test = accordion.items.find(item => item.attr === '_test');
        assert.ok(test.jsonData.includes('globalData.webInstance'));
    });
});
