/**
 * The outputs of an instance: one instance plays a text on several outputs at once (e.g. a Fully
 * Kiosk tablet, the browsers and Bluetooth speakers). Only the voice (engine, cache) is the same for all of them.
 * The functions here have no access to the adapter, so they can be tested without ioBroker.
 */
import type { OutputField, SayItAdapterConfig, SayItOutput, TestOptions } from '../types';

type OutputType = SayItAdapterConfig['type'];

/** Attributes of the configuration, which belong to one output (all others belong to the voice) */
export const OUTPUT_FIELDS: OutputField[] = [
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
export const WEB_SERVER_TYPES: OutputType[] = [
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
export const ROUTING_OPTIONS: Partial<Record<OutputType, (keyof TestOptions)[]>> = {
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
function isGiven(value: unknown): boolean {
    return value !== undefined && value !== null && value !== '';
}

/**
 * The output of the settings of the versions up to 5.9.0, which had one output per instance
 *
 * @param config Configuration of the instance
 * @returns The output with the same settings, named after its type
 */
export function convertOutput(config: Partial<SayItAdapterConfig>): SayItOutput {
    const output: Record<string, unknown> = {};
    for (const field of OUTPUT_FIELDS) {
        if (config[field] !== undefined) {
            output[field] = config[field];
        }
    }
    const type: OutputType = config.type || 'system';
    return { ...output, type, name: type, enabled: true, playAll: true };
}

/**
 * True if the output plays
 *
 * @param output Output of the settings
 * @returns False if the output is switched off
 */
export function isActive(output: SayItOutput): boolean {
    return output.enabled !== false;
}

/**
 * Give every output the ID of its states, made of its name: "Bad oben" gets "Bad_oben". Equal names get "_2", "_3".
 *
 * @param outputs Outputs of the settings
 * @param forbidden Characters that are not allowed in an ID (FORBIDDEN_CHARS of the adapter)
 * @returns Copies of the outputs with "id"
 */
export function withIds(outputs: SayItOutput[], forbidden: RegExp): SayItOutput[] {
    const used = new Set<string>();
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
export function routeOutputs(outputs: SayItOutput[], options?: Partial<TestOptions>): SayItOutput[] {
    const active = outputs.filter(isActive);
    if (options) {
        const types = new Set<OutputType>();
        const chosen = active.filter(output => {
            if (types.has(output.type) || !ROUTING_OPTIONS[output.type]?.some(option => isGiven(options[option]))) {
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
export function messageOutput(outputs: SayItOutput[], options: Partial<TestOptions> & { name?: unknown }): SayItOutput {
    const type = options.type as OutputType;
    const base =
        (typeof options.name === 'string' && outputs.find(o => o.name === options.name && o.type === type)) ||
        outputs.find(o => isActive(o) && o.type === type) ||
        outputs.find(o => o.type === type);
    const own: Record<string, unknown> = {};
    for (const field of OUTPUT_FIELDS) {
        if (options[field as keyof TestOptions] !== undefined) {
            own[field] = options[field as keyof TestOptions];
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
