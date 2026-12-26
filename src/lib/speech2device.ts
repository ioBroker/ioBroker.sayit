import { platform } from 'node:os';
import { normalize, join, extname } from 'node:path';
import { exec, spawn } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import jsftp from 'jsftp';
import axios from 'axios';
// @ts-expect-error no types
import { Client as GHClient, DefaultMediaReceiver } from 'castv2-client';

import type { SayItAdapterConfig, SayItDeviceProps, UploadResult } from '../types';

/** Values and functions shared with the adapter instance */
interface Speech2DeviceOptions {
    /** Absolute name of the file, where the generated speech is stored */
    MP3FILE: string;
    /** Extension of the generated files: "mp3" or "ogg" */
    outFileExt: string;
    /** Link to the web server, like "http://192.168.1.1:8082" */
    webLink: string;
    /** Why the last call of getWebLink returned no link */
    webLinkError?: string;
    /** Last volume set by the adapter in percent (0..100) */
    sayLastVolume: number;
    /** True if the instance has only one output. Then the output "system" shows the volume of a text in "tts.volume" */
    singleOutput: boolean;
    /** Build the link to the web server from the instance object of the web adapter */
    getWebLink: (
        instance: ioBroker.InstanceObject | null | undefined,
        webServer: string,
        webInstance: `${string}.${number}`,
    ) => string;
}

export default class Speech2Device {
    private adapter: ioBroker.Adapter;
    private options: Speech2DeviceOptions;
    private readonly MP3FILE: string;
    /** True if the vis.0 objects exist. Null if it was not checked yet */
    private vis1exist: boolean | null = null;
    /** True if the vis-2.0 objects exist. Null if it was not checked yet */
    private vis2exist: boolean | null = null;
    /** ID of the Aura state that was found, or null if not checked yet or not found */
    private auraExist: string | null = null;
    /** ID of the Aura state that was not found and already reported, to log the error only once */
    private auraMissing: string | null = null;
    /** Settings of the instance. Only the web server is read here, the outputs have their own settings */
    private config: SayItAdapterConfig;
    /**
     * Volume of the host set by the output "system" or "windows". As before, the host is taken to be at the initial
     * volume (70), so the start does not change the volume of the host unless "tts.volume" is another one.
     */
    #hostVolume: number | undefined;
    /**
     * The task of the output that is playing now. Several outputs play at the same time, so the reason why one of
     * them did not play must be kept with its own task.
     */
    readonly #playing = new AsyncLocalStorage<SayItDeviceProps>();

    constructor(adapter: ioBroker.Adapter, options: Speech2DeviceOptions) {
        this.adapter = adapter;
        this.options = options;
        this.MP3FILE = options.MP3FILE;
        this.config = adapter.config as SayItAdapterConfig;
        this.#hostVolume = options.sayLastVolume;
    }

    /**
     * Keep the reason why the output does not play for the caller of playFile
     *
     * @param text the reason
     */
    #setFailure(text: string): void {
        const props = this.#playing.getStore();
        if (props) {
            props.failure = text;
        }
    }

    /**
     * Log why the output does not play and keep the reason for the caller of playFile
     *
     * @param text the reason
     * @param level level of the log
     * @returns always false
     */
    #fail(text: string, level: 'warn' | 'error' = 'warn'): false {
        this.adapter.log[level](text);
        this.#setFailure(text);
        return false;
    }

    /**
     * Try to read a file from the ioBroker file storage, like "sayit.0/tts.userfiles/gong.mp3"
     *
     * @param fileName Name of the file in the ioBroker file storage
     * @returns Content of the file or null if it is not a file in the ioBroker file storage
     */
    async #getFileInStates(fileName: string): Promise<null | Buffer | string> {
        if (fileName.match(/^\/?[-_\w]+\.\d+\//)) {
            if (fileName.startsWith('/')) {
                fileName = fileName.substring(1);
            }
            // maybe it is "sayit.0/tts.userfiles/gong.mp3"
            const parts = fileName.split('/');
            const id = parts[0];
            parts.splice(0, 1);
            const file = parts.join('/');
            let data;
            try {
                data = await this.adapter.readFileAsync(id, file);
                return data?.file;
            } catch (e) {
                this.adapter.log.warn(`Cannot read length of file ${fileName}: ${e}`);
            }
        }
        return null;
    }

    /**
     * Execute a command in the shell and wait till it is finished.
     * A shell is required here, because the user could configure his own play command.
     *
     * @param cmd Command to execute
     * @param args Optional arguments, which will be appended to the command
     * @param cwd Working directory for the command
     */
    async #exec(cmd: string, args?: string[], cwd?: string): Promise<void> {
        return new Promise<void>((resolve: null | (() => void), reject: null | ((error: Error) => void)) => {
            try {
                const _cmd = `${cmd}${args?.length ? ` ${args.join(' ')}` : ''}`;
                this.adapter.log.debug(`Execute ${_cmd}`);
                const ls = exec(_cmd, { cwd }, error => {
                    if (!error) {
                        resolve?.();
                    } else {
                        reject?.(new Error(`Exit code ${error.code}: ${error.message}`));
                    }
                    reject = null;
                    resolve = null;
                });

                ls.on('error', e => {
                    this.adapter.log.error(`sayIt.play: there was an error while playing the file: ${e.toString()}`);
                    reject?.(e);
                    reject = null;
                    resolve = null;
                });

                ls.stdout?.on('data', data => this.adapter.log.debug(`stdout: ${data}`));
                ls.stderr?.on('data', data => this.adapter.log.debug(`stderr: ${data}`));
            } catch (e) {
                reject?.(e as Error);
                reject = null;
                resolve = null;
            }
        });
    }

    /**
     * Execute an external program without a shell and wait till it is finished
     *
     * @param cmd Name of the executable
     * @param args Arguments of the executable
     * @param ignoreErrorCode If true, a non-zero exit code will not be treated as an error
     */
    async #spawn(cmd: string, args: string[], ignoreErrorCode?: boolean): Promise<void> {
        return new Promise<void>((resolve: null | (() => void), reject: null | ((error: Error) => void)) => {
            try {
                this.adapter.log.debug(`Execute ${cmd} ${args.join(' ')}`);
                const ls = spawn(cmd, args);

                ls.on('error', e => {
                    this.adapter.log.debug(`Cannot execute "${cmd}": ${e.toString()}`);
                    reject?.(new Error(`Cannot execute "${cmd}": ${e.toString()}`));
                    reject = null;
                    resolve = null;
                });

                ls.stdout.on('data', data => this.adapter.log.debug(`stdout: ${data}`));
                ls.stderr.on('data', data => this.adapter.log.debug(`stderr: ${data}`));
                ls.on('close', code => {
                    if (!code || ignoreErrorCode) {
                        resolve?.();
                    } else {
                        reject?.(new Error(`Exit code: ${code}`));
                    }
                    reject = null;
                    resolve = null;
                });
            } catch (e) {
                reject?.(e as Error);
                reject = null;
                resolve = null;
            }
        });
    }

    /**
     * Store the file to say in the "tts.mp3" (or "tts.ogg") file of this instance,
     * so it could be played by a browser or by an external device over the web server.
     * Sound files (like the announcement gong) are stored in the "tts.sound.<ext>" file instead,
     * so the following text cannot overwrite the sound before the device has downloaded it.
     *
     * All outputs that play the same text at the same time share one upload (props.uploads), so the file is written
     * once and cannot be rewritten while a device downloads it.
     *
     * @param props Text and options of the task
     * @param saveToDisk If true, the file will be stored on the disk too (required for FTP and system player)
     * @returns Link to the file in the ioBroker file storage and the name of the file on the disk
     */
    #uploadToStates(props: SayItDeviceProps, saveToDisk?: boolean): Promise<UploadResult> {
        const key = `${Speech2Device.isPlayFile(props.text) ? 'sound' : 'speech'}|${saveToDisk ? 1 : 0}|${this.#speechSource(props)}`;
        const known = props.uploads?.get(key);
        if (known) {
            return known;
        }
        // Different sounds at the same time (like the gongs of two outputs) need files of their own
        const sounds = props.uploads ? [...props.uploads.keys()].filter(k => k.startsWith('sound|')).length : 0;
        const upload = this.#upload(props, saveToDisk, sounds);
        props.uploads?.set(key, upload);
        return upload;
    }

    /**
     * Upload the file to play, see #uploadToStates
     *
     * @param props Text and options of the task
     * @param saveToDisk If true, the file will be stored on the disk too
     * @param soundIndex Number of the other sounds uploaded for the same task: "tts.sound.<n>.<ext>" from the second
     * @returns Link to the file in the ioBroker file storage and the name of the file on the disk
     */
    async #upload(props: SayItDeviceProps, saveToDisk: boolean | undefined, soundIndex: number): Promise<UploadResult> {
        const text = this.#speechSource(props);
        let fileData;
        let fileName;
        const data = await this.#getFileInStates(text);
        if (data) {
            if (saveToDisk) {
                try {
                    writeFileSync(this.MP3FILE, typeof data === 'string' ? Buffer.from(data, 'binary') : data);
                } catch (e) {
                    throw new Error(`Cannot save file "${this.MP3FILE}" to disk: ${e.toString()}`);
                }
            }

            return {
                fileInDB: `${text.startsWith('/') ? text : `/${text}`}?ts=${Date.now()}`,
                fileOnDisk: saveToDisk ? this.MP3FILE : null,
            };
        } else if (Speech2Device.isPlayFile(text)) {
            fileName = normalize(text);
        } else {
            fileName = this.MP3FILE;
        }

        try {
            fileData = readFileSync(fileName);
        } catch (e) {
            throw new Error(`Cannot upload file "${fileName}" to state: ${e.toString()}`);
        }

        // "props.text" is the name of the sound file, if a sound file must be played and not a generated text
        const file = Speech2Device.isPlayFile(props.text)
            ? `tts.sound${soundIndex ? `.${soundIndex}` : ''}${extname(fileName).toLowerCase()}`
            : `tts.${this.options.outFileExt}`;

        await this.adapter.writeFileAsync(this.adapter.namespace, file, fileData);
        return {
            fileInDB: `/${this.adapter.namespace}/${file}?ts=${Date.now()}`,
            fileOnDisk: fileName,
        };
    }

    /**
     * Check if the given text is a name of a sound file and must be played instead of being spoken
     *
     * @param text Text to say or the name of the file to play
     * @returns True if the text is a name of a mp3, wav or ogg file
     */
    static isPlayFile(text: string): boolean {
        if (text.length > 4) {
            const ext = text.substring(text.length - 4).toLowerCase();
            if (ext === '.mp3' || ext === '.wav' || ext === '.ogg') {
                return true;
            }
        }
        return false;
    }

    /**
     * Get the source to play: the generated or cached file for a text, or the sound file itself
     *
     * @param props Text, type and options of the task
     * @returns Name of the file on the disk or the text/sound file name
     */
    #speechSource(props: SayItDeviceProps): string {
        return props.fileName && !Speech2Device.isPlayFile(props.text) ? props.fileName : props.text;
    }

    /**
     * Play the file in all browsers, where vis or vis-2 is opened
     *
     * @param props Text, type and options of the task
     * @returns True if the file was sent to at least one vis version
     */
    async #sayItBrowser(props: SayItDeviceProps): Promise<boolean> {
        const result = await this.#uploadToStates(props);

        const browserInstance = props.testOptions?.browserInstance || props.output.browserInstance;
        const browserVis =
            props.testOptions?.browserVis === undefined ? props.output.browserVis : props.testOptions.browserVis;

        if (browserVis === 'aura') {
            return this.#sayItAura(props, result.fileInDB, browserInstance);
        }

        // check if vis.0.control.command exists
        if (!browserVis || browserVis === '1') {
            try {
                if (this.vis1exist === null) {
                    this.vis1exist = !!(await this.adapter.getForeignObjectAsync('vis.0.control.command'));
                    if (!this.vis1exist) {
                        this.adapter.log.error('Cannot control browser via vis(1), because no vis.0.* objects found');
                    }
                }
                if (this.vis1exist) {
                    await this.adapter.setForeignStateAsync('vis.0.control.instance', browserInstance || '*');
                    await this.adapter.setForeignStateAsync('vis.0.control.data', result.fileInDB);
                    await this.adapter.setForeignStateAsync('vis.0.control.command', 'playSound');
                }
            } catch (e) {
                this.adapter.log.error(`Cannot control vis(1): ${e}`);
                this.vis1exist = false;
            }
        }

        if (!browserVis || browserVis === '2') {
            try {
                if (this.vis2exist === null) {
                    this.vis2exist = !!(await this.adapter.getForeignObjectAsync('vis-2.0.control.command'));
                    if (!this.vis2exist) {
                        this.adapter.log.error('Cannot control browser via vis(2), because no vis-2.0.* objects found');
                    }
                }
                if (this.vis2exist) {
                    await this.adapter.setForeignStateAsync(
                        'vis-2.0.control.command',
                        JSON.stringify({
                            command: 'playSound',
                            data: result.fileInDB,
                            instance: browserInstance || '*',
                        }),
                    );
                }
            } catch (e) {
                this.adapter.log.error(`Cannot control vis(2): ${e}`);
                this.vis2exist = false;
            }
        }

        return !!this.vis1exist || !!this.vis2exist;
    }

    /**
     * Play the file in the Aura dashboards (ioBroker.aura): Aura plays whatever is written to
     * `aura.N.speech.say` on every open dashboard, or only on some of them.
     *
     * @param props Text, type and options of the task
     * @param fileInDB Path of the uploaded file, like "/sayit.0/tts.mp3?ts=..."
     * @param browserInstance Comma-separated Aura client IDs, or empty / "FFFFFFFF" / "*" for all dashboards
     * @returns True if the Aura instance was found
     */
    async #sayItAura(props: SayItDeviceProps, fileInDB: string, browserInstance?: string): Promise<boolean> {
        const auraInstance = props.testOptions?.browserAuraInstance || props.output.browserAuraInstance || 'aura.0';
        const id = `${auraInstance}.speech.say`;
        try {
            if (this.auraExist !== id) {
                if (!(await this.adapter.getForeignObjectAsync(id))) {
                    this.auraExist = null;
                    // the error is logged only once, but every caller gets the reason
                    if (this.auraMissing !== id) {
                        this.auraMissing = id;
                        return this.#fail(`Cannot play in Aura, because ${id} was not found`, 'error');
                    }
                    this.#setFailure(`Cannot play in Aura, because ${id} was not found`);
                    return false;
                }
                this.auraExist = id;
                this.auraMissing = null;
            }
            const clients = (browserInstance || '')
                .split(',')
                .map(c => c.trim())
                .filter(c => c && c !== '*' && c.toUpperCase() !== 'FFFFFFFF');
            const payload: { file: string; volume?: number; clients?: string[] } = { file: fileInDB };
            if (typeof props.volume === 'number' && !isNaN(props.volume)) {
                payload.volume = props.volume;
            }
            if (clients.length) {
                payload.clients = clients;
            }
            await this.adapter.setForeignStateAsync(id, JSON.stringify(payload));
            return true;
        } catch (e) {
            this.auraExist = null;
            return this.#fail(`Cannot control Aura: ${e}`, 'error');
        }
    }

    /**
     * Get the link to the web server. If test options are used, the link will be built for the given web instance.
     *
     * @param testOptions Options provided by the admin test dialog or by a "say" message
     * @returns Link like "http://192.168.1.1:8082" or an empty string if no web server is available
     */
    async #getWebLink(testOptions?: SayItDeviceProps['testOptions']): Promise<string> {
        const webServer = testOptions?.webServer || this.config.webServer;
        const webInstance = testOptions?.webInstance || this.config.webInstance;

        if (this.options.webLink && webServer === this.config.webServer && webInstance === this.config.webInstance) {
            return this.options.webLink;
        }

        // Without a selected instance the ID would be "system.adapter.", which js-controller rejects with an exception
        const obj = webInstance ? await this.adapter.getForeignObjectAsync(`system.adapter.${webInstance}`) : null;
        return this.options.getWebLink(obj, webServer, webInstance);
    }

    /**
     * Keep the reason, why there is no link to the web server, for the caller of playFile.
     * It was already logged by getWebLink.
     *
     * @returns always false
     */
    #failWebLink(): false {
        this.#setFailure(this.options.webLinkError || 'Web server is unavailable!');
        return false;
    }

    /**
     * Play the file on a sonos device
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was sent to the sonos adapter
     */
    async #sayItSonos(props: SayItDeviceProps): Promise<boolean> {
        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;
        const result = await this.#uploadToStates(props);

        const webLink = await this.#getWebLink(props.testOptions);

        const fileName = `${props.volume ? `${props.volume};` : ''}${webLink}${result.fileInDB}`;

        const sonosDevice = props.testOptions?.sonosDevice || props.output.sonosDevice;

        if (sonosDevice && webLink) {
            this.adapter.log.info(`Set "${sonosDevice}.tts: ${fileName}`);
            await this.adapter.setForeignStateAsync(`${sonosDevice}.tts`, fileName);
        } else if (webLink) {
            this.adapter.log.info(`Send to sonos ${fileName}`);
            this.adapter.sendTo('sonos', 'send', fileName);
        } else {
            return this.#failWebLink();
        }

        return true;
    }

    /**
     * Play the file on a HEOS device
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was sent to the heos adapter
     */
    async #sayItHeos(props: SayItDeviceProps): Promise<boolean> {
        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;

        const result = await this.#uploadToStates(props);

        const webLink = await this.#getWebLink(props.testOptions);

        const fileName = `${props.volume ? `${props.volume};` : ''}${webLink}${result.fileInDB}`;
        const heosDevice = props.testOptions?.heosDevice || props.output.heosDevice;

        if (heosDevice && webLink) {
            this.adapter.log.info(`Set "${heosDevice}.tts: ${fileName}`);
            await this.adapter.setForeignStateAsync(`${heosDevice}.tts`, fileName);
        } else if (webLink) {
            this.adapter.log.info(`Send to heos ${fileName}`);
            this.adapter.sendTo('heos', 'send', fileName);
        } else {
            return this.#failWebLink();
        }

        return true;
    }

    /**
     * Play the file on a player of the Logitech Media Server with the squeezeboxrpc adapter.
     * The adapter stops the current playback, plays the file and restores the playback and the volume.
     *
     * @param props Text and options of the task
     * @returns True if the file was sent to the squeezeboxrpc adapter
     */
    async #sayItSqueezebox(props: SayItDeviceProps): Promise<boolean> {
        const squeezeboxDevice = props.testOptions?.squeezeboxDevice || props.output.squeezeboxDevice;
        if (!squeezeboxDevice) {
            return this.#fail('No squeezebox player defined');
        }

        // The state "Announce" exists since squeezeboxrpc 2.0.0
        const announceId = `${squeezeboxDevice}.Announce`;
        const obj = await this.adapter.getForeignObjectAsync(announceId);
        if (!obj) {
            return this.#fail(
                `State "${announceId}" not found. Please update the squeezeboxrpc adapter to 2.0.0 or newer`,
            );
        }

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        // The volume of the announcement is defined in the configuration of the squeezeboxrpc adapter
        const url = `${webLink}${result.fileInDB}`;
        this.adapter.log.info(`Set "${announceId}" to ${url}`);
        await this.adapter.setForeignStateAsync(announceId, url);

        return true;
    }

    /**
     * Play the file on a WiiM, Arylic or other LinkPlay based streamer with the wiim adapter.
     * Arylic (firmware >= 4.6.415145) and other LinkPlay devices get the file via the state "playPromptUrl",
     * which plays it as a notification: the current playback is lowered and resumed afterward.
     * WiiM devices (state "reqtype" is "https") do not support "playPromptUrl", so the state "play_URL" is used:
     * the file replaces the current playback, which is not resumed.
     *
     * @param props Text and options of the task
     * @returns True if the file was sent to the wiim adapter
     */
    async #sayItWiim(props: SayItDeviceProps): Promise<boolean> {
        const wiimDevice = props.testOptions?.wiimDevice || props.output.wiimDevice;
        if (!wiimDevice) {
            return this.#fail('No WiiM streamer defined');
        }

        // The wiim adapter communicates with WiiM devices via https and with Arylic/LinkPlay devices via http
        const reqType = await this.adapter.getForeignStateAsync(`${wiimDevice}.reqtype`);
        const isWiim = reqType?.val === 'https';
        const promptId = isWiim ? `${wiimDevice}.play_URL` : `${wiimDevice}.playPromptUrl`;
        const obj = await this.adapter.getForeignObjectAsync(promptId);
        if (!obj) {
            return this.#fail(`State "${promptId}" not found. Please update the wiim adapter`);
        }
        this.adapter.log.debug(
            isWiim
                ? `WiiM device detected: use "${promptId}", the current playback will not be resumed`
                : `Use "${promptId}" to play the file as a notification`,
        );

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        // The prompt is played with the actual volume of the streamer
        const url = `${webLink}${result.fileInDB}`;
        this.adapter.log.info(`Set "${promptId}" to ${url}`);
        await this.adapter.setForeignStateAsync(promptId, url);

        return true;
    }

    /**
     * Play the file on the voice satellites of the assistant adapter.
     * "assistant.0" plays on all satellites (state "tts.text"),
     * "assistant.0.satellites.<id>" plays on one satellite (state "tts" of the satellite).
     *
     * @param props Text and options of the task
     * @returns True if the file was sent to the assistant adapter
     */
    async #sayItAssistant(props: SayItDeviceProps): Promise<boolean> {
        const assistantDevice = props.testOptions?.assistantDevice || props.output.assistantDevice;
        if (!assistantDevice) {
            return this.#fail('No assistant instance or satellite defined');
        }

        const ttsId = /^assistant\.\d+$/.test(assistantDevice)
            ? `${assistantDevice}.tts.text`
            : `${assistantDevice}.tts`;
        const obj = await this.adapter.getForeignObjectAsync(ttsId);
        if (!obj) {
            return this.#fail(`State "${ttsId}" not found. Please check the assistant adapter`);
        }

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        // The assistant adapter downloads the file with ffmpeg and plays it with the volume of the satellite
        const url = `${webLink}${result.fileInDB}`;
        this.adapter.log.info(`Set "${ttsId}" to ${url}`);
        await this.adapter.setForeignStateAsync(ttsId, url);

        return true;
    }

    /**
     * Play the file on the Bluetooth speakers of the bluetooth-player adapter.
     * "bluetooth-player.0" plays on all speakers (state "control.announce"),
     * "bluetooth-player.0.speakers.<id>" plays on one speaker (state "announce" of the speaker).
     * The adapter reads the file from the ioBroker file storage (so no web server is required, also on another host),
     * plays it over the current playback and continues that afterwards (radio, Music Assistant, AirPlay).
     * It answers the message "announce" when the announcement is over, with the reason if it was not heard (e.g. the
     * speaker is not connected), so the caller (like the test button) learns about it.
     *
     * @param props Text, volume and options of the task
     * @returns True if the announcement was played (or sent to an older bluetooth-player, which does not answer)
     */
    async #sayItBluetoothPlayer(props: SayItDeviceProps): Promise<boolean> {
        const device = props.testOptions?.bluetoothPlayerDevice || props.output.bluetoothPlayerDevice;
        if (!device) {
            return this.#fail('No bluetooth-player instance or speaker defined');
        }

        const instance = device.match(/^bluetooth-player\.\d+/)?.[0] || device;
        const announceId = instance === device ? `${device}.control.announce` : `${device}.announce`;
        const obj = await this.adapter.getForeignObjectAsync(announceId);
        if (!obj) {
            return this.#fail(
                `State "${announceId}" not found. Please update the bluetooth-player adapter or check the speaker`,
            );
        }

        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;
        const result = await this.#uploadToStates(props);

        // The file in the ioBroker storage without "?ts=...", like "/sayit.0/tts.mp3"
        const payload: { file: string; volume?: number } = { file: result.fileInDB.replace(/\?.*$/, '') };
        const volume = Math.round(Number(props.volume));
        if (Number.isFinite(volume) && volume > 0) {
            payload.volume = Math.min(100, volume);
        }
        const alive = await this.adapter.getForeignStateAsync(`system.adapter.${instance}.alive`);
        if (!alive?.val) {
            return this.#fail(`${instance} is not running`);
        }

        // One speaker: "bluetooth-player.0.speakers.<id>"
        const speakers = instance === device ? undefined : [device.split('.').pop() || ''];
        this.adapter.log.info(`Announcement on ${device}: ${JSON.stringify(payload)}`);
        // The answer comes when the announcement is over; connecting a speaker can take half a minute
        const timeout = (Math.ceil(Number(props.duration) || 0) + 90) * 1000;
        let answer: { error?: string } | undefined;
        try {
            answer = (await this.adapter.sendToAsync(instance, 'announce', { ...payload, speakers }, { timeout })) as
                { error?: string } | undefined;
        } catch (e) {
            return this.#fail(`${instance} did not answer the announcement: ${(e as Error).message}`);
        }

        if (answer?.error && /unknown command/i.test(answer.error)) {
            // An older bluetooth-player knows only the state and does not tell if the announcement was heard
            await this.adapter.setForeignStateAsync(announceId, JSON.stringify(payload));
            return true;
        }
        if (answer?.error) {
            // e.g. "Kitchen: Bluetooth not connected"
            return this.#fail(`The announcement was not heard: ${answer.error}`);
        }
        // The announcement is over, the queue must not wait for its duration once more
        props.duration = 0;
        return true;
    }

    /**
     * Split the text into blocks of at most 250 characters, as the alexa2 adapter can speak only 250 characters at once.
     * The blocks are separated by ";", so the alexa2 adapter speaks them one after another.
     * The text is split preferably at the end of a sentence, otherwise between words.
     *
     * @param text Text to speak
     * @param maxLength Maximal length of one block
     * @returns Blocks separated by ";"
     */
    static splitAlexaText(text: string, maxLength = 250): string {
        // ";" separates the blocks and the volume for the alexa2 adapter, so it must not be in the text itself
        const sentences = text
            .replace(/;/g, ',')
            .replace(/\s+/g, ' ')
            .trim()
            .split(/(?<=[.!?])\s+/);
        const blocks: string[] = [];
        let block = '';

        const add = (part: string): void => {
            if (!block) {
                block = part;
            } else if (block.length + 1 + part.length <= maxLength) {
                block = `${block} ${part}`;
            } else {
                blocks.push(block);
                block = part;
            }
        };

        for (const sentence of sentences) {
            if (sentence.length <= maxLength) {
                add(sentence);
                continue;
            }
            // The sentence is too long: split it between the words
            for (let word of sentence.split(' ')) {
                // A word longer than the block (like a link) must be cut
                while (word.length > maxLength) {
                    if (block) {
                        blocks.push(block);
                        block = '';
                    }
                    blocks.push(word.substring(0, maxLength));
                    word = word.substring(maxLength);
                }
                if (word) {
                    add(word);
                }
            }
        }
        if (block) {
            blocks.push(block);
        }

        return blocks.join(';');
    }

    /**
     * Say the text on an echo device with the alexa2 adapter.
     * Alexa speaks the text with its own voice, so the voice of sayit is not used, and sound files cannot be played.
     * The command "announcement" plays the chime of Alexa before the text.
     *
     * @param props Text, volume and options of the task
     * @returns True if the text was sent to the alexa2 adapter
     */
    async #sayItAlexa(props: SayItDeviceProps): Promise<boolean> {
        const alexaDevice = props.testOptions?.alexaDevice || props.output.alexaDevice;
        if (!alexaDevice) {
            return this.#fail('No Alexa device defined');
        }
        if (Speech2Device.isPlayFile(props.text)) {
            return this.#fail(`Alexa cannot play the file "${props.text}"`);
        }

        const command =
            (props.testOptions?.alexaCommand || props.output.alexaCommand) === 'announcement'
                ? 'announcement'
                : 'speak';
        const commandId = `${alexaDevice}.Commands.${command}`;
        const obj = await this.adapter.getForeignObjectAsync(commandId);
        if (!obj) {
            return this.#fail(
                `State "${commandId}" not found. Does the device support commands of the alexa2 adapter?`,
            );
        }

        const text = Speech2Device.splitAlexaText(props.text);
        if (!text) {
            return false;
        }

        // The alexa2 adapter sets this volume before the text and restores the volume afterward. 0 is ignored by alexa2.
        const volume = Math.round(Number(props.volume));
        const value = volume > 0 && volume <= 100 ? `${volume};${text}` : text;

        this.adapter.log.info(`Set "${commandId}" to ${value}`);
        await this.adapter.setForeignStateAsync(commandId, value);

        // Alexa speaks the text in the cloud, so the duration can only be estimated:
        // about 80 ms per character and 2 seconds of delay by the cloud
        props.duration = Math.ceil(props.text.length * 0.08) + 2;

        return true;
    }

    /**
     * Play the file on Kodi with the kodi adapter (one instance per Kodi).
     * The state "open" clears the music playlist of Kodi, plays the file and switches to the fullscreen player,
     * so the current playback is stopped and not restored afterward.
     *
     * @param props Text and options of the task
     * @returns True if the file was sent to the kodi adapter
     */
    async #sayItKodi(props: SayItDeviceProps): Promise<boolean> {
        const kodiInstance = props.testOptions?.kodiInstance || props.output.kodiInstance;
        if (!kodiInstance) {
            return this.#fail('No Kodi instance defined');
        }

        const openId = `${kodiInstance}.open`;
        const obj = await this.adapter.getForeignObjectAsync(openId);
        if (!obj) {
            return this.#fail(`State "${openId}" not found. Please check the kodi adapter`);
        }

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        // The file is played with the actual volume of Kodi
        const url = `${webLink}${result.fileInDB}`;
        this.adapter.log.info(`Set "${openId}" to ${url}`);
        await this.adapter.setForeignStateAsync(openId, url);

        return true;
    }

    /**
     * Call a telephone number with the asterisk adapter and play the file in the call.
     * The asterisk adapter reads the mp3 file from the disk, converts it to gsm and sends it to the asterisk server,
     * so sayit and the asterisk adapter must run on the same host. Every text is a separate call.
     *
     * @param props Text and options of the task
     * @returns True if the asterisk adapter started the call
     */
    async #sayItAsterisk(props: SayItDeviceProps): Promise<boolean> {
        const asteriskInstance = props.testOptions?.asteriskInstance || props.output.asteriskInstance;
        const telnr = props.testOptions?.asteriskTelnr || props.output.asteriskTelnr;
        if (!asteriskInstance) {
            return this.#fail('No asterisk instance defined');
        }
        if (!telnr) {
            return this.#fail('No telephone number defined for the call with the asterisk adapter');
        }

        const instanceObj = (await this.adapter.getForeignObjectAsync(`system.adapter.${asteriskInstance}`)) as
            ioBroker.InstanceObject | null | undefined;
        if (!instanceObj) {
            return this.#fail(`Instance "${asteriskInstance}" not found`);
        }
        if (instanceObj.common?.host && this.adapter.host && instanceObj.common.host !== this.adapter.host) {
            return this.#fail(
                `"${asteriskInstance}" runs on the host "${instanceObj.common.host}" and sayit on "${this.adapter.host}". ` +
                    'Both must run on the same host, because the asterisk adapter reads the generated file from the disk',
            );
        }

        // The file must be on the disk, as the asterisk adapter cannot download it
        const result = await this.#uploadToStates(props, true);
        const audiofile = result.fileOnDisk;
        if (!audiofile || !/\.(mp3|gsm)$/i.test(audiofile)) {
            return this.#fail(`The asterisk adapter can play only mp3 or gsm files and not "${audiofile}"`);
        }

        const callerid = props.testOptions?.asteriskCallerId || props.output.asteriskCallerId;
        const repeat = parseInt(
            (props.testOptions?.asteriskRepeat !== undefined
                ? props.testOptions.asteriskRepeat
                : props.output.asteriskRepeat) as string,
            10,
        );
        const message: { telnr: string; audiofile: string; callerid?: string; repeat?: number } = { telnr, audiofile };
        if (callerid) {
            message.callerid = callerid;
        }
        if (repeat > 0) {
            message.repeat = repeat;
        }

        this.adapter.log.info(`Call ${telnr} with "${asteriskInstance}" and play ${audiofile}`);

        // The asterisk adapter answers after the file was converted and the call was started.
        // It waits up to 60 seconds for the connection, so sayit waits 90 seconds for the answer.
        const response = await new Promise<{ result?: unknown; error?: string } | null>(resolve => {
            const timer = this.adapter.setTimeout(() => resolve(null), 90_000);
            this.adapter.sendTo(asteriskInstance, 'dial', message, (res: any): void => {
                if (timer) {
                    this.adapter.clearTimeout(timer);
                }
                resolve(res as { result?: unknown; error?: string });
            });
        });
        if (!response) {
            return this.#fail(`No answer from "${asteriskInstance}" in 90 seconds`);
        }
        if (response.error) {
            return this.#fail(`"${asteriskInstance}" cannot call ${telnr}: ${response.error}`);
        }

        return true;
    }

    /**
     * Replace the characters, which are not allowed in the text of an XML element
     *
     * @param text Text to escape
     * @returns Escaped text
     */
    static escapeXml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    /**
     * Find the IP address of the speaker of a bosesoundtouch instance (one instance controls one speaker)
     *
     * @param boseInstance Instance of the bosesoundtouch adapter, like "bosesoundtouch.0"
     * @returns IP address or host name of the speaker or an empty string
     */
    async #getBoseAddress(boseInstance: string): Promise<string> {
        // The adapter reports the IP address of the speaker in "deviceInfo.ipAddress"
        const state = await this.adapter.getForeignStateAsync(`${boseInstance}.deviceInfo.ipAddress`);
        if (state?.val) {
            return String(state.val);
        }
        // Otherwise the address from the configuration of the instance
        const obj = await this.adapter.getForeignObjectAsync(`system.adapter.${boseInstance}`);
        return (obj?.native?.address as string) || '';
    }

    /**
     * Play the file on a Bose SoundTouch speaker over the notification interface "/speaker" of the speaker (port 8090).
     * The speaker pauses the current playback, plays the file and resumes the playback afterward.
     * Only some models support it (e.g. SoundTouch 10, 20 and 30 Series III).
     *
     * @param props Text, volume and options of the task
     * @returns True if the speaker accepted the notification
     */
    async #sayItBose(props: SayItDeviceProps): Promise<boolean> {
        const boseInstance = props.testOptions?.boseInstance || props.output.boseInstance;
        if (!boseInstance) {
            return this.#fail('No Bose SoundTouch instance defined');
        }
        const address = await this.#getBoseAddress(boseInstance);
        if (!address) {
            return this.#fail(`Cannot find the IP address of the Bose speaker of "${boseInstance}"`);
        }

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        const url = `${webLink}${result.fileInDB}`;
        // The speaker validates the app key. Any non-empty key is accepted by the replacements of the Bose cloud.
        const appKey = props.testOptions?.boseAppKey || props.output.boseAppKey || 'ioBroker.sayit';
        // 0 or no volume: the notification is played with the actual volume of the speaker
        const volume = Math.round(Number(props.volume));
        // "service", "reason" and "message" are shown as artist, track and album in "now playing" of the speaker
        const message = Speech2Device.isPlayFile(props.text) ? props.text.split(/[/\\]/).pop() || '' : props.text;
        const body =
            `<play_info>` +
            `<app_key>${Speech2Device.escapeXml(appKey)}</app_key>` +
            `<url>${Speech2Device.escapeXml(url)}</url>` +
            `<service>ioBroker</service>` +
            `<reason>${Speech2Device.escapeXml(this.adapter.namespace)}</reason>` +
            `<message>${Speech2Device.escapeXml(message.substring(0, 100))}</message>${
                volume > 0 && volume <= 100 ? `<volume>${volume}</volume>` : ''
            }</play_info>`;

        this.adapter.log.info(`Send to Bose speaker ${address}: ${url}`);
        try {
            const response = await axios.post(`http://${address}:8090/speaker`, body, {
                headers: { 'Content-Type': 'text/xml' },
                timeout: 5000,
                responseType: 'text',
                validateStatus: () => true,
            });
            const answer = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
            // The speaker answers "<status>/speaker</status>" if the notification was accepted
            if (response.status !== 200 || !answer.includes('<status>')) {
                return this.#fail(
                    `Bose speaker ${address} rejected the notification (HTTP ${response.status}): ${answer}. ` +
                        'Only some models support it (e.g. SoundTouch 10, 20 and 30 Series III), ' +
                        'and the speaker checks the app key at the Bose cloud',
                );
            }
        } catch (e) {
            return this.#fail(`Cannot send the notification to the Bose speaker ${address}: ${e}`, 'error');
        }

        // The speaker needs a moment to pause the playback, and a new notification during a notification is rejected
        props.duration += 1;

        return true;
    }

    /**
     * Play the file on an Android tablet with the Fully Kiosk Browser via the fullybrowser adapter.
     * The REST command "playSound" is sent over the state "Commands.setRAW" (fullybrowser 3.0.5 or newer).
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was sent to the fullybrowser adapter
     */
    async #sayItFully(props: SayItDeviceProps): Promise<boolean> {
        const fullyDevice = props.testOptions?.fullyDevice || props.output.fullyDevice;
        if (!fullyDevice) {
            return this.#fail('No Fully Kiosk Browser device defined');
        }

        const rawId = `${fullyDevice}.Commands.setRAW`;
        const obj = await this.adapter.getForeignObjectAsync(rawId);
        if (!obj) {
            return this.#fail(`State "${rawId}" not found. Please update the fullybrowser adapter to 3.0.5 or newer`);
        }

        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        if (!webLink) {
            return this.#failWebLink();
        }

        if (props.volume) {
            // playSound uses the stream 3 (music) too
            await this.adapter.setForeignStateAsync(`${fullyDevice}.Commands.setAudioVolume`, props.volume);
        }

        // setRAW sends "cmd=<value>" without encoding, so the URL must be encoded here
        const url = `${webLink}${result.fileInDB}`;
        this.adapter.log.info(`Set "${rawId}" to playSound ${url}`);
        await this.adapter.setForeignStateAsync(rawId, `playSound&url=${encodeURIComponent(url)}&loop=false&stream=3`);

        return true;
    }

    /**
     * Play the file on a MPD (music player daemon) device
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was sent to the mpd adapter
     */
    async #sayItMpd(props: SayItDeviceProps): Promise<boolean> {
        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;

        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        const mpdInstance = props.testOptions?.mpdInstance || props.output.mpdInstance;

        const fileName = `${props.volume ? `${props.volume};` : ''}${webLink}${result.fileInDB}`;

        if (mpdInstance && webLink) {
            this.adapter.log.info(`Set "${mpdInstance}.say: ${fileName}`);
            await this.adapter.setForeignStateAsync(`${mpdInstance}.say`, fileName);
        } else if (webLink) {
            this.adapter.log.info(`Send to MPD ${fileName}`);
            this.adapter.sendTo('mpd', 'say', fileName);
        } else {
            return this.#failWebLink();
        }

        return true;
    }

    /**
     * Play the file on a chromecast device and wait till the playback is finished
     *
     * @param props Text, volume, duration and options of the task
     * @returns True if the announcement was played
     */
    async #sayItChromecast(props: SayItDeviceProps): Promise<boolean> {
        props.volume ||= props.testOptions?.volume
            ? parseInt(props.testOptions.volume as string, 10)
            : this.options.sayLastVolume;

        const result = await this.#uploadToStates(props);

        const webLink = await this.#getWebLink(props.testOptions);
        const chromecastDevice = props.testOptions?.chromecastDevice || props.output.chromecastDevice;

        // Create announcement JSON
        const announcement: {
            url: string;
            volume?: number;
        } = {
            url: `${webLink}${result.fileInDB}`,
        };
        if (props.volume) {
            announcement.volume = props.volume;
        }
        const announcementJSON = JSON.stringify(announcement);

        if (chromecastDevice && webLink) {
            const chromecastAnnouncementDev = `${chromecastDevice}.player.announcement`;
            this.adapter.log.info(`Set "${chromecastAnnouncementDev} to ${announcementJSON}`);
            await this.adapter.setForeignStateAsync(chromecastAnnouncementDev, announcementJSON);
            // Check every 500 ms if the announcement has finished playing
            return await new Promise<boolean>((resolve, reject) => {
                let count = 0;
                let checking = false;
                let intervalHandler: ioBroker.Interval | undefined | null = this.adapter.setInterval(async () => {
                    // Do not start the next check if the previous one is not finished yet
                    if (checking || !intervalHandler) {
                        return;
                    }
                    checking = true;
                    count++;

                    /** Stop the interval, so no further checks will be done */
                    const stop = (): void => {
                        if (intervalHandler) {
                            this.adapter.clearInterval(intervalHandler);
                            intervalHandler = null;
                        }
                    };

                    // We are checking every 500 ms, expected length of playback is defined in variable duration in seconds
                    // Thus, we have to count to duration*2 to be able to wait long enough for the expected playback duration.
                    // We add two additional seconds, to cover delays before the playback starts.
                    if (count > (props.duration + 2) * 2) {
                        stop();
                        this.adapter.log.error(
                            `Error while checking if ${chromecastAnnouncementDev} finished playing announcement: ${announcementJSON}: TIMEOUT`,
                        );
                        reject(new Error('Timeout by checking of announcement finished playing'));
                        return;
                    }
                    try {
                        const state = await this.adapter.getForeignStateAsync(chromecastAnnouncementDev);
                        if (state?.ack) {
                            this.adapter.log.debug(
                                `${chromecastAnnouncementDev} finished playing announcement: ${announcementJSON}`,
                            );
                            stop();
                            resolve(true);
                        }
                    } catch (err) {
                        this.adapter.log.error(
                            `Error while checking if ${chromecastAnnouncementDev} finished playing announcement: ${announcementJSON}: ${err}`,
                        );
                        stop();
                        reject(new Error(`Error by checking of announcement finished playing: ${err}`));
                    } finally {
                        checking = false;
                    }
                }, 500);
            });
        }

        return webLink ? this.#fail('No chromecast device defined') : this.#failWebLink();
    }

    /**
     * Start the default media receiver on the google home device and play the given URL
     *
     * @param client Connected castv2 client
     * @param url URL of the mp3 file
     */
    #launchGoogleHome(client: any, url: string): Promise<void> {
        return new Promise<void>((resolve, reject) =>
            client.launch(DefaultMediaReceiver, (launchError: Error | null, player: any): void => {
                if (!player) {
                    return reject(new Error(`Player not available: ${launchError?.toString() || 'unknown error'}`));
                }
                const media = {
                    contentId: url,
                    contentType: 'audio/mp3',
                    streamType: 'BUFFERED', // or LIVE
                };

                player.load(media, { autoplay: true }, (err: Error): void => {
                    // , status
                    client.close();
                    if (err) {
                        reject(new Error(err.toString()));
                    } else {
                        resolve();
                    }
                });
            }),
        );
    }

    /**
     * Connect to a google home device, set the volume and play the given URL
     *
     * @param host IP address or host name of the google home device
     * @param url URL of the mp3 file
     * @param volume Volume in percent (0..100)
     */
    async #sendToGoogleHome(host: string, url: string, volume?: number): Promise<void> {
        const client = new GHClient();

        return new Promise<void>((resolve: null | (() => void), reject: null | ((error: Error) => void)) => {
            client.connect(host, async () => {
                try {
                    if (volume !== undefined) {
                        try {
                            await new Promise<void>((_resolve, _reject) =>
                                client.setVolume({ level: volume / 100 }, (err: Error | null) =>
                                    err ? _reject(new Error(err.toString())) : _resolve(),
                                ),
                            );
                        } catch (err) {
                            this.adapter.log.error(`there was an error setting the volume: ${err}`);
                        }
                    }

                    await this.#launchGoogleHome(client, url);

                    resolve?.();
                } catch (err) {
                    reject?.(err as Error);
                } finally {
                    reject = null;
                    resolve = null;
                    try {
                        client.close();
                    } catch (err) {
                        this.adapter.log.error(`there was an error closing the client: ${err}`);
                    }
                }
            });

            client.on('error', (err: any): void => {
                client.close();
                reject?.(new Error(err.toString()));
                reject = null;
                resolve = null;
            });
        });
    }

    /**
     * Play the file on a google home device
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was played
     */
    async #sayItGoogleHome(props: SayItDeviceProps): Promise<boolean> {
        props.volume ||= this.options.sayLastVolume;
        const result = await this.#uploadToStates(props);
        const webLink = await this.#getWebLink(props.testOptions);
        const googleHomeServer = props.testOptions?.googleHomeServer || props.output.googleHomeServer;

        if (googleHomeServer && webLink) {
            const url = `${webLink}${result.fileInDB}`;
            this.adapter.log.debug(`Send to google home "${googleHomeServer}": ${url}`);

            await this.#sendToGoogleHome(googleHomeServer, url, props.volume);
        } else {
            return webLink ? this.#fail('No Google Home device defined') : this.#failWebLink();
        }

        return true;
    }

    /**
     * Let the android app "MediaPlayer24" say the text or play a file, which is stored on the android device
     *
     * @param props Text and options of the task
     * @returns True if the request was sent
     */
    async #sayItMP24(props: SayItDeviceProps): Promise<boolean> {
        const mp24Server = props.testOptions?.mp24Server || props.output.mp24Server;

        if (mp24Server) {
            // "tts=" says the text, "track=" plays a file, which is stored on the android device.
            // The file name must stay unencoded, because it is a path on the android device
            const url = Speech2Device.isPlayFile(props.text)
                ? `http://${mp24Server}:50000/track=${props.text}`
                : `http://${mp24Server}:50000/tts=${encodeURIComponent(props.text)}`;

            this.adapter.log.debug(`Request MediaPlayer24 "${url}"`);
            try {
                const response = await axios.get(url);
                this.adapter.log.debug(`Response from MediaPlayer24 "${mp24Server}": ${response.data}`);
            } catch (e) {
                // MediaPlayer24 answers with an invalid HTTP response, so this error means success
                if (e.message === 'Parse Error') {
                    this.adapter.log.debug('Played successfully');
                } else {
                    this.adapter.log.error(`Cannot say text on MediaPlayer24 "${mp24Server}": ${e.message}`);
                    throw e;
                }
            }
        } else {
            return this.#fail('No MediaPlayer24 server defined');
        }
        props.duration += 2;

        return true;
    }

    /**
     * Upload the mp3 file per FTP to an android device and let the app "MediaPlayer24" play it
     *
     * @param props Text and options of the task
     * @returns True if the file was uploaded and played
     */
    async #sayItMP24ftp(props: SayItDeviceProps): Promise<boolean> {
        const result = await this.#uploadToStates(props, true);
        const mp24Server = props.testOptions?.mp24Server || props.output.mp24Server;
        const ftpPort = props.testOptions?.ftpPort || props.output.ftpPort;
        const ftpUser = props.testOptions?.ftpUser || props.output.ftpUser;
        const ftpPassword = props.testOptions?.ftpPassword || props.output.ftpPassword;

        // Copy mp3 file to an android device to play it later with MediaPlayer
        if (ftpPort && mp24Server && result.fileOnDisk) {
            const ftp = new jsftp({
                host: mp24Server,
                port: parseInt(ftpPort as string, 10), // defaults to 21
                user: ftpUser || 'anonymous', // defaults to 'anonymous'
                pass: ftpPassword || 'anonymous', // defaults to 'anonymous'
            });

            const fileOnDisk = result.fileOnDisk;

            await new Promise<void>((resolve, reject) => {
                try {
                    // Copy file to FTP server
                    const fileNameOnFTP = `${this.adapter.namespace}.say.${this.options.outFileExt}`;
                    ftp.put(fileOnDisk, fileNameOnFTP, hadError => {
                        // send quit command
                        ftp.raw('quit', async err => {
                            // , data
                            if (err) {
                                this.adapter.log.error(err.toString());
                            }
                            ftp.destroy();

                            if (!hadError) {
                                try {
                                    const response = await axios.get(
                                        `http://${mp24Server}:50000/track=${fileNameOnFTP}`,
                                    );
                                    this.adapter.log.debug(
                                        `Response from MediaPlayer24 "${mp24Server}": ${response.data}`,
                                    );
                                    resolve();
                                } catch (e) {
                                    if (e.message === 'Parse Error') {
                                        this.adapter.log.debug('Played successfully');
                                        resolve();
                                    } else {
                                        this.adapter.log.error(
                                            `Cannot say text on MediaPlayer24 "${mp24Server}": ${e.message}`,
                                        );
                                        reject(new Error(e.toString()));
                                    }
                                }
                            } else {
                                reject(new Error(`FTP error: ${hadError}`));
                            }
                        });
                    });
                } catch (e) {
                    reject(new Error(`Cannot upload file to ${mp24Server}:${ftpPort}: ${e.toString()}`));
                }
            });
        } else {
            return this.#fail('No FTP server or port defined');
        }

        props.duration += 2;

        return true;
    }

    /**
     * Play the file with the system player of the host, where the adapter is running
     *
     * @param props Text, volume and options of the task
     * @returns True if the file was played
     */
    async #sayItSystem(props: SayItDeviceProps): Promise<boolean> {
        const result = await this.#uploadToStates(props, true);
        const systemCommand = props.testOptions?.systemCommand || props.output.systemCommand;
        const systemPlayer = props.testOptions?.systemPlayer || props.output.systemPlayer;

        const p = platform();
        let cmd;

        if (props.volume !== undefined) {
            await this.sayItSystemVolume(
                props.volume,
                props.testOptions?.systemPlayer || props.output.systemPlayer,
                this.options.singleOutput,
            );
        }

        if (result.fileOnDisk) {
            if (systemCommand) {
                // custom command
                if (systemCommand.includes('%s')) {
                    cmd = systemCommand.replace('%s', result.fileOnDisk);
                } else {
                    if (p.match(/^win/)) {
                        cmd = `${systemCommand} "${result.fileOnDisk}"`;
                    } else {
                        cmd = `${systemCommand} ${result.fileOnDisk}`;
                    }
                }
                try {
                    await this.#exec(cmd);
                } catch (e) {
                    return this.#fail(`Cannot play: ${e}`, 'error');
                }
            } else if (p === 'linux') {
                // linux
                if (systemPlayer === 'omxplayer') {
                    cmd = `omxplayer -o local "${result.fileOnDisk}"`;
                } else if (systemPlayer === 'mpg321') {
                    cmd = `mpg321 -g ${this.#hostVolume ?? this.options.sayLastVolume} "${result.fileOnDisk}"`;
                } else {
                    cmd = `mplayer "${result.fileOnDisk}" -volume ${this.#hostVolume ?? this.options.sayLastVolume}`;
                }
                try {
                    await this.#exec(cmd);
                } catch (e) {
                    return this.#fail(`Cannot play: ${e}`, 'error');
                }
            } else if (p.match(/^win/)) {
                // windows
                try {
                    await this.#spawn(normalize(join(__dirname, '..', '..', 'cmdmp3', 'cmdmp3.exe')), [
                        result.fileOnDisk,
                    ]);
                } catch (e) {
                    return this.#fail(`Cannot play: ${e}`, 'error');
                }
            } else if (p === 'darwin') {
                // mac osx
                try {
                    await this.#spawn('/usr/bin/afplay', [result.fileOnDisk]);
                } catch (e) {
                    return this.#fail(`Cannot play: ${e}`, 'error');
                }
            } else {
                return this.#fail(`Unsupported platform: ${p}`, 'error');
            }
        }

        if (props.text !== props.output.announce) {
            props.duration += 2;
        }
        return true;
    }

    /**
     * Say the text with the windows own text to speech engine
     *
     * @param props Text, volume and options of the task
     * @returns True if the text was said
     */
    async #sayItWindows(props: SayItDeviceProps): Promise<boolean> {
        // If mp3 file
        if (Speech2Device.isPlayFile(props.text)) {
            return this.#sayItSystem(props);
        }

        // Call windows own text 2 speech
        const p = platform();

        if (props.volume !== undefined) {
            await this.sayItSystemVolume(
                props.volume,
                props.testOptions?.systemPlayer || props.output.systemPlayer,
                this.options.singleOutput,
            );
        }

        if (p.match(/^win/)) {
            // windows
            try {
                await this.#spawn(normalize(join(__dirname, '..', '..', 'say', 'SayStatic.exe')), [props.text]);
            } catch (error) {
                return this.#fail(`sayItWindows: ${error}`, 'error');
            }
        } else {
            return this.#fail('sayItWindows: only windows OS is supported for Windows default mode', 'error');
        }

        props.duration += 2;

        return true;
    }

    /**
     * Set the volume of the host, where the adapter is running
     *
     * @param level Volume in percent (0..100)
     * @param systemPlayer Player of the output "system" on linux: "mpg321" sets the volume itself
     * @param updateState True to show the volume in the state "tts.volume" too, which is then the default volume of
     *  the instance. Only if the host is the only output, so the volume of a text does not change the other outputs.
     */
    async sayItSystemVolume(level: number | string, systemPlayer?: string, updateState = true): Promise<void> {
        if (level === undefined || level === null || level === '') {
            return;
        }

        level = parseInt(level as string, 10);
        if (Number.isNaN(level)) {
            return;
        }
        if (level < 0) {
            level = 0;
        }
        if (level > 100) {
            level = 100;
        }

        if (level === this.#hostVolume) {
            return;
        }

        if (updateState) {
            await this.adapter.setStateAsync('tts.volume', level, true);
            this.options.sayLastVolume = level;
        }
        this.#hostVolume = level;

        const p = platform();

        if (p === 'linux' && systemPlayer !== 'mpg321') {
            // linux. The arguments are given without quotes, because no shell is involved
            try {
                await this.#spawn('amixer', ['cset', 'name=Master Playback Volume', '--', `${level}%`]);
            } catch {
                this.adapter.log.error('amixer is not available, so you may hear no audio. Install manually!');
            }
        } else if (p.match(/^win/)) {
            // windows
            // windows volume is from 0 to 65535
            level = Math.round((65535 * level) / 100); // because this level is from 0 to 100
            try {
                await this.#spawn(
                    normalize(join(__dirname, '..', '..', 'nircmd', 'nircmdc.exe')),
                    ['setsysvolume', level.toString()],
                    true,
                );
            } catch {
                this.adapter.log.error('nircmd is not available, so you may hear no audio.');
            }
        } else if (p === 'darwin') {
            // mac osx
            try {
                await this.#spawn('sudo', ['osascript', '-e', `set Volume ${Math.round(level / 10)}`]);
            } catch {
                this.adapter.log.error('osascript is not available, so you may hear no audio.');
            }
        }
    }

    /**
     * Play the generated file or say the text on the output of the task.
     * Several outputs can play at the same time: each call gets its own props, and the reason why the output did not
     * play is written to props.failure.
     *
     * @param props Text, output, volume, duration and options of the task
     * @returns True if the file was played
     */
    playFile(props: SayItDeviceProps): Promise<boolean> {
        props.failure = undefined;
        return this.#playing.run(props, () => this.#play(props));
    }

    /**
     * Play on the output of the task, see playFile
     *
     * @param props Text, output, volume, duration and options of the task
     * @returns True if the file was played
     */
    async #play(props: SayItDeviceProps): Promise<boolean> {
        const type = props.output.type;
        if (type === 'browser') {
            return await this.#sayItBrowser(props);
        }
        if (type === 'mp24ftp') {
            return await this.#sayItMP24ftp(props);
        }
        if (type === 'mp24') {
            return await this.#sayItMP24(props);
        }
        if (type === 'system') {
            return await this.#sayItSystem(props);
        }
        if (type === 'windows') {
            return await this.#sayItWindows(props);
        }
        if (type === 'sonos') {
            return await this.#sayItSonos(props);
        }
        if (type === 'heos') {
            return await this.#sayItHeos(props);
        }
        if (type === 'squeezebox') {
            return await this.#sayItSqueezebox(props);
        }
        if (type === 'wiim') {
            return await this.#sayItWiim(props);
        }
        if (type === 'assistant') {
            return await this.#sayItAssistant(props);
        }
        if (type === 'bluetoothPlayer') {
            return await this.#sayItBluetoothPlayer(props);
        }
        if (type === 'alexa') {
            return await this.#sayItAlexa(props);
        }
        if (type === 'bose') {
            return await this.#sayItBose(props);
        }
        if (type === 'kodi') {
            return await this.#sayItKodi(props);
        }
        if (type === 'asterisk') {
            return await this.#sayItAsterisk(props);
        }
        if (type === 'fully') {
            return await this.#sayItFully(props);
        }
        if (type === 'chromecast') {
            return await this.#sayItChromecast(props);
        }
        if (type === 'mpd') {
            return await this.#sayItMpd(props);
        }
        if (type === 'googleHome') {
            return await this.#sayItGoogleHome(props);
        }

        return this.#fail(`Unknown play type: ${type as string}`, 'error');
    }
}
