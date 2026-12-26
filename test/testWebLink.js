const assert = require('node:assert');
const Speech2Device = require('../build/lib/speech2device').default;

const SATELLITES = { name: 'Tablet', type: 'assistant', assistantDevice: 'assistant.0' };
const NO_INSTANCE = 'No web instance selected';

/** Adapter and options with the functions, which are used to play a file of the ioBroker storage on the satellites */
function create(config, webLink = '') {
    const written = {};
    const log = () => {};
    const adapter = {
        config,
        log: { debug: log, info: log, warn: log, error: log },
        // js-controller rejects such IDs with an exception
        getForeignObjectAsync: async id => {
            if (id.endsWith('.')) {
                throw new Error(`The id "${id}" is invalid. Ids are not allowed to end in "."`);
            }
            return { _id: id, native: {} };
        },
        setForeignStateAsync: async (id, val) => {
            written[id] = val;
        },
        fileExistsAsync: async () => true,
        readFileAsync: async () => ({ file: Buffer.from('mp3') }),
    };
    const options = {
        MP3FILE: 'say.mp3',
        outFileExt: 'mp3',
        sayLastVolume: 70,
        singleOutput: true,
        webLink,
        getWebLink: (obj, webServer, webInstance) => {
            if (!webInstance) {
                options.webLinkError = NO_INSTANCE;
                return '';
            }
            return `http://${webServer}:8082`;
        },
    };
    return { device: new Speech2Device(adapter, options), written };
}

const task = testOptions => ({ text: '/sayit.0/tts.userfiles/gong.mp3', output: SATELLITES, testOptions });

describe('link to the web server', () => {
    it('reports that no web instance is selected (test button)', async () => {
        const { device, written } = create({ webInstance: '', webServer: '' });
        const props = task({ type: 'assistant', assistantDevice: 'assistant.0', webInstance: '', webServer: '' });
        assert.strictEqual(await device.playFile(props), false);
        assert.strictEqual(props.failure, NO_INSTANCE);
        assert.deepStrictEqual(written, {});
    });

    it('reports that no web instance is selected (text of a state)', async () => {
        const { device } = create({ webInstance: '', webServer: '' });
        const props = task();
        assert.strictEqual(await device.playFile(props), false);
        assert.strictEqual(props.failure, NO_INSTANCE);
    });

    it('uses the web instance of the test before the settings are saved', async () => {
        const { device, written } = create({ webInstance: '', webServer: '' });
        const props = task({ type: 'assistant', webInstance: 'web.0', webServer: '10.0.0.1' });
        assert.strictEqual(await device.playFile(props), true);
        assert.match(written['assistant.0.tts.text'], /^http:\/\/10\.0\.0\.1:8082\/sayit\.0\/tts\.userfiles\/gong\.mp3/);
    });

    it('uses the link of the saved settings', async () => {
        const { device, written } = create({ webInstance: 'web.0', webServer: '10.0.0.1' }, 'http://saved:8082');
        assert.strictEqual(await device.playFile(task()), true);
        assert.match(written['assistant.0.tts.text'], /^http:\/\/saved:8082\/sayit\.0\//);
    });
});
