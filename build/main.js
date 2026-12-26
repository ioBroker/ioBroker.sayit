"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SayItAdapter = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_crypto_1 = require("node:crypto");
const axios_1 = __importDefault(require("axios"));
const engines_1 = require("./lib/engines");
const help_1 = require("./lib/help");
const standard_1 = require("./lib/standard");
const text2speech_1 = __importDefault(require("./lib/text2speech"));
const speech2device_1 = __importDefault(require("./lib/speech2device"));
const outputs_1 = require("./lib/outputs");
const adapter_core_1 = require("@iobroker/adapter-core");
const openrouter_1 = require("./lib/openrouter");
/**
 * Options of the "say" command, which change the generated voice.
 * If one of them is given, the files cached with the saved configuration cannot be used.
 */
const VOICE_OPTIONS = [
    'yandexCloudVoice',
    'yandexKey',
    'yandexEmotion',
    'yandexFolderID',
    'yandexVoice',
    'yandexDrunk',
    'yandexIll',
    'yandexRobot',
    'awsCredentialType',
    'awsCredentialId',
    'awsAccessKey',
    'awsSecretKey',
    'awsRegion',
    'freettsApiKey',
    'freettsVoice',
    'freettsRate',
    'freettsPitch',
    'piperServer',
    'piperVoice',
    'piperSpeaker',
    'piperLengthScale',
    'openrouterCredentialType',
    'openrouterCredentialId',
    'openrouterApiKey',
    'openrouterModel',
    'openrouterVoice',
    'openrouterInstructions',
    'openrouterSpeed',
    'coquiVocoder',
    'cloudAppKey',
    'cloudInstance',
];
/** Greeting used by the "Test" button of the "Player" tab */
const HELLO_TEXTS = {
    en: 'Hello',
    de: 'Hallo',
    pl: 'Cześć',
    uk: 'Привіт',
    ru: 'Привет',
    it: 'Ciao',
    pt: 'Olá',
    es: 'Hola',
    fr: 'Bonjour',
    nl: 'Hallo',
    zh: '你好',
};
/**
 * Text used by the "Test text generation" button of the "Engine" tab, if the user cleared the text field.
 * The same texts are offered by the configuration dialog as default value (see "_testText" in jsonConfig.json).
 */
const TEST_TEXTS = {
    en: 'Hello, this is a test of the speech output.',
    de: 'Hallo, das ist ein Test der Sprachausgabe.',
    pl: 'Cześć, to jest test syntezy mowy.',
    uk: 'Привіт, це перевірка синтезу мовлення.',
    ru: 'Привет, это проверка синтеза речи.',
    it: 'Ciao, questo è un test della sintesi vocale.',
    pt: 'Olá, este é um teste da síntese de voz.',
    es: 'Hola, esta es una prueba de la síntesis de voz.',
    fr: 'Bonjour, ceci est un test de la synthèse vocale.',
    nl: 'Hallo, dit is een test van de spraakuitvoer.',
    zh: '你好，这是一次语音合成测试。',
};
/** A generated test file up to this size (bytes) is sent with the answer of "testGenerate", a bigger one as URL */
const TEST_AUDIO_INLINE_MAX = 2_000_000;
/** Answer of the "testGenerate" command in the language of the ioBroker installation */
const GENERATED_TEXTS = {
    en: 'The text was generated successfully.',
    de: 'Der Text wurde erfolgreich generiert.',
    ru: 'Текст успешно сгенерирован.',
    pt: 'O texto foi gerado com sucesso.',
    nl: 'De tekst is met succes gegenereerd.',
    fr: 'Le texte a été généré avec succès.',
    it: 'Il testo è stato generato con successo.',
    es: 'El texto se ha generado correctamente.',
    pl: 'Tekst został pomyślnie wygenerowany.',
    uk: 'Текст успішно згенеровано.',
    'zh-cn': '文本已成功生成。',
};
/** State of the system-wide AI settings for the OpenRouter key in the language of the ioBroker installation */
const OPENROUTER_SYSTEM_TEXTS = {
    en: {
        ok: 'The key of the credential "%s" from the system-wide AI settings is used',
        noCredential: 'The system-wide AI settings use OpenRouter, but name no credential',
        otherProvider: 'The system-wide AI settings use "%s", not OpenRouter. Select "System credentials" or "Manual"',
        none: 'No provider is set up in the system-wide AI settings',
    },
    de: {
        ok: 'Der Schlüssel der Anmeldedaten "%s" aus den systemweiten KI-Einstellungen wird verwendet',
        noCredential: 'Die systemweiten KI-Einstellungen verwenden OpenRouter, nennen aber keine Anmeldedaten',
        otherProvider: 'Die systemweiten KI-Einstellungen verwenden "%s", nicht OpenRouter. "Systemanmeldedaten" oder "Manuell" wählen',
        none: 'In den systemweiten KI-Einstellungen ist kein Anbieter eingerichtet',
    },
    ru: {
        ok: 'Используется ключ учётных данных "%s" из общесистемных настроек ИИ',
        noCredential: 'Общесистемные настройки ИИ используют OpenRouter, но учётные данные не указаны',
        otherProvider: 'Общесистемные настройки ИИ используют "%s", а не OpenRouter. Выберите "Системные учётные данные" или "Вручную"',
        none: 'В общесистемных настройках ИИ не настроен провайдер',
    },
    pt: {
        ok: 'É usada a chave da credencial "%s" das configurações de IA do sistema',
        noCredential: 'As configurações de IA do sistema usam OpenRouter, mas não indicam credencial',
        otherProvider: 'As configurações de IA do sistema usam "%s", não OpenRouter. Selecione "Credenciais do sistema" ou "Manual"',
        none: 'Nenhum provedor está configurado nas configurações de IA do sistema',
    },
    nl: {
        ok: 'De sleutel van de inloggegevens "%s" uit de systeembrede AI-instellingen wordt gebruikt',
        noCredential: 'De systeembrede AI-instellingen gebruiken OpenRouter, maar noemen geen inloggegevens',
        otherProvider: 'De systeembrede AI-instellingen gebruiken "%s", niet OpenRouter. Kies "Systeeminloggegevens" of "Handmatig"',
        none: 'In de systeembrede AI-instellingen is geen aanbieder ingesteld',
    },
    fr: {
        ok: 'La clé des identifiants "%s" des paramètres IA du système est utilisée',
        noCredential: "Les paramètres IA du système utilisent OpenRouter, mais n'indiquent aucun identifiant",
        otherProvider: 'Les paramètres IA du système utilisent "%s", pas OpenRouter. Choisissez "Identifiants système" ou "Manuel"',
        none: "Aucun fournisseur n'est configuré dans les paramètres IA du système",
    },
    it: {
        ok: 'Viene usata la chiave delle credenziali "%s" delle impostazioni IA di sistema',
        noCredential: 'Le impostazioni IA di sistema usano OpenRouter, ma non indicano credenziali',
        otherProvider: 'Le impostazioni IA di sistema usano "%s", non OpenRouter. Scegli "Credenziali di sistema" o "Manuale"',
        none: 'Nelle impostazioni IA di sistema non è configurato alcun fornitore',
    },
    es: {
        ok: 'Se usa la clave de la credencial "%s" de los ajustes de IA del sistema',
        noCredential: 'Los ajustes de IA del sistema usan OpenRouter, pero no indican ninguna credencial',
        otherProvider: 'Los ajustes de IA del sistema usan "%s", no OpenRouter. Elige "Credenciales del sistema" o "Manual"',
        none: 'No hay ningún proveedor configurado en los ajustes de IA del sistema',
    },
    pl: {
        ok: 'Używany jest klucz poświadczeń "%s" z systemowych ustawień AI',
        noCredential: 'Systemowe ustawienia AI używają OpenRouter, ale nie wskazują poświadczeń',
        otherProvider: 'Systemowe ustawienia AI używają "%s", a nie OpenRouter. Wybierz "Poświadczenia systemowe" lub "Ręcznie"',
        none: 'W systemowych ustawieniach AI nie skonfigurowano dostawcy',
    },
    uk: {
        ok: 'Використовується ключ облікових даних "%s" із загальносистемних налаштувань ШІ',
        noCredential: 'Загальносистемні налаштування ШІ використовують OpenRouter, але не вказують облікові дані',
        otherProvider: 'Загальносистемні налаштування ШІ використовують "%s", а не OpenRouter. Виберіть "Системні облікові дані" або "Вручну"',
        none: 'У загальносистемних налаштуваннях ШІ не налаштовано провайдера',
    },
    'zh-cn': {
        ok: '使用系统级 AI 设置中凭证“%s”的密钥',
        noCredential: '系统级 AI 设置使用 OpenRouter，但未指定凭证',
        otherProvider: '系统级 AI 设置使用“%s”，而不是 OpenRouter。请选择“系统凭证”或“手动”',
        none: '系统级 AI 设置中未配置提供商',
    },
};
/** Label of the target "all speakers" of the bluetooth-player adapter in the language of the ioBroker installation */
const ALL_SPEAKERS = {
    en: 'all speakers',
    de: 'alle Lautsprecher',
    ru: 'все колонки',
    pt: 'todos os alto-falantes',
    nl: 'alle luidsprekers',
    fr: 'tous les haut-parleurs',
    it: 'tutti gli altoparlanti',
    es: 'todos los altavoces',
    pl: 'wszystkie głośniki',
    uk: 'усі колонки',
    'zh-cn': '所有扬声器',
};
/** Label of the target "all satellites" of the assistant adapter in the language of the ioBroker installation */
const ALL_SATELLITES = {
    en: 'all satellites',
    de: 'alle Satelliten',
    ru: 'все сателлиты',
    pt: 'todos os satélites',
    nl: 'alle satellieten',
    fr: 'tous les satellites',
    it: 'tutti i satelliti',
    es: 'todos los satélites',
    pl: 'wszystkie satelity',
    uk: 'усі сателіти',
    'zh-cn': '所有卫星设备',
};
/** How long "synthesize" waits for the texts of the queue, because they are generated into the same file */
const SYNTHESIZE_WAIT_MS = 30000;
/** Largest sound file that "playSound" downloads */
const MAX_SOUND_BYTES = 10 * 1024 * 1024;
class SayItAdapter extends adapter_core_1.Adapter {
    dataDir = (0, node_path_1.join)((0, adapter_core_1.getAbsoluteDefaultDataDir)(), 'sayit');
    /** Timer of the mDNS discovery */
    processMessageTimeout = null;
    /** Timer that starts the processing of the next task in the queue */
    timeoutRunning = null;
    /** System language. Used to show the device names in the configuration dialog */
    lang;
    /** Last text that was generated into MP3FILE, like "[de]Hallo" */
    sayLastGeneratedText = '';
    /** Timestamp of the last played text of every output (by its ID). Used to decide if the announcement must be played */
    lastSays = {};
    /** The outputs of the settings with the IDs of their states and the announcement files extracted to the disk */
    outputs = [];
    /** Extension of the generated files. "ogg" only for the Yandex cloud engine */
    fileExt = 'mp3';
    text2speech = null;
    speech2device = null;
    /** Absolute name of the file, where the generated speech is stored */
    MP3FILE;
    /** Queue of the texts to say */
    tasks = [];
    /** True while a task of the queue is processed */
    processing = false;
    /** Counter for the "Hello 1", "Hello 2", ... texts of the test button */
    helloCounter = 1;
    cacheDir = '';
    outFileExt = 'mp3';
    webLink = '';
    /** Values and functions shared with Text2Speech and Speech2Device */
    options;
    constructor(options = {}) {
        super({
            ...options,
            name: 'sayit',
            ready: () => this.main(),
            message: (obj) => obj && this.processMessage(obj),
            stateChange: (id, state) => {
                if (state && !state.ack) {
                    if (id === `${this.namespace}.tts.clearQueue`) {
                        // The currently playing task (index 0) cannot be canceled anymore
                        if (this.tasks.length > 1) {
                            this.tasks.splice(1);
                        }
                        // Confirm the button in any case, so the state does not stay "true"
                        void this.setState('tts.clearQueue', false, true);
                    }
                    else if (id === `${this.namespace}.tts.volume`) {
                        const volume = parseInt(state.val, 10);
                        if (Number.isNaN(volume)) {
                            return this.log.warn(`Invalid volume value: ${JSON.stringify(state.val)}`);
                        }
                        this.setVolume(volume).catch((err) => this.log.error(`Cannot set volume: ${err}`));
                    }
                    else if (id.startsWith(`${this.namespace}.outputs.`) && id.endsWith('.text')) {
                        // The text of one output, like "sayit.0.outputs.kitchen.text"
                        const outputId = id.substring(`${this.namespace}.outputs.`.length, id.length - '.text'.length);
                        const output = this.outputs.find(o => o.id === outputId && (0, outputs_1.isActive)(o));
                        if (!output) {
                            return this.log.warn(`The output "${outputId}" is not active`);
                        }
                        if (state.val === null || state.val === undefined || state.val === '') {
                            return this.confirm(id, state.val ?? '');
                        }
                        this.addToQueue({ text: state.val.toString(), targets: [output] })
                            .then(() => this.confirm(id, state.val))
                            .catch(e => this.log.error(`Cannot add to queue ${e.toString()}`));
                    }
                    else if (id === `${this.namespace}.tts.text`) {
                        if (typeof state.val !== 'string') {
                            if (state.val === null || state.val === undefined) {
                                return this.log.warn('Cannot cache empty text');
                            }
                            state.val = state.val.toString();
                        }
                        this.addToQueue({ text: state.val })
                            .then(() => this.confirm(id, state.val))
                            .catch(e => this.log.error(`Cannot add to queue ${e.toString()}`));
                    }
                    else if (id === `${this.namespace}.tts.cachetext`) {
                        if (typeof state.val !== 'string') {
                            if (state.val === null || state.val === undefined) {
                                return this.log.warn('Cannot cache empty text');
                            }
                            state.val = state.val.toString();
                        }
                        this.addToQueue({ text: state.val }, true)
                            .then(() => this.confirm(id, state.val))
                            .catch(e => this.log.error(`Cannot add to queue ${e.toString()}`));
                    }
                }
            },
            objectChange: (id, obj) => {
                if (id === `system.adapter.${this.config.webInstance}`) {
                    this.webLink = this.getWebLink(obj, this.config.webServer, this.config.webInstance);
                    // Speech2Device reads the link from the shared options object
                    if (this.options) {
                        this.options.webLink = this.webLink;
                    }
                }
            },
            unload: (callback) => this.stopInstance(true, callback),
        });
        // Node calls signal handlers with the signal name as the first argument,
        // so the call must be wrapped to not interpret it as "unload"
        process.on('SIGINT', () => this.stopInstance());
    }
    /**
     * Root directory of the adapter installation.
     * The compiled code is located in "build/", so all packaged resources (mp3, say, nircmd, cmdmp3)
     * are stored one level above __dirname.
     */
    get rootDir() {
        return this.adapterDir || (0, node_path_1.normalize)((0, node_path_1.join)(__dirname, '..'));
    }
    /**
     * Description of the currently configured voice. As soon as it changes, all cached files are invalid.
     * The FreeTTS and Piper engines have no own language, so the voice must be a part of it too.
     */
    get cacheSignature() {
        if (this.config.engine === 'freeTTS') {
            return `freeTTS;${this.config.freettsVoice};${this.config.freettsRate};${this.config.freettsPitch}`;
        }
        if (this.config.engine === 'piper') {
            // An empty voice is the default voice of the server, so the server is a part of the signature too
            return `piper;${this.config.piperServer};${this.config.piperVoice};${this.config.piperSpeaker};${this.config.piperLengthScale}`;
        }
        if (this.config.engine === 'openrouter') {
            return `openrouter;${this.config.openrouterModel};${this.config.openrouterVoice};${this.config.openrouterInstructions};${this.config.openrouterSpeed}`;
        }
        return this.config.engine;
    }
    /**
     * The default volume of the outputs (state "tts.volume") was changed: it sets the volume of the host too,
     * if the host is one of the outputs
     *
     * @param volume Volume in percent
     */
    async setVolume(volume) {
        const host = this.outputs.find(o => (0, outputs_1.isActive)(o) && o.type === 'system');
        if (host) {
            await this.speech2device?.sayItSystemVolume(volume, host.systemPlayer);
        }
        if (this.options) {
            this.options.sayLastVolume = volume;
        }
        await this.setStateAsync('tts.volume', volume, true);
    }
    /**
     * Output type for the generation of a speech file without an output (synthesize, the test of the voice).
     * The type does not change the generated file.
     *
     * @returns The type of the first output
     */
    get speechType() {
        return this.outputs.find(outputs_1.isActive)?.type || this.outputs[0]?.type || 'system';
    }
    /**
     * The volume of an output for a task: the one of the text or the message, the one of the output,
     * the fixed one of the settings, or the state "tts.volume"
     *
     * @param output Output that plays the task
     * @param volume Volume of the text or the message
     * @param testOptions Options of the message
     * @returns Volume in percent or undefined
     */
    async volumeOf(output, volume, testOptions) {
        if (volume !== undefined && volume !== null && !Number.isNaN(volume)) {
            return volume;
        }
        for (const value of [output.volume, testOptions?.volume, this.config.volume]) {
            const parsed = parseInt(value, 10);
            if (!Number.isNaN(parsed)) {
                return parsed;
            }
        }
        try {
            const state = await this.getStateAsync('tts.volume');
            const parsed = parseInt(state?.val, 10);
            return Number.isNaN(parsed) ? undefined : parsed;
        }
        catch {
            return undefined;
        }
    }
    /**
     * Search for google cast devices (chromecast, google home) in the local network via mDNS
     * and answer the message with the found devices.
     *
     * @param obj Message object with the command "browseGoogleHome" or "browseChromecast"
     */
    async browseMdns(obj) {
        try {
            const mdns = await import('mdns');
            let browser = mdns.default.createBrowser(mdns.tcp('googlecast'));
            const result = [];
            browser.on('serviceUp', service => result.push({ name: service.name || service.fullname, ip: service.addresses[0] }));
            browser.on('error', (err) => this.log.error(`Error on MDNS discovery: ${err}`));
            this.processMessageTimeout = this.setTimeout(() => {
                this.processMessageTimeout = null;
                if (browser) {
                    browser.stop();
                    browser = null;
                }
                if (obj.command === 'browseGoogleHome') {
                    this.sendTo(obj.from, obj.command, result.map(s => ({ label: `${s.name}[${s.ip}]`, value: s.ip })), obj.callback);
                }
                else {
                    this.sendTo(obj.from, obj.command, result, obj.callback);
                }
            }, 2000);
            browser.start();
        }
        catch (e) {
            this.log.debug(`Cannot browse mdns: ${e}`);
            this.sendTo(obj.from, obj.command, null, obj.callback);
        }
    }
    /**
     * Two-letter language of the given engine
     *
     * @param engine Engine (voice) that will be used for the generation
     * @param voices Voices of the dialog, because the FreeTTS and Piper engines have no own language
     * @returns Language, like "de"
     */
    getEngineLanguage(engine, voices) {
        // The FreeTTS and Piper engines have no own language.
        // It is defined by the voice, like "de-DE-KatjaNeural" or "de_DE-thorsten-high"
        let language = engine;
        if (engine === 'freeTTS') {
            language = voices?.freettsVoice || this.config.freettsVoice || 'en';
        }
        else if (engine === 'piper') {
            language = voices?.piperVoice || this.config.piperVoice || 'en';
        }
        else if (engine === 'openrouter') {
            // The voices of OpenRouter have no common naming, so the language of the installation is used
            language = this.lang || 'en';
        }
        return language.substring(0, 2);
    }
    /**
     * Short greeting in the language of the given engine. Used by the "Test" button of the "Player" tab.
     *
     * @param engine Engine (voice) that will be used for the generation
     * @param voices Voices of the dialog, because the FreeTTS and Piper engines have no own language
     * @returns Greeting, like "Hallo"
     */
    getHelloText(engine, voices) {
        return HELLO_TEXTS[this.getEngineLanguage(engine, voices)] || HELLO_TEXTS.en;
    }
    /**
     * Sentence in the language of the given engine. Used by the "Test text generation" button
     * of the "Engine" tab if the user cleared the text field.
     *
     * @param engine Engine (voice) that will be used for the generation
     * @param voices Voices of the dialog, because the FreeTTS and Piper engines have no own language
     * @returns Test sentence, like "Hallo, das ist ein Test der Sprachausgabe."
     */
    getTestText(engine, voices) {
        return TEST_TEXTS[this.getEngineLanguage(engine, voices)] || TEST_TEXTS.en;
    }
    /**
     * Store the generated test file in the ioBroker file storage, so the user can listen to it in the browser.
     *
     * @param audio Content of the generated file
     * @param engine Engine that was used for the generation. Only the Yandex cloud delivers ogg files
     * @param origin URL of the admin, like "http://192.168.1.1:8081"
     * @returns Duration of the file in seconds and the URL, where it could be played
     */
    async storeTestFile(audio, engine, origin) {
        const file = `tts.test.${engine === 'ru_YA_CLOUD' ? 'ogg' : 'mp3'}`;
        try {
            await this.writeFileAsync(this.namespace, file, audio);
        }
        catch (e) {
            this.log.warn(`Cannot store the generated test file: ${e.toString()}`);
            return { duration: 0 };
        }
        return {
            duration: (await this.text2speech?.getDuration(`${this.namespace}/${file}`)) || 0,
            // The admin delivers all files of the ioBroker storage under "/files/"
            url: origin ? `${origin.replace(/\/$/, '')}/files/${this.namespace}/${file}?ts=${Date.now()}` : undefined,
        };
    }
    /**
     * Generate the speech file for the given text with the settings of the configuration dialog,
     * but do not play it. Used by the "Test text generation" button to check if the selected
     * engine is configured properly, even if no player is available.
     *
     * @param obj Message object with the command "testGenerate"
     */
    async testGenerate(obj) {
        if (!this.text2speech) {
            this.sendTo(obj.from, obj.command, { error: 'Adapter is not ready yet' }, obj.callback);
            return;
        }
        const testOptions = { ...obj.message };
        const engine = testOptions.engine || this.config.engine || 'en';
        const text = (obj.message?._testText || '').trim() || this.getTestText(engine, testOptions);
        // Some engines accept only a limited number of characters at once. Normally the rest of the text is
        // added to the queue and played part by part, but the test must only generate and never play something,
        // so the text is split here and every part is generated one after another.
        const maxLength = text2speech_1.default.getMaxTextLength(engine);
        const parts = maxLength ? text2speech_1.default.splitText(text, maxLength) : [text];
        const started = Date.now();
        const audio = [];
        try {
            for (const part of parts) {
                const fileName = await this.text2speech.sayItGetSpeech({
                    type: testOptions.type || this.speechType,
                    text: part,
                    language: engine,
                    testOptions,
                });
                audio.push((0, node_fs_1.readFileSync)(fileName));
            }
        }
        catch (e) {
            this.log.error(`Cannot generate speech file: ${e}`);
            this.sendTo(obj.from, obj.command, { error: `Cannot generate speech file: ${e}` }, obj.callback);
            return;
        }
        // The file was generated with the settings of the dialog and not with the saved ones,
        // so it must not be reused for the next text
        this.sayLastGeneratedText = '';
        const elapsed = Date.now() - started;
        const generated = Buffer.concat(audio);
        const { duration, url } = await this.storeTestFile(generated, engine, obj.message?._origin);
        this.sendTo(obj.from, obj.command, {
            result: [
                GENERATED_TEXTS[this.lang] || GENERATED_TEXTS.en,
                '',
                `"${text.length > 100 ? `${text.substring(0, 100)}…` : text}"`,
                engine === 'freeTTS'
                    ? `freeTTS: ${testOptions.freettsVoice || this.config.freettsVoice}`
                    : engine === 'piper'
                        ? `Piper: ${testOptions.piperVoice || this.config.piperVoice || '-'}`
                        : engine === 'openrouter'
                            ? `OpenRouter: ${testOptions.openrouterModel || this.config.openrouterModel || '-'} · ${(testOptions.openrouterVoice ?? this.config.openrouterVoice) || '-'}`
                            : engine,
                `${Math.round(generated.length / 100) / 10} kB · ${duration} s · ${elapsed} ms`,
            ].join('\n'),
            // The dialog plays the sound under the button (if its json-config knows "audio"). A short sound
            // comes with the answer, so it plays also behind a reverse proxy; a long one is loaded from admin
            audio: generated.length <= TEST_AUDIO_INLINE_MAX || !url
                ? `data:${engine === 'ru_YA_CLOUD' ? 'audio/ogg' : 'audio/mpeg'};base64,${generated.toString('base64')}`
                : url,
            // Older versions of admin ignore "audio" and open the file in a new window
            openUrl: url,
        }, obj.callback);
    }
    /**
     * Collect the targets of the assistant adapter for the configuration dialog:
     * every instance (plays on all satellites) and every satellite of the instance.
     *
     * @returns List of the targets, like "assistant.0" and "assistant.0.satellites.kitchen"
     */
    async browseAssistant() {
        const list = [];
        const instances = await this.getObjectViewAsync('system', 'instance', {
            startkey: 'system.adapter.assistant.',
            endkey: 'system.adapter.assistant.\u9999',
        });
        const satellites = await this.getObjectViewAsync('system', 'device', {
            startkey: 'assistant.',
            endkey: 'assistant.\u9999',
        });
        instances?.rows.forEach(instance => {
            const m = instance.id.match(/^system\.adapter\.(assistant\.\d+)$/);
            if (!m) {
                return;
            }
            const instanceId = m[1];
            list.push({ value: instanceId, label: `${instanceId}: ${ALL_SATELLITES[this.lang] || ALL_SATELLITES.en}` });
            satellites?.rows.forEach(row => {
                if (row.id.startsWith(`${instanceId}.satellites.`) &&
                    /^assistant\.\d+\.satellites\.[^.]+$/.test(row.id)) {
                    let name = row.value?.common?.name;
                    if (typeof name === 'object') {
                        name = name[this.lang] || name.en;
                    }
                    const satId = row.id.replace(/^assistant\.\d+\.satellites\./, '');
                    list.push({
                        value: row.id,
                        label: `${instanceId}: ${name && name !== satId ? `${name} (${satId})` : satId}`,
                    });
                }
            });
        });
        return list;
    }
    /**
     * The state of the system-wide AI settings for the OpenRouter key, for the configuration dialog
     *
     * @returns text and color of the hint
     */
    async openRouterSystemInfo() {
        const system = await (0, openrouter_1.openRouterSystemCredential)(this);
        const texts = OPENROUTER_SYSTEM_TEXTS[this.lang] || OPENROUTER_SYSTEM_TEXTS.en;
        if (system.provider === 'openrouter' && system.credentialId) {
            return { text: texts.ok.replace('%s', system.credentialId), style: { color: 'green' } };
        }
        if (system.provider === 'openrouter') {
            return { text: texts.noCredential, style: { color: 'orange' } };
        }
        if (system.provider) {
            return { text: texts.otherProvider.replace('%s', system.provider), style: { color: 'orange' } };
        }
        return { text: texts.none, style: { color: 'orange' } };
    }
    /**
     * Collect the targets of the bluetooth-player adapter for the configuration dialog:
     * every instance (plays on all speakers) and every speaker of the instance.
     *
     * @returns List of the targets, like "bluetooth-player.0" and "bluetooth-player.0.speakers.F4B6888B243C"
     */
    async browseBluetoothPlayer() {
        const list = [];
        const instances = await this.getObjectViewAsync('system', 'instance', {
            startkey: 'system.adapter.bluetooth-player.',
            endkey: 'system.adapter.bluetooth-player.\u9999',
        });
        const speakers = await this.getObjectViewAsync('system', 'device', {
            startkey: 'bluetooth-player.',
            endkey: 'bluetooth-player.\u9999',
        });
        instances?.rows.forEach(instance => {
            const m = instance.id.match(/^system\.adapter\.(bluetooth-player\.\d+)$/);
            if (!m) {
                return;
            }
            const instanceId = m[1];
            list.push({ value: instanceId, label: `${instanceId}: ${ALL_SPEAKERS[this.lang] || ALL_SPEAKERS.en}` });
            speakers?.rows.forEach(row => {
                if (row.id.startsWith(`${instanceId}.speakers.`) &&
                    /^bluetooth-player\.\d+\.speakers\.[^.]+$/.test(row.id)) {
                    let name = row.value?.common?.name;
                    if (typeof name === 'object') {
                        name = name[this.lang] || name.en;
                    }
                    const speakerId = row.id.replace(/^bluetooth-player\.\d+\.speakers\./, '');
                    list.push({
                        value: row.id,
                        label: `${instanceId}: ${name && name !== speakerId ? `${name} (${speakerId})` : speakerId}`,
                    });
                }
            });
        });
        return list;
    }
    /**
     * Collect the echo devices of the alexa2 adapter for the configuration dialog.
     * Only the devices, which support the commands of the alexa2 adapter, have the state "Commands.speak".
     *
     * @returns List of the devices, like "alexa2.0.Echo-Devices.G0912345678"
     */
    async browseAlexa() {
        const states = await this.getForeignObjectsAsync('alexa2.*.Echo-Devices.*.Commands.speak', 'state');
        const devices = await this.getForeignObjectsAsync('alexa2.*.Echo-Devices.*', 'device');
        const list = [];
        Object.keys(states || {}).forEach(id => {
            const m = id.match(/^(alexa2\.\d+\.Echo-Devices\.[^.]+)\.Commands\.speak$/);
            if (!m) {
                return;
            }
            let name = devices?.[m[1]]?.common?.name;
            if (typeof name === 'object') {
                name = name[this.lang] || name.en;
            }
            const serial = m[1].replace(/^alexa2\.\d+\.Echo-Devices\./, '');
            list.push({ value: m[1], label: name ? `${name} (${serial})` : serial });
        });
        list.sort((a, b) => a.label.localeCompare(b.label));
        return list;
    }
    /**
     * Read the devices of an output type for the commands of the shared catalog
     *
     * @param kind Output type with devices
     * @returns The devices, like the browse commands list them
     */
    async readOutputDevices(kind) {
        const devices = [];
        for (const type of kind.objects) {
            const prefix = type === 'instance' ? `system.adapter.${kind.adapter}.` : `${kind.adapter}.`;
            const res = await this.getObjectViewAsync('system', type, {
                startkey: prefix,
                endkey: `${prefix}\u9999`,
            });
            res?.rows.forEach(row => {
                const id = type === 'instance' ? row.id.replace(/^system\.adapter\./, '') : row.id;
                if (kind.pattern.test(id) && !devices.some(device => device.id === id)) {
                    const name = type === 'instance' ? '' : (0, standard_1.objectName)(row.value?.common?.name, this.lang);
                    devices.push({ id, name: name || id.split('.').pop() || id });
                }
            });
        }
        return devices;
    }
    /**
     * The device that a catalog command names by "device" (ID or name) or "room", among the devices of the output
     * types of all outputs
     *
     * @param message Message of the command
     * @returns The output with the option of "say" for the device, nothing for all outputs, or an error
     */
    async findStandardDevice(message) {
        const device = typeof message.device === 'string' ? message.device.trim() : '';
        const room = typeof message.room === 'string' ? message.room.trim() : '';
        if (!device && !room) {
            return {};
        }
        // One output of each type: the device is chosen by the command, not by the output
        const outputs = this.outputs.filter((o, i, all) => (0, outputs_1.isActive)(o) && standard_1.DEVICE_KINDS[o.type] && all.findIndex(x => x.type === o.type) === i);
        if (!outputs.length) {
            return {
                error: `The outputs of ${this.namespace} have no devices to choose from`,
                reason: 'NOT_SUPPORTED',
            };
        }
        // The devices with the output that plays on them
        const devices = [];
        for (const output of outputs) {
            const kind = standard_1.DEVICE_KINDS[output.type];
            if (device && kind.pattern.test(device)) {
                // An ID of the right form is taken as it is, even if its object cannot be read
                return { output, option: kind.option, device: { id: device, name: device } };
            }
            (await this.readOutputDevices(kind)).forEach(d => devices.push({ ...d, output }));
        }
        let found;
        if (device) {
            found = (0, standard_1.matchDevice)(devices, device);
        }
        else {
            const rooms = await this.getForeignObjectsAsync('enum.rooms.*', 'enum');
            found = (0, standard_1.deviceInRoom)(devices, Object.values(rooms || {}), room, this.lang);
        }
        if ('error' in found) {
            return found;
        }
        const output = devices.find(d => d.id === found.id)?.output || outputs[0];
        return {
            output,
            option: standard_1.DEVICE_KINDS[output.type]?.option,
            device: { id: found.id, name: found.name },
        };
    }
    /**
     * Put a text or a sound file of a catalog command into the queue and answer when it was handed to the output
     *
     * @param obj Message of the command
     * @param task Text (or file), engine, volume, device and extra options of "say"
     * @param task.text Text to say or the file to play
     * @param task.engine Engine of the text
     * @param task.volume Volume in percent
     * @param task.target Device of an output, if the command chose one
     * @param task.target.output The output with the device
     * @param task.target.option Option of "say" that selects the device
     * @param task.target.device The device
     * @param task.targets The outputs, if the command chose no device
     * @param task.options More options of "say"
     * @param done Called when the task is finished (also if it was dropped)
     */
    async queueStandard(obj, task, done) {
        let answered = false;
        // A chosen device is named by its name, otherwise the outputs that played
        const device = task.target.device?.name;
        const testOptions = {
            engine: task.engine,
            ...task.options,
            // The cache can be used, if only the output (device, volume, ...) is chosen and not the voice
            useCache: !VOICE_OPTIONS.some(option => task.options?.[option] !== undefined),
        };
        testOptions.callback = (error, played) => {
            answered = true;
            done?.();
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, error ? { error } : { ok: true, devices: device ? [device] : played || [] }, obj.callback);
            }
        };
        if (task.target.option && task.target.device) {
            testOptions[task.target.option] = task.target.device.id;
        }
        const targets = task.target.output ? [task.target.output] : task.targets;
        await this.addToQueue({ text: task.text, language: task.engine, volume: task.volume, testOptions, targets });
        // The same text within 0.5 s is said only once: the second one is dropped, but it gets an answer too
        if (!answered && !this.tasks.some(t => t.testOptions === testOptions)) {
            testOptions.callback?.();
        }
    }
    /**
     * Engine for a catalog command: the one of the settings, unless another language or voice is wanted
     *
     * @param message Message with "language" and "voice"
     * @returns Engine and voice options or an error
     */
    standardEngine(message) {
        return (0, standard_1.engineFor)(this.config.engine || 'en', engine => this.getEngineLanguage(engine), message.language, message.voice);
    }
    /**
     * speech.speak of the shared catalog: say a text, optionally on another device of the output or in another language
     *
     * @param obj Message with {text, device?, room?, volume?, language?, priority?}
     */
    async standardSpeak(obj) {
        const message = (obj.message && typeof obj.message === 'object' ? obj.message : {});
        const request = (0, standard_1.speakRequest)(message);
        const voice = 'error' in request ? request : this.standardEngine(message);
        const target = 'error' in voice ? voice : await this.findStandardDevice(message);
        if ('error' in target || 'error' in request || 'error' in voice) {
            const error = 'error' in request ? request : 'error' in voice ? voice : target;
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, error, obj.callback);
            }
            return;
        }
        const targets = (0, outputs_1.routeOutputs)(this.outputs);
        if (!target.output && !targets.length) {
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, { error: `${this.namespace} has no active output`, reason: 'NOT_READY' }, obj.callback);
            }
            return;
        }
        await this.queueStandard(obj, {
            text: request.text,
            engine: voice.engine,
            volume: request.volume,
            target,
            targets,
            options: voice.voice,
        });
    }
    /**
     * speech.playSound of the shared catalog: play a sound file (mp3, wav, ogg) on the output
     *
     * @param obj Message with {url | file, device?, room?, volume?}
     */
    async standardPlaySound(obj) {
        const message = (obj.message && typeof obj.message === 'object' ? obj.message : {});
        const answer = (result) => {
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, result, obj.callback);
            }
        };
        const source = (0, standard_1.soundSource)(message);
        if ('error' in source) {
            return answer(source);
        }
        const volume = (0, standard_1.volumeOf)(message.volume);
        if (volume === null) {
            return answer({ error: 'The volume must be a number from 0 to 100', reason: 'BAD_REQUEST' });
        }
        const target = await this.findStandardDevice(message);
        if ('error' in target) {
            return answer(target);
        }
        // Alexa speaks only texts, so it cannot play a sound
        const targets = (target.output ? [target.output] : (0, outputs_1.routeOutputs)(this.outputs)).filter(o => o.type !== 'alexa');
        if (!targets.length) {
            return answer({ error: 'Alexa cannot play sound files', reason: 'NOT_SUPPORTED' });
        }
        let file;
        let temporary = false;
        if ('path' in source) {
            file = source.path;
        }
        else {
            let data;
            let ext;
            if ('url' in source) {
                try {
                    const response = await axios_1.default.get(source.url, {
                        responseType: 'arraybuffer',
                        timeout: 15000,
                        maxContentLength: MAX_SOUND_BYTES,
                    });
                    data = Buffer.from(response.data);
                    ext = (0, standard_1.soundExtension)(source.url, response.headers['content-type']);
                }
                catch (e) {
                    return answer({ error: `Cannot download "${source.url}": ${e.message}`, reason: 'NOT_FOUND' });
                }
                if (!ext) {
                    return answer({ error: `"${source.url}" is not an mp3, wav or ogg file`, reason: 'NOT_SUPPORTED' });
                }
            }
            else {
                data = source.data;
                ext = source.ext;
            }
            // A file of its own for every sound, so the next one cannot overwrite it before it was played
            file = (0, node_path_1.join)(this.dataDir, `${this.namespace}.sound.${(0, node_crypto_1.createHash)('md5').update(data).digest('hex')}.${ext}`);
            try {
                (0, node_fs_1.writeFileSync)(file, data);
            }
            catch (e) {
                return answer({ error: `Cannot store the sound: ${e.message}` });
            }
            temporary = true;
        }
        await this.queueStandard(obj, {
            text: file,
            engine: this.config.engine || 'en',
            volume,
            target,
            targets,
            // A sound gets no announcement gong in front of it
            options: { announce: '' },
        }, () => {
            if (temporary && !this.tasks.some(t => t.text === file)) {
                try {
                    (0, node_fs_1.unlinkSync)(file);
                }
                catch {
                    // ignore
                }
            }
        });
    }
    /**
     * speech.synthesize of the shared catalog: generate the speech of a text without playing it
     *
     * @param obj Message with {text, language?, voice?}
     */
    async standardSynthesize(obj) {
        const message = (obj.message && typeof obj.message === 'object' ? obj.message : {});
        const answer = (result) => {
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, result, obj.callback);
            }
        };
        const text = typeof message.text === 'string' ? message.text.trim() : '';
        if (!text) {
            return answer({ error: 'No text', reason: 'BAD_REQUEST' });
        }
        const voice = this.standardEngine(message);
        if ('error' in voice) {
            return answer({ ...voice });
        }
        if (!this.text2speech) {
            return answer({ error: 'Adapter is not ready yet', reason: 'NOT_READY' });
        }
        // The texts of the queue are generated into the same file, so wait until the queue is idle and hold it
        const until = Date.now() + SYNTHESIZE_WAIT_MS;
        while (this.processing) {
            if (Date.now() > until) {
                return answer({ error: 'sayit is still playing the texts of its queue', reason: 'TIMEOUT' });
            }
            await new Promise(resolve => this.setTimeout(resolve, 200));
        }
        this.processing = true;
        try {
            // Engines with a length limit add the rest of a long text to the queue, so the text is split here
            const maxLength = text2speech_1.default.getMaxTextLength(voice.engine);
            const parts = maxLength ? text2speech_1.default.splitText(text, maxLength) : [text];
            const testOptions = {
                type: this.speechType,
                engine: voice.engine,
                ...voice.voice,
                useCache: !voice.voice,
            };
            const audio = [];
            for (const part of parts) {
                const fileName = await this.text2speech.sayItGetSpeech({
                    type: this.speechType,
                    text: part,
                    language: voice.engine,
                    testOptions,
                });
                audio.push((0, node_fs_1.readFileSync)(fileName));
            }
            answer({
                data: Buffer.concat(audio).toString('base64'),
                contentType: voice.engine === 'ru_YA_CLOUD' ? 'audio/ogg' : 'audio/mpeg',
            });
        }
        catch (e) {
            this.log.error(`Cannot generate speech file: ${e}`);
            answer({ error: `Cannot generate speech file: ${e}` });
        }
        finally {
            // The generated file was overwritten, so it must not be reused for the next text
            this.sayLastGeneratedText = '';
            this.processing = false;
            this.processTasks().catch(e => this.log.error(`Cannot process tasks: ${e.toString()}`));
        }
    }
    /**
     * Process a message sent by another adapter or by the admin configuration dialog
     *
     * @param obj Message object
     */
    processMessage(obj) {
        if (obj.command === 'help') {
            // A description of all commands for AI agents and script authors
            if (obj.callback) {
                this.sendTo(obj.from, obj.command, { help: help_1.HELP, commands: help_1.COMMANDS }, obj.callback);
            }
        }
        else if (obj.command === 'say') {
            const text = obj.message?.text;
            const language = obj.message?.language;
            const volume = obj.message?.volume ? parseInt(obj.message.volume, 10) : undefined;
            const browserVis = obj.message?.browserVis;
            const browserInstance = obj.message?.browserInstance;
            const sonosDevice = obj.message?.sonosDevice;
            const heosDevice = obj.message?.heosDevice;
            const squeezeboxDevice = obj.message?.squeezeboxDevice;
            const wiimDevice = obj.message?.wiimDevice;
            const assistantDevice = obj.message?.assistantDevice;
            const bluetoothPlayerDevice = obj.message?.bluetoothPlayerDevice;
            const alexaDevice = obj.message?.alexaDevice;
            const alexaCommand = obj.message?.alexaCommand;
            const boseInstance = obj.message?.boseInstance;
            const kodiInstance = obj.message?.kodiInstance;
            const asteriskInstance = obj.message?.asteriskInstance;
            const asteriskTelnr = obj.message?.asteriskTelnr;
            const asteriskCallerId = obj.message?.asteriskCallerId;
            const fullyDevice = obj.message?.fullyDevice;
            const mpdInstance = obj.message?.mpdInstance;
            const chromecastDevice = obj.message?.chromecastDevice;
            if (text) {
                let testOptions;
                if (obj.callback) {
                    testOptions = { ...obj.message };
                    // Which credential carries the keys is a matter of the settings, not of a message
                    delete testOptions.openrouterCredentialType;
                    delete testOptions.openrouterCredentialId;
                    delete testOptions.awsCredentialType;
                    delete testOptions.awsCredentialId;
                    // The cache could be used, if only the output (device, volume, ...) is selected
                    testOptions.useCache = !VOICE_OPTIONS.some(option => testOptions[option] !== undefined);
                    testOptions.callback = (error) => {
                        this.sendTo(obj.from, obj.command, { error, result: error ? undefined : 'Ok' }, obj.callback);
                    };
                }
                else {
                    testOptions = {
                        engine: language,
                        browserVis,
                        sonosDevice,
                        heosDevice,
                        squeezeboxDevice,
                        wiimDevice,
                        assistantDevice,
                        bluetoothPlayerDevice,
                        alexaDevice,
                        alexaCommand,
                        boseInstance,
                        kodiInstance,
                        asteriskInstance,
                        asteriskTelnr,
                        asteriskCallerId,
                        fullyDevice,
                        mpdInstance,
                        browserInstance,
                        chromecastDevice,
                        // Only the output is selected here, so the cached files could be used
                        useCache: true,
                    };
                }
                // A message with "type" plays on an output of its own (like the test button did before).
                // Otherwise, an option like "fullyDevice" chooses the output of that type, else all outputs play.
                const targets = obj.callback && testOptions.type
                    ? [(0, outputs_1.messageOutput)(this.outputs, testOptions)]
                    : (0, outputs_1.routeOutputs)(this.outputs, testOptions);
                if (!targets.length) {
                    this.log.warn(`Cannot say "${text}": ${this.namespace} has no active output`);
                    if (obj.callback) {
                        this.sendTo(obj.from, obj.command, { error: 'No active output' }, obj.callback);
                    }
                    return;
                }
                this.addToQueue({ text, language, volume, testOptions, targets }).catch(e => this.log.error(`Cannot add to queue ${e}`));
            }
            else {
                this.sendTo(obj.from, obj.command, { error: 'No text' }, obj.callback);
            }
        }
        else if (obj.command === 'speak') {
            // speech.speak of the shared catalog
            this.standardSpeak(obj).catch(e => {
                this.log.error(`Cannot speak: ${e}`);
                if (obj.callback) {
                    this.sendTo(obj.from, obj.command, { error: `Cannot speak: ${e}` }, obj.callback);
                }
            });
        }
        else if (obj.command === 'playSound') {
            // speech.playSound of the shared catalog
            this.standardPlaySound(obj).catch(e => {
                this.log.error(`Cannot play the sound: ${e}`);
                if (obj.callback) {
                    this.sendTo(obj.from, obj.command, { error: `Cannot play the sound: ${e}` }, obj.callback);
                }
            });
        }
        else if (obj.command === 'synthesize') {
            // speech.synthesize of the shared catalog
            this.standardSynthesize(obj).catch(e => {
                if (obj.callback) {
                    this.sendTo(obj.from, obj.command, { error: `Cannot generate speech file: ${e}` }, obj.callback);
                }
            });
        }
        else if (obj.command === 'stopInstance') {
            this.stopInstance(false, () => {
                if (obj.callback) {
                    this.sendTo(obj.from, obj.command, null, obj.callback);
                }
            });
        }
        else if (obj.callback && obj.command === 'browseGoogleHome') {
            this.browseMdns(obj).catch(e => {
                this.log.debug(`Cannot browse mdns: ${e}`);
                if (obj.callback) {
                    this.sendTo(obj.from, obj.command, null, obj.callback);
                }
            });
        }
        else if (obj.callback && obj.command === 'browseChromecast') {
            this.getObjectView('system', 'device', { startkey: 'chromecast.', endkey: 'chromecast.\u9999' }, (err, res) => {
                const list = [];
                if (!err && res) {
                    res.rows.forEach(row => {
                        let name = row.value?.common?.name;
                        if (typeof name === 'object') {
                            name = name[this.lang] || name.en;
                        }
                        list.push({ value: row.id, label: `${name} [${row.id}]` });
                    });
                }
                this.sendTo(obj.from, obj.command, list, obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseHeos') {
            // The heos adapter creates the players as channels "heos.0.players.<pid>" (#416).
            // Devices are read too, to support the players of older versions.
            const params = { startkey: 'heos.', endkey: 'heos.\u9999' };
            Promise.all([
                this.getObjectViewAsync('system', 'channel', params),
                this.getObjectViewAsync('system', 'device', params),
            ])
                .then(results => {
                const list = [];
                results.forEach(res => res?.rows.forEach(row => {
                    let name = row.value?.common?.name;
                    if (typeof name === 'object') {
                        name = name[this.lang] || name.en;
                    }
                    if (/^heos\.\d+\.players\.[^.]+$/.test(row.id)) {
                        list.push({
                            value: row.id,
                            label: `${row.id.replace(/^heos\.\d+\.players\./, '')} [${name}]`,
                        });
                    }
                }));
                this.sendTo(obj.from, obj.command, list, obj.callback);
            })
                .catch(e => {
                this.log.warn(`Cannot read heos players: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseSqueezebox') {
            // The squeezeboxrpc adapter creates the players as devices "squeezeboxrpc.0.Players.<name>"
            this.getObjectViewAsync('system', 'device', { startkey: 'squeezeboxrpc.', endkey: 'squeezeboxrpc.\u9999' })
                .then(res => {
                const list = [];
                res?.rows.forEach(row => {
                    if (/^squeezeboxrpc\.\d+\.Players\.[^.]+$/.test(row.id)) {
                        list.push({ value: row.id, label: row.id.replace(/^squeezeboxrpc\.\d+\.Players\./, '') });
                    }
                });
                this.sendTo(obj.from, obj.command, list, obj.callback);
            })
                .catch(e => {
                this.log.warn(`Cannot read squeezebox players: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseWiim') {
            // The wiim adapter creates the streamers as devices "wiim.0.<name>"
            this.getObjectViewAsync('system', 'device', { startkey: 'wiim.', endkey: 'wiim.\u9999' })
                .then(res => {
                const list = [];
                res?.rows.forEach(row => {
                    if (/^wiim\.\d+\.[^.]+$/.test(row.id)) {
                        list.push({ value: row.id, label: row.id.replace(/^wiim\.\d+\./, '') });
                    }
                });
                this.sendTo(obj.from, obj.command, list, obj.callback);
            })
                .catch(e => {
                this.log.warn(`Cannot read WiiM streamers: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseAssistant') {
            // Every instance of the assistant adapter plays on all satellites ("assistant.0"),
            // and the satellites are devices "assistant.0.satellites.<id>"
            this.browseAssistant()
                .then(list => this.sendTo(obj.from, obj.command, list, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read assistant satellites: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseBluetoothPlayer') {
            // Every instance of the bluetooth-player adapter plays on all speakers ("bluetooth-player.0"),
            // and the speakers are devices "bluetooth-player.0.speakers.<id>"
            this.browseBluetoothPlayer()
                .then(list => this.sendTo(obj.from, obj.command, list, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read Bluetooth speakers: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseAlexa') {
            this.browseAlexa()
                .then(list => this.sendTo(obj.from, obj.command, list, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read Alexa devices: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseFully') {
            // The fullybrowser adapter creates the tablets as devices "fullybrowser.0.<name>"
            this.getObjectViewAsync('system', 'device', { startkey: 'fullybrowser.', endkey: 'fullybrowser.\u9999' })
                .then(res => {
                const list = [];
                res?.rows.forEach(row => {
                    if (/^fullybrowser\.\d+\.[^.]+$/.test(row.id)) {
                        let name = row.value?.common?.name;
                        if (typeof name === 'object') {
                            name = name[this.lang] || name.en;
                        }
                        list.push({ value: row.id, label: name ? `${name} (${row.id})` : row.id });
                    }
                });
                this.sendTo(obj.from, obj.command, list, obj.callback);
            })
                .catch(e => {
                this.log.warn(`Cannot read fully browser devices: ${e}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'browseSonos') {
            this.getObjectView('system', 'channel', { startkey: 'sonos.', endkey: 'sonos.\u9999' }, (err, res) => {
                const list = [];
                res?.rows.forEach(row => {
                    let name = row.value?.common?.name;
                    if (typeof name === 'object') {
                        name = name[this.lang] || name.en;
                    }
                    if (row.id.includes('.root.')) {
                        list.push({
                            value: row.id,
                            label: `${row.id.replace(/^sonos\.\d+\.root\./, '')} [${name}]`,
                        });
                    }
                });
                this.sendTo(obj.from, obj.command, list, obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'getFreeTtsVoices') {
            // The "Signature" voices of freetts.org need a PRO API key, so they are only offered if one is
            // set. The dialog reports its current state, so a key that is entered but not yet saved counts too.
            const withPro = obj.message?.hasApiKey === undefined ? !!this.config.freettsApiKey : !!obj.message.hasApiKey;
            text2speech_1.default.getFreeTtsVoices(withPro)
                .then(voices => this.sendTo(obj.from, obj.command, voices, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read the voices from freetts.org: ${e.toString()}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'getPiperVoices') {
            // The dialog sends the server address, so an address that is entered but not yet saved is used too
            const server = obj.message?.server || this.config.piperServer;
            if (!server) {
                this.sendTo(obj.from, obj.command, [], obj.callback);
                return;
            }
            text2speech_1.default.getPiperVoices(server)
                .then(voices => this.sendTo(obj.from, obj.command, voices, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read the voices from the Piper server "${server}": ${e.toString()}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'getOpenRouterModels') {
            (0, openrouter_1.openRouterModelOptions)()
                .then(models => this.sendTo(obj.from, obj.command, models, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read the TTS models of OpenRouter: ${e.toString()}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'getOpenRouterSystemInfo') {
            // For the settings dialog: whether the system-wide AI settings have a key of OpenRouter
            this.openRouterSystemInfo()
                .then(info => this.sendTo(obj.from, obj.command, info, obj.callback))
                .catch(e => this.sendTo(obj.from, obj.command, { text: e.toString(), style: { color: 'red' } }, obj.callback));
        }
        else if (obj.callback && obj.command === 'getOpenRouterVoices') {
            // The dialog sends the model, so a model that is selected but not yet saved is used too
            const model = obj.message?.model ?? this.config.openrouterModel;
            (0, openrouter_1.openRouterVoiceOptions)(model || '')
                .then(voices => this.sendTo(obj.from, obj.command, voices, obj.callback))
                .catch(e => {
                this.log.warn(`Cannot read the voices of the OpenRouter model "${model}": ${e.toString()}`);
                this.sendTo(obj.from, obj.command, [], obj.callback);
            });
        }
        else if (obj.callback && obj.command === 'test') {
            const engine = obj.message?.engine || this.config.engine || 'en';
            const text = `${this.getHelloText(engine, obj.message)} ${this.helloCounter++}`;
            const testOptions = { ...obj.message };
            if (obj.callback) {
                testOptions.callback = (error) => {
                    this.sendTo(obj.from, obj.command, { error, result: error ? undefined : 'Ok' }, obj.callback);
                };
            }
            // The test button of an output sends the settings of that output (maybe not saved yet)
            const targets = testOptions.type ? [(0, outputs_1.messageOutput)(this.outputs, testOptions)] : (0, outputs_1.routeOutputs)(this.outputs);
            this.addToQueue({ text, testOptions, targets }).catch(e => this.log.error(`Cannot add to queue ${e}`));
        }
        else if (obj.callback && obj.command === 'testGenerate') {
            this.testGenerate(obj).catch(e => {
                this.log.error(`Cannot generate the test text: ${e}`);
                this.sendTo(obj.from, obj.command, { error: `Cannot generate speech file: ${e}` }, obj.callback);
            });
        }
        else if (obj.callback) {
            // Without an answer the caller would wait for its whole timeout
            this.sendTo(obj.from, obj.command, { error: `Unknown command "${obj.command}"`, reason: 'NOT_SUPPORTED' }, obj.callback);
        }
    }
    /**
     * Stop all running timers and terminate the instance
     *
     * @param unload True if the adapter is unloaded by the js-controller. In this case, the process must not be killed.
     * @param callback Called as soon as all timers are stopped
     */
    stopInstance = (unload, callback) => {
        if (this.processMessageTimeout) {
            this.clearTimeout(this.processMessageTimeout);
            this.processMessageTimeout = null;
        }
        if (this.timeoutRunning) {
            this.clearTimeout(this.timeoutRunning);
            this.timeoutRunning = null;
        }
        try {
            this?.log?.info?.('stopping...');
        }
        catch {
            // ignore
        }
        if (typeof callback === 'function') {
            callback();
        }
        if (!unload) {
            this.setTimeout(() => this.terminate(), 500);
        }
    };
    /**
     * Split a text into at most `maxParts` parts by the given separator.
     * In opposite to String.prototype.split with a limit, the rest of the string is not thrown away,
     * but returned as the last part.
     *
     * @param text Text to split
     * @param separator Separator character
     * @param maxParts Maximal number of parts
     * @returns Array with at most maxParts entries
     */
    static splitWithRest(text, separator, maxParts) {
        const parts = text.split(separator);
        if (parts.length <= maxParts) {
            return parts;
        }
        return [...parts.slice(0, maxParts - 1), parts.slice(maxParts - 1).join(separator)];
    }
    /**
     * Confirm a command with ack: the text is in the queue now. Without it, the state stays "not acknowledged"
     * and admin reports it as a command that the adapter did not take
     *
     * @param id the full ID of the state
     * @param val the value that was written
     */
    confirm(id, val) {
        this.setState(id, val, true).catch(e => this.log.warn(`Cannot confirm ${id}: ${e}`));
    }
    /**
     * Add a text to the say queue and start the processing of the queue.
     * The text could have the prefixes "language;", "volume;", "language;volume;" or "volume;language;",
     * e.g. "de;80;Hallo". A text starting with "!" will be placed at the beginning of the queue.
     *
     * @param props Text to say and optional language, volume and test options
     * @param onlyCache If true, the mp3 file will only be generated and cached, but not played
     */
    addToQueue = async (props, onlyCache) => {
        // Extract language and volume from "en;volume;Text to say"
        if (props.text.includes(';')) {
            /** Returns true if the given part is a pure number, like "80" */
            const isVolume = (part) => {
                const trimmed = part.trim();
                return !!trimmed && parseInt(trimmed, 10).toString() === trimmed;
            };
            /** Returns true if the given part looks like an engine name, like "de", "zh-CN", "ru_YA_CLOUD" or "freeTTS" */
            const isEngine = (part) => Object.prototype.hasOwnProperty.call(engines_1.sayitEngines, part.trim()) ||
                /^[a-z]{2}([-_][\w-]+)*$/i.test(part.trim());
            const arr3 = SayItAdapter.splitWithRest(props.text, ';', 3);
            const arr2 = SayItAdapter.splitWithRest(props.text, ';', 2);
            if (arr3.length === 3 && isVolume(arr3[0]) && isEngine(arr3[1])) {
                // "volume;language;text"
                props.volume = parseInt(arr3[0].trim(), 10);
                props.language = arr3[1].trim();
                props.text = arr3[2].trim();
            }
            else if (arr3.length === 3 && isEngine(arr3[0]) && isVolume(arr3[1])) {
                // "language;volume;text"
                props.language = arr3[0].trim();
                props.volume = parseInt(arr3[1].trim(), 10);
                props.text = arr3[2].trim();
            }
            else if (arr2.length === 2 && isVolume(arr2[0])) {
                // "volume;text"
                props.volume = parseInt(arr2[0].trim(), 10);
                props.text = arr2[1].trim();
            }
            else if (arr2.length === 2 && isEngine(arr2[0])) {
                // "language;text"
                props.language = arr2[0].trim();
                props.text = arr2[1].trim();
            }
            // Otherwise, the semicolons belong to the text and it stays unchanged
        }
        const targets = props.targets || (0, outputs_1.routeOutputs)(this.outputs, props.testOptions);
        if (props.volume !== undefined && Number.isNaN(props.volume)) {
            props.volume = undefined;
        }
        // Workaround for double text
        // find all similar texts with interval less than 500 ms (the same text for other outputs is not a double)
        const combined = [props.text, props.language || '', props.volume ?? '', targets.map(o => o.id).join(',')]
            .filter(t => t !== '')
            .join(';');
        if (this.tasks.find(task => task.combined === combined && Date.now() - task.ts < 500)) {
            // ignore it
            return;
        }
        const highPriority = props.text.startsWith('!');
        // The volume stays empty, if the text or the message gives none: then every output plays with its own volume
        const task = {
            text: props.text,
            language: props.language || (props.testOptions && props.testOptions.engine) || this.config.engine,
            volume: props.volume,
            onlyCache,
            ts: Date.now(),
            combined,
            testOptions: props.testOptions,
            targets,
        };
        // If more time than annoTimeout seconds has passed since the last text of an output, it plays its
        // announcement first. A message can bring its own announcement (like the test button of an output).
        // Alexa cannot play files, it has its own chime with the command "announcement".
        // With asterisk every file is a separate phone call, so the announcement would be an own call.
        const gongs = {};
        if (!onlyCache && !this.tasks.length) {
            const options = props.testOptions;
            if (options?.announce) {
                // The announcement file must be extracted to the disk first. This changes options.announce
                await this.prepareAnnounceFiles(options);
            }
            for (const output of targets) {
                const file = options?.announce !== undefined ? options.announce : output.announce;
                if (!file || output.type === 'alexa' || output.type === 'asterisk') {
                    continue;
                }
                const annoTimeout = parseInt(String(options?.annoTimeout ?? output.annoTimeout), 10) || 15;
                const lastSay = this.lastSays[output.id || output.type];
                if (lastSay && Date.now() - lastSay <= annoTimeout * 1000) {
                    continue;
                }
                gongs[output.id || output.type] = {
                    file,
                    // The announcement is played with this part (percent) of the volume of the text
                    volume: parseInt(String(options?.annoVolume ?? output.annoVolume), 10) || 50,
                };
            }
        }
        if (Object.keys(gongs).length) {
            // place as first the announcement mp3
            this.tasks.push({
                combined: ['announce', ...Object.keys(gongs)].join(';'),
                text: Object.values(gongs)[0].file,
                language: task.language,
                volume: props.volume,
                ts: task.ts,
                // The caller (e.g. the test button) is informed after the text, not after the announcement
                testOptions: props.testOptions ? { ...props.testOptions, callback: undefined } : undefined,
                targets: targets.filter(o => gongs[o.id || o.type]),
                gongs,
            });
            // and then text
            this.tasks.push(task);
        }
        else if (!onlyCache && highPriority) {
            this.tasks.unshift(task);
        }
        else {
            this.tasks.push(task);
        }
        this.processTasks().catch(() => { });
    };
    /**
     * Build the name of the cache file for the given text
     *
     * @param text Text with the language prefix, like "de;Hallo"
     * @returns Absolute file name of the cached file
     */
    getCachedFileName = (text) => {
        return (0, node_path_1.normalize)((0, node_path_1.join)(this.cacheDir, `${(0, node_crypto_1.createHash)('md5').update(text).digest('hex')}.${this.fileExt}`));
    };
    /**
     * Check if the given text was already generated and is still valid.
     * Expired files will be deleted.
     *
     * @param text Text with the language prefix, like "de;Hallo"
     * @returns Absolute file name of the cached file or false if not cached
     */
    isCached = (text) => {
        const md5filename = this.getCachedFileName(text);
        if ((0, node_fs_1.existsSync)(md5filename)) {
            const cacheExpiryDays = parseInt(this.config.cacheExpiryDays, 10);
            if (cacheExpiryDays) {
                try {
                    const fileStat = (0, node_fs_1.statSync)(md5filename);
                    if (fileStat.ctime &&
                        Date.now() - new Date(fileStat.ctime).getTime() > cacheExpiryDays * 1000 * 60 * 60 * 24) {
                        this.log.info('Cached File expired, remove and re-generate');
                        (0, node_fs_1.unlinkSync)(md5filename);
                        return false;
                    }
                }
                catch (e) {
                    this.log.warn(`Cannot check cache file "${md5filename}": ${e.toString()}`);
                    return false;
                }
            }
            return md5filename;
        }
        return false;
    };
    /**
     * Process the first task of the queue: generate the mp3 file if required (once for all outputs) and play it on
     * the outputs of the task at the same time. As soon as all outputs are done, the next task will be scheduled.
     */
    async processTasks() {
        if (this.processing || !this.tasks.length) {
            return;
        }
        this.processing = true;
        let error;
        let played = [];
        let waitMs = 0;
        try {
            const { onlyCache, testOptions, targets, gongs, volume } = this.tasks[0];
            let { text, language } = this.tasks[0];
            if (text[0] === '!') {
                text = text.substring(1);
            }
            const outputs = targets.filter(output => {
                if (engines_1.sayitOptions[output.type]) {
                    return true;
                }
                this.log.error(`Unknown play type: ${output.type}`);
                return false;
            });
            let fileName;
            // A test of the voice settings must not use the cache. The "say" command uses it, if possible.
            const isTest = !!testOptions && !testOptions.useCache;
            // find out if say.mp3 must be generated: if one of the outputs plays files (and not the announcement)
            const speechOutput = gongs ? undefined : outputs.find(output => engines_1.sayitOptions[output.type].mp3Required);
            const type = speechOutput?.type || this.speechType;
            const isGenerate = !!speechOutput && !speech2device_1.default.isPlayFile(text);
            language ||= (testOptions && testOptions.engine) || this.config.engine;
            // if no text => does not process
            if (isGenerate && text.length && this.text2speech && this.speech2device) {
                // Check: may be it is a file from DB filesystem, like /vis.0/main/img/door-bell.mp3
                if (text[0] === '/') {
                    let fileNameTemp;
                    if (!isTest && (this.config.cache || onlyCache)) {
                        fileNameTemp = this.isCached(text);
                    }
                    if (!fileNameTemp) {
                        // The name looks like "/vis.0/main/img/door-bell.mp3",
                        // so the leading slash must be removed to get the adapter name
                        const parts = text.replace(/^\//, '').split('/');
                        const _adapter = parts.shift();
                        const _path = parts.join('/');
                        let data;
                        try {
                            data = await this.readFileAsync(_adapter, _path);
                        }
                        catch {
                            // this.log.error(`Cache file does not exist "${text}": ${e.toString()}`);
                        }
                        if (!data) {
                            // maybe the file is from real FS
                            if ((0, node_fs_1.existsSync)(text)) {
                                try {
                                    data = { file: (0, node_fs_1.readFileSync)(text) };
                                }
                                catch (e) {
                                    this.log.error(`Cannot read file "${text}": ${e.toString()}`);
                                }
                            }
                            else {
                                this.log.warn(`File "${text}" not found`);
                            }
                        }
                        if (data?.file) {
                            // Cache the file
                            const targetFile = this.config.cache || onlyCache ? this.getCachedFileName(text) : this.MP3FILE;
                            try {
                                (0, node_fs_1.writeFileSync)(targetFile, data.file);
                                fileName = targetFile;
                            }
                            catch (e) {
                                this.log.error(`Cannot write file "${targetFile}": ${e.toString()}`);
                            }
                        }
                    }
                    else {
                        fileName = fileNameTemp;
                    }
                }
                this.log.info(`saying: ${text}`);
                // If a text first must be generated, and it is different from the last one
                if (!fileName) {
                    // do not cache if test options active, to test the voice generation too
                    if (this.sayLastGeneratedText !== `[${language}]${text}` || isTest) {
                        if (this.config.cache && !isTest) {
                            const md5filename = this.isCached(`${language};${text}`);
                            if (md5filename) {
                                fileName = md5filename;
                            }
                        }
                        if (!fileName) {
                            try {
                                fileName = await this.text2speech.sayItGetSpeech({
                                    type,
                                    text,
                                    language,
                                    volume,
                                    testOptions,
                                    // The rest of a long text is queued again for the same outputs
                                    targets,
                                });
                                // Only the content of MP3FILE could be reused for the next identical text,
                                // but not if it was generated with the voice settings of a test
                                this.sayLastGeneratedText =
                                    fileName === this.MP3FILE && !isTest ? `[${language}]${text}` : '';
                            }
                            catch (e) {
                                fileName = '';
                                error = `Cannot generate speech file: ${e}`;
                                this.log.error(error);
                            }
                        }
                    }
                    else {
                        fileName = this.MP3FILE;
                    }
                }
            }
            if (!onlyCache && text.length && this.speech2device) {
                if (!outputs.length) {
                    error = 'No output to play on';
                }
                else {
                    await this.setStateAsync('tts.playing', true, true);
                    try {
                        const speechDuration = fileName && this.text2speech ? (await this.text2speech.getDuration(fileName)) || 0 : 0;
                        // Shared by all outputs, so the file is uploaded once
                        const uploads = new Map();
                        const results = await Promise.all(outputs.map(output => this.playOn(output, {
                            text,
                            language,
                            volume,
                            testOptions,
                            fileName,
                            speechDuration,
                            speechError: error,
                            gong: gongs?.[output.id || output.type],
                            uploads,
                        })));
                        played = results.filter(result => result.ok).map(result => result.name);
                        if (!played.length) {
                            error ||=
                                results
                                    .map(result => outputs.length > 1 ? `${result.name}: ${result.failure}` : result.failure)
                                    .join('; ') || 'The file was not played';
                        }
                        else {
                            // Played on at least one output: the others are only logged
                            error = undefined;
                        }
                        // The next task starts when the last output is done with this one
                        waitMs = Math.max(0, ...results.map(result => result.end - Date.now()));
                    }
                    finally {
                        await this.setStateAsync('tts.playing', false, true);
                    }
                }
            }
        }
        catch (e) {
            error = `Cannot process task: ${e}`;
            this.log.error(error);
        }
        // Remove the processed task from the queue and inform the caller
        const task = this.tasks.shift();
        if (task?.testOptions?.callback) {
            task.testOptions.callback(error, played);
            task.testOptions.callback = undefined;
        }
        if (this.tasks.length) {
            this.timeoutRunning = this.setTimeout(() => {
                this.timeoutRunning = null;
                this.processing = false;
                this.processTasks().catch(e => this.log.error(`Cannot process tasks: ${e.toString()}`));
            }, 100 + waitMs);
        }
        else {
            this.processing = false;
        }
    }
    /**
     * Play a task on one output
     *
     * @param output The output
     * @param task The task
     * @param task.text Text to say or the file to play
     * @param task.language Engine of the text
     * @param task.volume Volume of the text or the message, if any
     * @param task.testOptions Options of the message
     * @param task.fileName The generated (or cached) speech file, if the text was generated
     * @param task.speechDuration Duration of the speech file in seconds
     * @param task.speechError Why the speech file could not be generated
     * @param task.gong The announcement of this output, if the task is the announcement
     * @param task.gong.file The announcement file on the disk
     * @param task.gong.volume Volume of the announcement in percent of the volume of the text
     * @param task.uploads The uploads shared by all outputs of the task
     * @returns If the output played it, and when it is done
     */
    async playOn(output, task) {
        const name = output.name || output.id || output.type;
        const text = task.gong ? task.gong.file : task.text;
        // Alexa, Windows and MediaPlayer24 speak the text themselves, the others play the generated file
        const needsFile = engines_1.sayitOptions[output.type].mp3Required && !speech2device_1.default.isPlayFile(text);
        if (needsFile && !task.fileName) {
            return { name, ok: false, failure: task.speechError || 'No speech file was generated', end: Date.now() };
        }
        let volume = await this.volumeOf(output, task.volume, task.testOptions);
        if (task.gong) {
            // We take the percent from actual volume
            volume = Math.round(((volume || 70) / 100) * task.gong.volume);
        }
        const props = {
            type: output.type,
            text,
            language: task.language,
            volume,
            testOptions: task.testOptions,
            // The output "system" recognizes its announcement by the name of the file
            output: task.gong ? { ...output, announce: task.gong.file } : output,
            duration: 0,
            uploads: task.uploads,
        };
        if (needsFile) {
            props.fileName = task.fileName;
            props.duration = task.speechDuration;
        }
        else if (speech2device_1.default.isPlayFile(text) && this.text2speech) {
            props.duration = (await this.text2speech.getDuration(text)) || 0;
        }
        let ok = false;
        try {
            ok = !!(await this.speech2device?.playFile(props));
        }
        catch (e) {
            props.failure = `Cannot play file: ${e}`;
            this.log.error(this.outputs.length > 1 ? `${name}: ${props.failure}` : props.failure);
        }
        this.lastSays[output.id || output.type] = Date.now();
        return {
            name,
            ok,
            // e.g. no device selected: the caller (like the test button) must not get "ok"
            failure: ok ? undefined : props.failure || 'The file was not played',
            end: Date.now() + (props.duration || 0) * 1000,
        };
    }
    /**
     * Copy one of the delivered announcement mp3 files into the "tts.userfiles" meta object,
     * so it could be selected in the configuration dialog. Existing files will not be overwritten.
     *
     * @param file Name of the file in the "mp3" directory of the adapter
     */
    async uploadFile(file) {
        const sourceFile = (0, node_path_1.join)(this.rootDir, 'mp3', file);
        try {
            const stat = (0, node_fs_1.statSync)(sourceFile);
            if (!stat.isFile()) {
                // ignore not a file
                return;
            }
        }
        catch {
            // ignore not a file
            return;
        }
        let data;
        try {
            data = await this.readFileAsync(this.namespace, `tts.userfiles/${file}`);
        }
        catch {
            // ignore error
        }
        if (!data) {
            try {
                const fileData = (0, node_fs_1.readFileSync)(sourceFile);
                this.log.debug(`Upload file: ${sourceFile} (${fileData.length} bytes)`);
                await this.writeFileAsync(this.namespace, `tts.userfiles/${file}`, fileData);
            }
            catch (e) {
                this.log.error(`Cannot write file "${sourceFile}": ${e.toString()}`);
            }
        }
    }
    /** Copy all delivered announcement mp3 files into the "tts.userfiles" meta object */
    async uploadFiles() {
        const mp3Dir = (0, node_path_1.join)(this.rootDir, 'mp3');
        if ((0, node_fs_1.existsSync)(mp3Dir)) {
            this.log.info('Upload announce mp3 files');
            let obj;
            try {
                obj = await this.getForeignObjectAsync(this.namespace);
            }
            catch {
                // ignore
            }
            if (!obj) {
                await this.setForeignObjectAsync(this.namespace, {
                    type: 'meta',
                    common: {
                        name: 'User files for SayIt',
                        type: 'meta.user',
                    },
                    native: {},
                });
            }
            const files = (0, node_fs_1.readdirSync)(mp3Dir);
            for (let f = 0; f < files.length; f++) {
                await this.uploadFile(files[f]);
            }
        }
        else {
            this.log.warn(`Directory with announce files not found: ${mp3Dir}`);
        }
    }
    /**
     * Extract the configured announcement file from the ioBroker files' storage to the disk,
     * because it must be played like a normal file. The given config will be modified:
     * "announce" will contain the absolute path of the extracted file.
     *
     * @param config Adapter configuration or test options with the announcement settings
     * @param config.announce Name of the announcement file in the "tts.userfiles" storage
     * @param config.annoDuration Duration of the announcement in seconds
     * @param config.annoTimeout Time in seconds after the last text, when the announcement must be played again
     * @param config.annoVolume Volume of the announcement in percent of the actual volume
     */
    async prepareAnnounceFiles(config) {
        if (config.announce) {
            config.annoDuration = parseInt(config.annoDuration, 10) || 0;
            config.annoTimeout = parseInt(config.annoTimeout, 10) || 15;
            config.annoVolume = parseInt(config.annoVolume, 10) || 70; // percent from actual volume
            // remove "tts.userfiles/" from file name
            const fileName = config.announce.split('/').pop();
            if (!fileName) {
                config.announce = '';
                return;
            }
            // The announcement is stored in the data directory, because the adapter directory
            // will be deleted by every update and could be write-protected
            const localFileName = (0, node_path_1.join)(this.dataDir, fileName);
            if (!(0, node_fs_1.existsSync)(localFileName)) {
                try {
                    const data = await this.readFileAsync(this.namespace, `tts.userfiles/${fileName}`);
                    if (data?.file) {
                        try {
                            (0, node_fs_1.writeFileSync)(localFileName, data.file);
                            config.announce = localFileName;
                        }
                        catch (e) {
                            this.log.error(`Cannot write file "${localFileName}": ${e.toString()}`);
                            config.announce = '';
                        }
                    }
                    else {
                        this.log.error(`Announcement file "${fileName}" is empty`);
                        config.announce = '';
                    }
                }
                catch (e) {
                    this.log.error(`Cannot read file "tts.userfiles/${fileName}": ${e.toString()}`);
                    config.announce = '';
                }
            }
            else {
                config.announce = localFileName;
            }
        }
    }
    /**
     * Convert the configuration of version 1 to version 2 (if not done yet), prepare the cache directory,
     * create the engines and subscribe to the states.
     */
    async start() {
        if (!this.config.convertedV1toV2) {
            // Rename the configuration attributes of version 1 to the new names.
            // The adapter will be restarted by js-controller after the configuration is written.
            const newConfig = JSON.parse(JSON.stringify(this.config));
            newConfig.engine ||= '';
            if (newConfig.type === 'system') {
                newConfig.systemCommand = newConfig.command;
                newConfig.systemPlayer = newConfig.player;
            }
            else if (newConfig.type === 'mp24ftp') {
                newConfig.mp24Server = newConfig.server;
                newConfig.ftpUser = newConfig.user;
                newConfig.ftpPort = newConfig.port;
                newConfig.ftpPassword = newConfig.pass;
            }
            else if (newConfig.type === 'mp24') {
                newConfig.mp24Server = newConfig.server;
            }
            else if (newConfig.type === 'chromecast') {
                newConfig.chromecastDevice = newConfig.cDevice;
            }
            else if (newConfig.type === 'googleHome') {
                newConfig.googleHomeServer = newConfig.server;
            }
            else if (newConfig.type === 'sonos') {
                newConfig.sonosDevice = newConfig.device;
            }
            else if (newConfig.type === 'browser') {
                newConfig.browserInstance = newConfig.instance;
            }
            else if (newConfig.type === 'mpd') {
                newConfig.mpdInstance = newConfig.mpd_device;
            }
            else if (newConfig.type === 'heos') {
                newConfig.heosDevice = newConfig.heos_device;
            }
            newConfig.webInstance = newConfig.web;
            delete newConfig.server;
            delete newConfig.mpd_device;
            delete newConfig.heos_device;
            delete newConfig.web;
            delete newConfig.command;
            delete newConfig.player;
            delete newConfig.user;
            delete newConfig.port;
            delete newConfig.pass;
            delete newConfig.cDevice;
            delete newConfig.instance;
            delete newConfig.sonos;
            delete newConfig.googleHome;
            delete newConfig.device;
            if (newConfig.engine === 'ru_YA_CLOUD') {
                newConfig.yandexKey = newConfig.key;
                newConfig.yandexCloudVoice = newConfig.voice;
                newConfig.yandexFolderID = newConfig.folderID;
                newConfig.yandexEmotion = newConfig.emotion;
            }
            else if (newConfig.engine === 'ru_YA') {
                newConfig.yandexKey = newConfig.key;
                newConfig.yandexVoice = newConfig.voice;
                newConfig.yandexEmotion = newConfig.emotion;
                newConfig.yandexDrunk = newConfig.drunk;
                newConfig.yandexIll = newConfig.ill;
                newConfig.yandexRobot = newConfig.robot;
            }
            else if (newConfig.engine.includes('_CLOUD_')) {
                newConfig.cloudInstance = newConfig.cloud;
            }
            else if (newConfig.engine.includes('_AP_')) {
                newConfig.awsAccessKey = newConfig.accessKey;
                newConfig.awsSecretKey = newConfig.secretKey;
                newConfig.awsRegion = newConfig.region;
            }
            delete newConfig.accessKey;
            delete newConfig.secretKey;
            delete newConfig.region;
            delete newConfig.robot;
            delete newConfig.ill;
            delete newConfig.drunk;
            delete newConfig.emotion;
            delete newConfig.voice;
            delete newConfig.key;
            delete newConfig.folderID;
            delete newConfig.cloud;
            newConfig.convertedV1toV2 = true;
            const configObj = await this.getForeignObjectAsync(`system.adapter.${this.namespace}`);
            if (configObj) {
                configObj.native = newConfig;
                await this.setForeignObjectAsync(configObj._id, configObj);
                // wait for restart
                return;
            }
            throw new Error('Cannot get instance config object');
        }
        if (this.config.browserVis === undefined) {
            const configObj = await this.getForeignObjectAsync(`system.adapter.${this.namespace}`);
            if (configObj) {
                configObj.native.browserVis = '';
                await this.setForeignObjectAsync(configObj._id, configObj);
                // wait for restart
                return;
            }
            throw new Error('Cannot get instance config object');
        }
        this.config.browserVis = this.config.browserVis.toString();
        if (!this.config.outputsConverted) {
            // Up to version 5.9.0 an instance had one output. It becomes the first entry of the outputs. The old
            // attributes stay, so an older version still works after a downgrade (with the settings of this moment).
            // If the outputs were already set up in the dialog (the instance was not running), they stay as they are.
            const configObj = await this.getForeignObjectAsync(`system.adapter.${this.namespace}`);
            if (!configObj) {
                throw new Error('Cannot get instance config object');
            }
            if (!Array.isArray(configObj.native.outputs) || !configObj.native.outputs.length) {
                configObj.native.outputs = [(0, outputs_1.convertOutput)(configObj.native)];
                this.log.info(`The output "${this.config.type}" was converted into the first entry of the outputs`);
            }
            configObj.native.outputsConverted = true;
            await this.setForeignObjectAsync(configObj._id, configObj);
            // wait for restart
            return;
        }
        const systemConfig = await this.getForeignObjectAsync('system.config');
        this.lang = systemConfig?.common?.language || 'de';
        this.config.engine ||= this.lang || 'de';
        if (this.config.engine === 'ru_YA_CLOUD') {
            this.fileExt = 'ogg';
        }
        else {
            this.fileExt = 'mp3';
        }
        this.MP3FILE = (0, node_path_1.normalize)((0, node_path_1.join)(this.dataDir, `${this.namespace}.say.${this.fileExt}`));
        this.outFileExt = this.fileExt;
        // The outputs get the IDs of their states, and their announcement files are extracted to the disk
        this.outputs = (0, outputs_1.withIds)(Array.isArray(this.config.outputs) ? this.config.outputs : [], this.FORBIDDEN_CHARS);
        for (const output of this.outputs) {
            output.browserVis = (output.browserVis ?? '').toString();
            await this.prepareAnnounceFiles(output);
        }
        if (!this.outputs.some(outputs_1.isActive)) {
            this.log.warn('No output is active: texts are not played anywhere. Add one in the tab "Outputs"');
        }
        // If cache enabled
        if (this.config.cache) {
            // An absolute path is taken as it is. A relative one is resolved against the data directory of the adapter
            // in "iobroker-data" and never against the installation tree, because npm prunes everything
            // in "node_modules" that is not a package (#442). The old default "../../cache/" still resolves
            // to "<install root>/cache", so the existing instances keep their cache.
            const cacheDir = this.config.cacheDir?.trim() || 'cache';
            this.cacheDir = (0, node_path_1.normalize)((0, node_path_1.isAbsolute)(cacheDir) ? cacheDir : (0, node_path_1.join)(this.dataDir, cacheDir)).replace(/[/\\]$/, '');
            // Create cache directory, if it does not exist
            if (!(0, node_fs_1.existsSync)(this.cacheDir)) {
                try {
                    (0, node_fs_1.mkdirSync)(this.cacheDir, { recursive: true });
                    this.log.info(`Cache directory "${this.cacheDir}" created`);
                }
                catch (e) {
                    this.log.error(`Cannot create "${this.cacheDir}": ${e.message}`);
                    this.config.cache = false;
                }
            }
            else {
                let engine = '';
                // Read the old engine
                if ((0, node_fs_1.existsSync)((0, node_path_1.join)(this.cacheDir, 'engine.txt'))) {
                    try {
                        engine = (0, node_fs_1.readFileSync)((0, node_path_1.join)(this.cacheDir, 'engine.txt')).toString();
                    }
                    catch (e) {
                        this.log.error(`Cannot read file "${(0, node_path_1.join)(this.cacheDir, 'engine.txt')}": ${e.toString()}`);
                    }
                }
                // If engine changed, all cached files are invalid
                if (engine !== this.cacheSignature) {
                    // Delete only the cached files, named like "<md5>.mp3", because the user could
                    // select a directory with other files as the cache directory
                    const files = (0, node_fs_1.readdirSync)(this.cacheDir);
                    for (let f = 0; f < files.length; f++) {
                        if (!/^[0-9a-f]{32}\.\w+$/.test(files[f])) {
                            continue;
                        }
                        const fileName = (0, node_path_1.join)(this.cacheDir, files[f]);
                        try {
                            if ((0, node_fs_1.existsSync)(fileName) && !(0, node_fs_1.lstatSync)(fileName).isDirectory()) {
                                (0, node_fs_1.unlinkSync)(fileName);
                            }
                        }
                        catch (e) {
                            this.log.error(`Cannot remove cache file "${fileName}": ${e.toString()}`);
                        }
                    }
                    try {
                        (0, node_fs_1.writeFileSync)((0, node_path_1.join)(this.cacheDir, 'engine.txt'), this.cacheSignature);
                    }
                    catch (e) {
                        this.log.error(`Cannot write file "${(0, node_path_1.join)(this.cacheDir, 'engine.txt')}": ${e.toString()}`);
                    }
                }
            }
        }
        // initialize tts.text
        await this.setStateAsync('tts.playing', false, true);
        // calculate weblink for devices that require it (one web server for all outputs)
        if (this.outputs.some(output => (0, outputs_1.isActive)(output) && outputs_1.WEB_SERVER_TYPES.includes(output.type))) {
            // Without a selected instance the ID would be "system.adapter.", which js-controller rejects
            const id = this.config.webInstance ? `system.adapter.${this.config.webInstance}` : '';
            this.webLink = this.getWebLink(id ? (await this.getForeignObjectAsync(id)) : null, this.config.webServer, this.config.webInstance);
            // update web link on changes
            if (id) {
                await this.subscribeForeignObjectsAsync(id);
            }
        }
        // initialize tts.text
        let textState;
        try {
            textState = await this.getStateAsync('tts.text');
        }
        catch {
            // ignore
        }
        if (!textState) {
            await this.setStateAsync('tts.text', '', true);
        }
        // create Text2Speech and Speech2Device
        this.options = {
            outFileExt: this.outFileExt,
            addToQueue: this.addToQueue,
            getCachedFileName: this.getCachedFileName,
            isCached: this.isCached,
            MP3FILE: this.MP3FILE,
            sayLastVolume: 70,
            singleOutput: this.outputs.filter(outputs_1.isActive).length <= 1,
            webLink: this.webLink,
            getWebLink: this.getWebLink,
        };
        try {
            this.text2speech = new text2speech_1.default(this, this.options);
            this.speech2device = new speech2device_1.default(this, this.options);
        }
        catch (e) {
            this.log.error(`Cannot initialize engines: ${e.toString()}`);
            return;
        }
        // initialize tts.volume
        let volumeState;
        try {
            volumeState = await this.getStateAsync('tts.volume');
        }
        catch {
            // ignore
        }
        let volume = volumeState ? parseInt(volumeState.val, 10) : 70;
        if (Number.isNaN(volume)) {
            volume = 70;
        }
        if (!volumeState) {
            await this.setStateAsync('tts.volume', volume, true);
        }
        this.options.sayLastVolume = volume;
        const host = this.outputs.find(output => (0, outputs_1.isActive)(output) && output.type === 'system');
        if (host) {
            await this.speech2device?.sayItSystemVolume(volume, host.systemPlayer);
        }
        await this.createOutputStates();
        await this.subscribeStatesAsync('*');
    }
    /**
     * Create the states "outputs.<id>.text" of the active outputs, which play a text only on that output,
     * and delete the states of the outputs that were removed, renamed or switched off
     */
    async createOutputStates() {
        const active = this.outputs.filter(outputs_1.isActive);
        if (active.length) {
            await this.setObjectNotExistsAsync('outputs', {
                type: 'folder',
                common: { name: 'Outputs' },
                native: {},
            });
        }
        for (const output of active) {
            await this.extendObjectAsync(`outputs.${output.id}`, {
                type: 'channel',
                common: { name: output.name || output.type, desc: output.type },
                native: {},
            });
            await this.extendObjectAsync(`outputs.${output.id}.text`, {
                type: 'state',
                common: {
                    name: `Text for ${output.name || output.type}`,
                    desc: 'Writing a text says it only on this output (same prefixes as tts.text)',
                    type: 'string',
                    role: 'media.tts',
                    read: true,
                    write: true,
                    def: '',
                },
                native: {},
            });
        }
        const channels = await this.getObjectViewAsync('system', 'channel', {
            startkey: `${this.namespace}.outputs.`,
            endkey: `${this.namespace}.outputs.香`,
        });
        for (const row of channels?.rows || []) {
            const id = row.id.substring(`${this.namespace}.outputs.`.length);
            if (!id.includes('.') && !active.some(output => output.id === id)) {
                this.log.info(`Delete the states of the output "${id}", which is not active anymore`);
                await this.delObjectAsync(row.id, { recursive: true });
            }
        }
        if (!active.length && (await this.getObjectAsync('outputs'))) {
            await this.delObjectAsync('outputs', { recursive: true });
        }
    }
    /**
     * Log why there is no link to the web server and keep the reason for the answer to the caller (e.g. test button)
     *
     * @param text The reason
     * @returns Always an empty link
     */
    noWebLink(text) {
        this.log.error(text);
        // The options do not exist yet, if the link is calculated by the start of the adapter
        if (this.options) {
            this.options.webLinkError = text;
        }
        return '';
    }
    /**
     * Build the URL of the web server, over which the generated mp3 file could be played by an external device
     *
     * @param obj Instance object of the web adapter (null if no web instance is selected)
     * @param webServer IP address of the web server (used if the web adapter is bound to 0.0.0.0)
     * @param webInstance Name of the web instance, like "web.0"
     * @returns Link like "http://192.168.1.1:8082" or an empty string if the web server cannot be used
     */
    getWebLink = (obj, webServer, webInstance) => {
        if (!webInstance) {
            return this.noWebLink('No web instance selected. Please select "Web instance" and "Web server IP" in the tab "Outputs"');
        }
        if (!obj?.native) {
            return this.noWebLink(`Cannot read information about "${webInstance}". No web server is active`);
        }
        if (obj.native.auth) {
            return this.noWebLink(`Cannot use server "${obj._id}" with authentication for sonos/heos/squeezebox/wiim/assistant/bose/kodi/fully/chromecast. Select other or create another one.`);
        }
        let host;
        if (obj.native.bind === 'localhost' || obj.native.bind === '127.0.0.1') {
            return this.noWebLink(`Selected web server "${obj._id}" is only on local device available. Select other or create another one.`);
        }
        else if (obj.native.bind === '0.0.0.0') {
            host = webServer || this.config.webServer;
            if (!host) {
                return this.noWebLink(`Web server "${obj._id}" is bound to all interfaces. Please define the IP address of the server in the configuration.`);
            }
        }
        else {
            host = obj.native.bind;
        }
        if (host.includes(':')) {
            // A link-local IPv6 address is valid only together with the network interface of this host (#399)
            if (/^fe80:/i.test(host)) {
                this.log.warn(`Web server address "${host}" is a link-local IPv6 address and cannot be reached by the devices. Please select an IPv4 address.`);
            }
            // IPv6 addresses must be written in square brackets in a URL
            host = `[${host.replace(/^\[|\]$/g, '')}]`;
        }
        return `http${obj.native.secure ? 's' : ''}://${host}:${obj.native.port}`;
    };
    /** Prepare the data directory, upload the announcement files and start the adapter */
    async main() {
        try {
            // create directory
            if (!(0, node_fs_1.existsSync)(this.dataDir)) {
                (0, node_fs_1.mkdirSync)(this.dataDir, { recursive: true });
            }
        }
        catch (err) {
            this.log.error(`Could not create Storage directory: ${err}`);
            this.dataDir = __dirname;
        }
        if (process.argv?.includes('--install') ||
            (!process.argv?.includes('--force') && // If no arguments or no --force
                !this.common?.enabled && // And adapter is not enabled
                !process.argv?.includes('--debug')) // and not debug
        ) {
            this.log.info('Install process. Upload files and stop.');
            // Check if files exists in data storage
            await this.uploadFiles();
            this.stopInstance();
        }
        else {
            // Check if files exists in data storage
            await this.uploadFiles();
            await this.start();
        }
    }
}
exports.SayItAdapter = SayItAdapter;
// If started as allInOne mode => return function to create instance
if (require.main !== module) {
    // Export the constructor in compact mode
    module.exports = (options) => new SayItAdapter(options);
}
else {
    // otherwise start the instance directly
    (() => new SayItAdapter())();
}
//# sourceMappingURL=main.js.map