"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROUTING_OPTIONS = exports.WEB_SERVER_TYPES = exports.OUTPUT_FIELDS = void 0;
exports.convertOutput = convertOutput;
exports.isActive = isActive;
exports.withIds = withIds;
exports.routeOutputs = routeOutputs;
exports.messageOutput = messageOutput;
/** Attributes of the configuration, which belong to one output (all others belong to the voice) */
exports.OUTPUT_FIELDS = [
    'type',
    'systemCommand',
    'systemPlayer',
    'sonosDevice',
    'heosDevice',
    'squeezeboxDevice',
    'wiimDevice',
    'assistantDevice',
    'bluetoothPlayerDevice',
    'alexaDevice',
    'alexaCommand',
    'boseInstance',
    'boseAppKey',
    'kodiInstance',
    'asteriskInstance',
    'asteriskTelnr',
    'asteriskCallerId',
    'asteriskRepeat',
    'fullyDevice',
    'mpdInstance',
    'googleHomeServer',
    'chromecastDevice',
    'mp24Server',
    'ftpPort',
    'ftpUser',
    'ftpPassword',
    'browserInstance',
    'browserVis',
    'browserAuraInstance',
    'announce',
    'annoTimeout',
    'annoDuration',
    'annoVolume',
    'volume',
];
/** Output types, which load the file from the web server (web adapter) */
exports.WEB_SERVER_TYPES = [
    'sonos',
    'heos',
    'squeezebox',
    'wiim',
    'assistant',
    'bose',
    'kodi',
    'fully',
    'chromecast',
    'mpd',
    'googleHome',
];
/**
 * Options of "say", which choose the device of an output type. A message with such an option plays only on the
 * outputs of that type, as it names the device (e.g. {text, fullyDevice: "fullybrowser.0.Bath"}).
 */
exports.ROUTING_OPTIONS = {
    browser: ['browserInstance', 'browserVis', 'browserAuraInstance'],
    sonos: ['sonosDevice'],
    heos: ['heosDevice'],
    squeezebox: ['squeezeboxDevice'],
    wiim: ['wiimDevice'],
    assistant: ['assistantDevice'],
    bluetoothPlayer: ['bluetoothPlayerDevice'],
    alexa: ['alexaDevice'],
    bose: ['boseInstance'],
    kodi: ['kodiInstance'],
    asterisk: ['asteriskInstance', 'asteriskTelnr'],
    fully: ['fullyDevice'],
    mpd: ['mpdInstance'],
    chromecast: ['chromecastDevice'],
    googleHome: ['googleHomeServer'],
    mp24: ['mp24Server'],
    mp24ftp: ['mp24Server'],
};
/**
 * True if an option of a message has a value. An empty string means "not given", like in the settings.
 *
 * @param value Value of the option
 * @returns True if the option is given
 */
function isGiven(value) {
    return value !== undefined && value !== null && value !== '';
}
/**
 * The output of the settings of the versions up to 5.9.0, which had one output per instance
 *
 * @param config Configuration of the instance
 * @returns The output with the same settings, named after its type
 */
function convertOutput(config) {
    const output = {};
    for (const field of exports.OUTPUT_FIELDS) {
        if (config[field] !== undefined) {
            output[field] = config[field];
        }
    }
    const type = config.type || 'system';
    return { ...output, type, name: type, enabled: true, playAll: true };
}
/**
 * True if the output plays
 *
 * @param output Output of the settings
 * @returns False if the output is switched off
 */
function isActive(output) {
    return output.enabled !== false;
}
/**
 * Give every output the ID of its states, made of its name: "Bad oben" gets "Bad_oben". Equal names get "_2", "_3".
 *
 * @param outputs Outputs of the settings
 * @param forbidden Characters that are not allowed in an ID (FORBIDDEN_CHARS of the adapter)
 * @returns Copies of the outputs with "id"
 */
function withIds(outputs, forbidden) {
    const used = new Set();
    return outputs.map((output, i) => {
        let base = (output.name || '')
            .trim()
            .replace(forbidden, '_')
            .replace(/[.\s*?]+/g, '_')
            .replace(/^_+|_+$/g, '');
        base ||= output.type || `output${i + 1}`;
        let id = base;
        for (let n = 2; used.has(id.toLowerCase()); n++) {
            id = `${base}_${n}`;
        }
        used.add(id.toLowerCase());
        return { ...output, id };
    });
}
/**
 * The outputs that play a text: the outputs of the type whose device the options choose (one of each type),
 * otherwise all outputs that play the texts for all.
 *
 * @param outputs Outputs of the settings
 * @param options Options of the "say" message, if any
 * @returns The outputs to play on
 */
function routeOutputs(outputs, options) {
    const active = outputs.filter(isActive);
    if (options) {
        const types = new Set();
        const chosen = active.filter(output => {
            if (types.has(output.type) || !exports.ROUTING_OPTIONS[output.type]?.some(option => isGiven(options[option]))) {
                return false;
            }
            types.add(output.type);
            return true;
        });
        if (chosen.length) {
            return chosen;
        }
    }
    return active.filter(output => output.playAll !== false);
}
/**
 * The output of a message that names the output type itself, like the test button of an output or
 * {text, type: "sonos", sonosDevice: ...}: the settings of the message, completed by the output of the settings
 * with that name or type.
 *
 * @param outputs Outputs of the settings
 * @param options Options of the message with "type"
 * @returns The output, which exists only for this message
 */
function messageOutput(outputs, options) {
    const type = options.type;
    const base = (typeof options.name === 'string' && outputs.find(o => o.name === options.name && o.type === type)) ||
        outputs.find(o => isActive(o) && o.type === type) ||
        outputs.find(o => o.type === type);
    const own = {};
    for (const field of exports.OUTPUT_FIELDS) {
        if (options[field] !== undefined) {
            own[field] = options[field];
        }
    }
    return {
        ...base,
        ...own,
        type,
        name: base?.name || type,
        id: base?.id || type,
        enabled: true,
    };
}
//# sourceMappingURL=outputs.js.map