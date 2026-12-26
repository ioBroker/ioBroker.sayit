const assert = require('node:assert');
const setup = require('@iobroker/legacy-testing');

let objects = null;
let states = null;
let onStateChanged = null;

const adapterShortName = setup.adapterName.substring(setup.adapterName.indexOf('.') + 1);
const runningMode = require('../io-package.json').common.mode;

function checkConnectionOfAdapter(cb, counter) {
    counter ||= 0;
    console.log('Try check #' + counter);
    if (counter > 30) {
        cb?.('Cannot check connection');
        return;
    }

    states.getState(`system.adapter.${adapterShortName}.0.alive`, (err, state) => {
        if (err) {
            console.error(err);
        }
        if (state?.val) {
            cb?.();
        } else {
            setTimeout(() => checkConnectionOfAdapter(cb, counter + 1), 1000);
        }
    });
}

describe(`Test ${adapterShortName} adapter`, function () {
    before(`Test ${adapterShortName} adapter: Start js-controller`, function (_done) {
        this.timeout(600000); // because of first install from npm

        setup.setupController(async () => {
            const config = await setup.getAdapterConfig();
            // enable adapter
            config.common.enabled = true;
            config.common.loglevel = 'debug';

            config.native.announce = 'gong.mp3';
            // Like an instance of an older version (5.x), which has one output and is converted from version 1 already
            config.native.convertedV1toV2 = true;

            await setup.setAdapterConfig(config.common, config.native);

            setup.startController(
                true,
                (id, obj) => {},
                (id, state) => onStateChanged && onStateChanged(id, state),
                (_objects, _states) => {
                    objects = _objects;
                    states = _states;
                    _done();
                },
            );
        });
    });

    it(`Test ${adapterShortName} instance object: it must exists`, function (done) {
        objects.getObject(`system.adapter.${adapterShortName}.0`, function (err, obj) {
            assert.strictEqual(err, null, `Cannot read the instance object: ${err}`);
            assert.ok(obj, `Object system.adapter.${adapterShortName}.0 not found`);
            assert.strictEqual(typeof obj, 'object', `Object system.adapter.${adapterShortName}.0 is not an object`);
            done();
        });
    });

    it(`Test ${adapterShortName} adapter: Check if adapter started`, function (done) {
        this.timeout(60000);
        checkConnectionOfAdapter(res => {
            res && console.log(res);
            if (runningMode === 'daemon') {
                assert.notStrictEqual(res, 'Cannot check connection', 'Adapter is not alive');
            } else {
                //??
            }
            done();
        });
    });
    /**/

    it(`Test ${adapterShortName} adapter: the single output becomes the first output`, function (done) {
        this.timeout(60000);
        const check = counter =>
            objects.getObject(`system.adapter.${adapterShortName}.0`, (err, obj) => {
                if (obj?.native?.outputsConverted && obj.native.outputs?.length) {
                    assert.strictEqual(obj.native.outputs.length, 1);
                    assert.strictEqual(obj.native.outputs[0].type, 'system');
                    assert.strictEqual(obj.native.outputs[0].announce, 'gong.mp3');
                    assert.strictEqual(obj.native.outputs[0].enabled, true);
                    // The old attributes stay for a downgrade
                    assert.strictEqual(obj.native.type, 'system');
                    done();
                } else if (counter > 50) {
                    done(new Error('The output was not converted'));
                } else {
                    setTimeout(() => check(counter + 1), 1000);
                }
            });
        check(0);
    });

    it(`Test ${adapterShortName} adapter: every active output has its state`, function (done) {
        this.timeout(90000);
        const check = counter =>
            objects.getObject(`${adapterShortName}.0.outputs.system.text`, (err, obj) => {
                if (obj) {
                    assert.strictEqual(obj.type, 'state');
                    assert.strictEqual(obj.common.write, true);
                    done();
                } else if (counter > 50) {
                    done(new Error(`${adapterShortName}.0.outputs.system.text was not created`));
                } else {
                    setTimeout(() => check(counter + 1), 1000);
                }
            });
        // js-controller restarts the instance after the conversion of the settings, the test does it itself
        setup.stopAdapter(() =>
            // Otherwise, the new process finds the old one still alive and terminates
            states.setState(`system.adapter.${adapterShortName}.0.alive`, { val: false, ack: true }, () =>
                setTimeout(() => {
                    setup.startAdapter(objects, states);
                    check(0);
                }, 1000),
            ),
        );
    });

    it(`Test ${adapterShortName} adapter: starts with an output for the web server, but without a web instance`, function (done) {
        this.timeout(90000);
        const check = counter =>
            objects.getObject(`${adapterShortName}.0.outputs.satellites.text`, (err, obj) => {
                if (obj) {
                    done();
                } else if (counter > 50) {
                    done(new Error('The instance did not start without a web instance'));
                } else {
                    setTimeout(() => check(counter + 1), 1000);
                }
            });
        setup.stopAdapter(() =>
            objects.getObject(`system.adapter.${adapterShortName}.0`, (err, obj) => {
                obj.native.webInstance = '';
                obj.native.outputs.push({
                    name: 'satellites',
                    type: 'assistant',
                    assistantDevice: 'assistant.0',
                    enabled: true,
                    playAll: true,
                });
                objects.setObject(obj._id, obj, () =>
                    states.setState(`system.adapter.${adapterShortName}.0.alive`, { val: false, ack: true }, () =>
                        setTimeout(() => {
                            setup.startAdapter(objects, states);
                            check(0);
                        }, 1000),
                    ),
                );
            }),
        );
    });

    /*
    PUT YOUR OWN TESTS HERE USING
    it('Testname', function ( done) {
        ...
    });

    You can also use "sendTo" method to send messages to the started adapter
*/

    after(`Test ${adapterShortName} adapter: Stop js-controller`, function (done) {
        this.timeout(10000);

        setup.stopController(normalTerminated => {
            console.log(`Adapter normal terminated: ${normalTerminated}`);
            done();
        });
    });
});
