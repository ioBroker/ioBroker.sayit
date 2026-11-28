type EngineType =
    | 'en'
    | 'de'
    | 'pl'
    | 'uk'
    | 'ru'
    | 'it'
    | 'pt'
    | 'es'
    | 'fr'
    | 'nl'
    | 'zh-CN'
    | 'freeTTS'
    | 'piper'
    | 'openrouter'
    | 'ru_YA'
    | 'ru_YA_CLOUD'
    | 'ru-RU_CLOUD_Female'
    | 'ru-RU_CLOUD_Male'
    | 'de-DE_CLOUD_Female'
    | 'de-DE_CLOUD_Male'
    | 'de-DE_CLOUD_Female_Vicki'
    | 'de-DE_CLOUD_Male_Daniel'
    | 'de-AT_CLOUD_Female_Hannah'
    | 'en-US_CLOUD_Female'
    | 'en-US_CLOUD_Male'
    | 'da-DK_CLOUD_Female'
    | 'da-DK_CLOUD_Male'
    | 'en-AU_CLOUD_Female'
    | 'en-AU_CLOUD_Male'
    | 'en-GB_CLOUD_Female_Amy'
    | 'en-GB_CLOUD_Male'
    | 'en-GB_CLOUD_Female_Emma'
    | 'en-GB_CLOUD_Male_Arthur'
    | 'en-GB-WLS_CLOUD_Female'
    | 'en-GB-WLS_CLOUD_Male'
    | 'cy-GB_CLOUD_Female'
    | 'cy-GB_CLOUD_Male'
    | 'en-IN_CLOUD_Female'
    | 'en-US_CLOUD_Female_Ivy'
    | 'en-US_CLOUD_Male_Justin'
    | 'en-US_CLOUD_Female_Kendra'
    | 'en-US_CLOUD_Female_Kimberly'
    | 'es-ES_CLOUD_Female'
    | 'es-ES_CLOUD_Male'
    | 'es-US_CLOUD_Female'
    | 'es-US_CLOUD_Male'
    | 'fr-CA_CLOUD_Female'
    | 'fr-FR_CLOUD_Female'
    | 'fr-FR_CLOUD_Male'
    | 'is-IS_CLOUD_Female'
    | 'is-IS_CLOUD_Male'
    | 'it-IT_CLOUD_Female'
    | 'it-IT_CLOUD_Male'
    | 'no-NO_CLOUD_Female'
    | 'no-NO_CLOUD_Female_Ida'
    | 'nl-NL_CLOUD_Female'
    | 'nl-NL_CLOUD_Male'
    | 'pl-PL_CLOUD_Male_Jacek'
    | 'pl-PL_CLOUD_Female_Ewa'
    | 'pl-PL_CLOUD_Male_Jan'
    | 'pl-PL_CLOUD_Female'
    | 'pt-BR_CLOUD_Female'
    | 'pt-BR_CLOUD_Male'
    | 'pt-BR_CLOUD_Female_Camila'
    | 'pt-PT_CLOUD_Male'
    | 'pt-PT_CLOUD_Female'
    | 'ro-RO_CLOUD_Female'
    | 'sv-SE_CLOUD_Female'
    | 'tr-TR_CLOUD_Female'
    | 'ko-KR_CLOUD_Female'
    | 'en-US'
    | 'en-GB'
    | 'de-DE'
    | 'it-IT'
    | 'es-ES'
    | 'fr-FR'
    | 'ru-RU'
    | 'en_CoquiTTS'
    | 'es_CoquiTTS'
    | 'fr_CoquiTTS'
    | 'de_CoquiTTS'
    | 'nl_CoquiTTS'
    | 'ja_CoquiTTS'
    | 'ru-RU_AP_Female'
    | 'ru-RU_AP_Male'
    | 'de-DE_AP_Female'
    | 'de-DE_AP_Female_Vicki'
    | 'de-DE_AP_Male'
    | 'de-DE_AP_Male_Daniel'
    | 'de-AT_AP_Female_Hannah'
    | 'en-US_AP_Female'
    | 'en-US_AP_Male'
    | 'da-DK_AP_Female'
    | 'da-DK_AP_Male'
    | 'en-AU_AP_Female'
    | 'en-AU_AP_Male'
    | 'en-GB_AP_Female_Amy'
    | 'en-GB_AP_Male'
    | 'en-GB_AP_Female_Emma'
    | 'en-GB_AP_Male_Arthur'
    | 'en-GB-WLS_AP_Female'
    | 'en-GB-WLS_AP_Male'
    | 'cy-GB_AP_Female'
    | 'cy-GB_AP_Male'
    | 'en-IN_AP_Female'
    | 'en-US_AP_Female_Ivy'
    | 'en-US_AP_Male_Justin'
    | 'en-US_AP_Female_Kendra'
    | 'en-US_AP_Female_Kimberly'
    | 'es-ES_AP_Female'
    | 'es-ES_AP_Male'
    | 'es-US_AP_Female'
    | 'es-US_AP_Male'
    | 'fr-CA_AP_Female'
    | 'fr-FR_AP_Female'
    | 'fr-FR_AP_Male'
    | 'is-IS_AP_Female'
    | 'is-IS_AP_Male'
    | 'it-IT_AP_Female'
    | 'it-IT_AP_Male'
    | 'no-NO_AP_Female'
    | 'no-NO_AP_Female_Ida'
    | 'nl-NL_AP_Female'
    | 'nl-NL_AP_Male'
    | 'pl-PL_AP_Male_Jacek'
    | 'pl-PL_AP_Female_Ewa'
    | 'pl-PL_AP_Male_Jan'
    | 'pl-PL_AP_Female'
    | 'pt-BR_AP_Female'
    | 'pt-BR_AP_Male'
    | 'pt-PT_AP_Male'
    | 'pt-PT_AP_Female'
    | 'ro-RO_AP_Female'
    | 'sv-SE_AP_Female'
    | 'tr-TR_AP_Female'
    | 'ko-KR_AP_Female'
    | 'en-US_AP_Female_Joanna'
    | 'en-US_AP_Male_Kevin'
    | 'en-US_AP_Male_Matthew'
    | 'en-US_AP_Female_Ruth'
    | 'en-US_AP_Male_Stephen'
    | 'en-AU_AP_Female_Olivia'
    | 'en-IE_AP_Female_Niamh'
    | 'en-NZ_AP_Female_Aria'
    | 'en-ZA_AP_Female_Ayanda'
    | 'fr-FR_AP_Female_Lea'
    | 'fr-FR_AP_Male_Remi'
    | 'fr-CA_AP_Female_Gabrielle'
    | 'fr-CA_AP_Male_Liam'
    | 'fr-BE_AP_Female_Isabelle'
    | 'es-ES_AP_Female_Lucia'
    | 'es-ES_AP_Male_Sergio'
    | 'es-US_AP_Female_Lupe'
    | 'es-MX_AP_Male_Andres'
    | 'es-MX_AP_Female_Mia'
    | 'it-IT_AP_Female_Bianca'
    | 'it-IT_AP_Male_Adriano'
    | 'pt-BR_AP_Female_Camila'
    | 'pt-BR_AP_Male_Thiago'
    | 'nl-BE_AP_Female_Lisa'
    | 'pl-PL_AP_Female_Ola'
    | 'da-DK_AP_Female_Sofie'
    | 'sv-SE_AP_Female_Elin'
    | 'ja-JP_AP_Female_Mizuki'
    | 'ja-JP_AP_Male_Takumi'
    | 'ja-JP_AP_Female_Tomoko'
    | 'ja-JP_AP_Female_Kazuha'
    | 'zh-CN_AP_Female_Zhiyu'
    | 'hi-IN_AP_Female_Aditi'
    | 'hi-IN_AP_Female_Kajal'
    | 'ar-XL_AP_Male_Zayd'
    | 'ar-XL_AP_Female_Hala'
    | 'ca-ES_AP_Female_Arlet'
    | 'sk-SK_AP_Female_Laura'
    | 'fi-FI_AP_Female_Suvi';

/**
 * Configuration of the adapter instance.
 * The default values are defined in the "native" section of io-package.json.
 */
export interface SayItAdapterConfig {
    /** Type of the output device */
    type:
        | 'system'
        | 'mp24ftp'
        | 'mp24'
        | 'chromecast'
        | 'googleHome'
        | 'sonos'
        | 'browser'
        | 'mpd'
        | 'heos'
        | 'squeezebox'
        | 'wiim'
        | 'assistant'
        | 'bluetoothPlayer'
        | 'alexa'
        | 'bose'
        | 'kodi'
        | 'asterisk'
        | 'fully'
        | 'windows';
    /** Own play command for the type "system". "%s" will be replaced by the file name */
    systemCommand: string;
    /** Player used for the type "system" on linux: "mpg321", "omxplayer" or "mplayer" */
    systemPlayer: string;
    /** Store the generated files on the disk */
    cache: boolean;
    /** Delete cached files after this number of days. 0 - never delete */
    cacheExpiryDays: number;
    /** Cache directory. Relative paths are relative to the data directory of the adapter (iobroker-data/sayit) */
    cacheDir: string;
    /** Engine (voice) used for the text generation */
    engine: EngineType;
    /**
     * Provider of the engine, like "google" or "polly". Used only by the configuration dialog to filter
     * the list of the engines and never read by the adapter. If it is missing, it is derived from "engine".
     */
    engineProvider?: string;
    /** ID of the sonos device, like "sonos.0.root.192_168_1_1" */
    sonosDevice: string;
    /** ID of the HEOS player, like "heos.0.players.123456" */
    heosDevice: string;
    /** ID of the player of the squeezeboxrpc adapter, like "squeezeboxrpc.0.Players.Kitchen" */
    squeezeboxDevice: string;
    /** ID of the streamer of the wiim adapter, like "wiim.0.Kitchen" */
    wiimDevice: string;
    /** Instance of the assistant adapter for all satellites, like "assistant.0", or one satellite, like "assistant.0.satellites.kitchen" */
    assistantDevice: string;
    /** Instance of the bluetooth-player adapter for all speakers, like "bluetooth-player.0", or one speaker, like "bluetooth-player.0.speakers.F4B6888B243C" */
    bluetoothPlayerDevice: string;
    /** ID of the echo device of the alexa2 adapter, like "alexa2.0.Echo-Devices.G0912345678" */
    alexaDevice: string;
    /** Command of the alexa2 adapter: "speak" or "announcement" (with the chime of Alexa) */
    alexaCommand: 'speak' | 'announcement';
    /** Instance of the bosesoundtouch adapter (one instance per speaker), like "bosesoundtouch.0" */
    boseInstance: string;
    /** App key, which is sent with the notification to the Bose speaker. Empty - "ioBroker.sayit" is used */
    boseAppKey: string;
    /** Instance of the kodi adapter (one instance per Kodi), like "kodi.0" */
    kodiInstance: string;
    /** Instance of the asterisk adapter, like "asterisk.0" */
    asteriskInstance: string;
    /** Telephone number, which is called by the asterisk adapter */
    asteriskTelnr: string;
    /** Telephone number, which is shown to the callee. Empty - anonymous call */
    asteriskCallerId: string;
    /** How many times the message is repeated in the call. Empty - default of the asterisk adapter (5) */
    asteriskRepeat: number | string;
    /** ID of the tablet of the fullybrowser adapter, like "fullybrowser.0.Kitchen" */
    fullyDevice: string;
    /** Instance of the MPD adapter, like "mpd.0" */
    mpdInstance: string;
    /** IP address of the google home device */
    googleHomeServer: string;
    /** ID of the chromecast device, like "chromecast.0.MyDevice" */
    chromecastDevice: string;
    /** IP address of the android device with the MediaPlayer24 app */
    mp24Server: string;
    ftpPort: number | string;
    ftpUser: string;
    ftpPassword: string;
    /** Name of the browser instance for vis or "FFFFFFFF" for all instances */
    browserInstance: string;
    /** Which vis version must be controlled: "" - both, "1" - vis, "2" - vis-2, "aura" - Aura dashboards */
    browserVis: '' | '1' | '2' | 'aura';
    /** Aura instance for browserVis "aura", like "aura.0" */
    browserAuraInstance?: `${string}.${number}`;
    /** Instance of the web adapter, like "web.0" */
    webInstance: `${string}.${number}`;
    /** IP address of the web server. Used if the web adapter is bound to 0.0.0.0 */
    webServer: string;
    /** Name of the announcement file in the "tts.userfiles" storage */
    announce: string;
    /** Time in seconds after the last text, when the announcement must be played again */
    annoTimeout: number | string;
    /** Duration of the announcement in seconds. 0 - detect automatically */
    annoDuration: number | string;
    /** Volume of the announcement in percent of the actual volume */
    annoVolume: number | string;
    cloudAppKey: string;
    /** Instance of the cloud adapter, like "cloud.0" */
    cloudInstance: string;
    yandexKey: string;
    yandexEmotion: string;
    yandexFolderID: string;
    yandexCloudVoice: string;
    yandexVoice: string;
    yandexDrunk: boolean;
    yandexIll: boolean;
    yandexRobot: boolean;
    /** Where the keys of AWS Polly come from: "manager" - a credential of the central credential store, "manual" (or empty) - awsAccessKey, awsSecretKey and awsRegion */
    awsCredentialType: 'manager' | 'manual' | '';
    /** Credential of the type "aws" with the keys and the region, like "system.credentials.aws" (for "manager") */
    awsCredentialId: string;
    awsAccessKey: string;
    awsSecretKey: string;
    awsRegion: string;
    /** API key for freetts.org. Programmatic access is only possible with a key */
    freettsApiKey: string;
    /** Voice of freetts.org, like "de-DE-KatjaNeural". It defines the language too */
    freettsVoice: string;
    /** Speaking rate for freetts.org in percent. Allowed range: -50 .. +100 */
    freettsRate: number | string;
    /** Pitch for freetts.org in Hz. Allowed range: -20 .. +20 */
    freettsPitch: number | string;
    /** Address of the Piper HTTP server, like "http://192.168.1.10:5000" */
    piperServer: string;
    /** Voice of the Piper server, like "de_DE-thorsten-high". It defines the language too. Empty - the default voice of the server */
    piperVoice: string;
    /** Speaker of a voice with several speakers. Empty - the default speaker */
    piperSpeaker: string;
    /** Speaking speed: 1 - normal, smaller values are faster, bigger values are slower */
    piperLengthScale: number | string;
    /**
     * Where the API key of OpenRouter comes from: "system" - the system-wide AI settings of admin (provider OpenRouter),
     * "manager" - a credential of the central credential store, "manual" - openrouterApiKey
     */
    openrouterCredentialType: 'system' | 'manager' | 'manual' | '';
    /** Credential with the API key of OpenRouter, like "system.credentials.openrouter" (for "manager") */
    openrouterCredentialId: string;
    /** API key of OpenRouter (openrouter.ai), for "manual" */
    openrouterApiKey: string;
    /** TTS model of OpenRouter, like "elevenlabs/eleven-v3" */
    openrouterModel: string;
    /** Voice of the model, like "george". Empty - the default voice of the provider */
    openrouterVoice: string;
    /** Tone, pacing or emotion, like "calm and friendly". Only some models use it (e.g. Gemini, Fish Audio) */
    openrouterInstructions: string;
    /** Speed: 1 - normal, bigger values are faster. Only some models use it */
    openrouterSpeed: number | string;
    /** True if the configuration was already converted from version 1 to version 2 */
    convertedV1toV2: boolean;
    /** Model and vocoder for CoquiTTS, like "ljspeech univnet" */
    coquiVocoder: string;
    /** Fixed volume in percent. If empty, the value of the state "tts.volume" will be used */
    volume: number | string;
    /**
     * The outputs of the instance. A text is played on all of them (in parallel), the voice is the same for all.
     * The single output of the versions before is converted into the first entry (the old attributes stay as they are).
     */
    outputs: SayItOutput[];
    /** True if the single output of the older versions was already converted into "outputs" */
    outputsConverted: boolean;
}

/** Attributes of the configuration, which belong to one output and not to the voice */
export type OutputField =
    | 'type'
    | 'systemCommand'
    | 'systemPlayer'
    | 'sonosDevice'
    | 'heosDevice'
    | 'squeezeboxDevice'
    | 'wiimDevice'
    | 'assistantDevice'
    | 'bluetoothPlayerDevice'
    | 'alexaDevice'
    | 'alexaCommand'
    | 'boseInstance'
    | 'boseAppKey'
    | 'kodiInstance'
    | 'asteriskInstance'
    | 'asteriskTelnr'
    | 'asteriskCallerId'
    | 'asteriskRepeat'
    | 'fullyDevice'
    | 'mpdInstance'
    | 'googleHomeServer'
    | 'chromecastDevice'
    | 'mp24Server'
    | 'ftpPort'
    | 'ftpUser'
    | 'ftpPassword'
    | 'browserInstance'
    | 'browserVis'
    | 'browserAuraInstance'
    | 'announce'
    | 'annoTimeout'
    | 'annoDuration'
    | 'annoVolume'
    | 'volume';

/** One output of the instance, like a Fully Kiosk tablet or the browsers. Configured in the tab "Outputs" */
export type SayItOutput = Partial<Omit<Pick<SayItAdapterConfig, OutputField>, 'type'>> & {
    /** Type of the output device */
    type: SayItAdapterConfig['type'];
    /** Name for the user. The states "outputs.<name>.text" are named after it */
    name: string;
    /** False if the output is switched off: it plays nothing and has no states */
    enabled?: boolean;
    /** False if the output plays only its own texts (state "outputs.<name>.text"), not the texts for all outputs */
    playAll?: boolean;
    /** Not saved: the ID of the states of the output, like "kitchen" (from the name, unique in the instance) */
    id?: string;
};

export type TestOptions = {
    type: SayItAdapterConfig['type'];
    engine: EngineType;
    browserInstance?: string;
    browserVis?: '' | '1' | '2' | 'aura';
    browserAuraInstance?: `${string}.${number}`;
    sonosDevice?: string;
    webServer?: string;
    webInstance?: `${string}.${number}`;
    heosDevice?: string;
    squeezeboxDevice?: string;
    wiimDevice?: string;
    assistantDevice?: string;
    bluetoothPlayerDevice?: string;
    alexaDevice?: string;
    alexaCommand?: 'speak' | 'announcement';
    boseInstance?: string;
    boseAppKey?: string;
    kodiInstance?: string;
    asteriskInstance?: string;
    asteriskTelnr?: string;
    asteriskCallerId?: string;
    asteriskRepeat?: number | string;
    fullyDevice?: string;
    mpdInstance?: `${string}.${number}`;
    chromecastDevice?: string;
    googleHomeServer?: string;
    mp24Server?: string;
    ftpPort?: string;
    ftpUser?: string;
    ftpPassword?: string;
    systemCommand?: string;
    systemPlayer?: string;
    yandexCloudVoice?: string;
    yandexKey?: string;
    yandexEmotion?: string;
    yandexFolderID?: string;
    yandexVoice?: string;
    yandexDrunk?: boolean;
    yandexIll?: boolean;
    yandexRobot?: boolean;
    awsCredentialType?: 'manager' | 'manual' | '';
    awsCredentialId?: string;
    awsAccessKey?: string;
    awsSecretKey?: string;
    awsRegion?: string;
    freettsApiKey?: string;
    freettsVoice?: string;
    freettsRate?: number | string;
    freettsPitch?: number | string;
    piperServer?: string;
    piperVoice?: string;
    piperSpeaker?: string;
    piperLengthScale?: number | string;
    openrouterCredentialType?: 'system' | 'manager' | 'manual' | '';
    openrouterCredentialId?: string;
    openrouterApiKey?: string;
    openrouterModel?: string;
    openrouterVoice?: string;
    openrouterInstructions?: string;
    openrouterSpeed?: number | string;
    coquiVocoder?: string;
    cloudAppKey?: string;
    cloudInstance?: string;
    annoVolume?: number | string;
    announce?: string;
    annoTimeout?: number | string;
    volume?: number | string;
    /**
     * Set by the "say" command, if the options only select the output and do not change the voice.
     * In this case the cached files may be used, because it is not a test of the voice settings.
     */
    useCache?: boolean;
    /** Called when the task is done, with the reason if it was played nowhere, and the names of the outputs that played it */
    callback?: (error?: string, played?: string[]) => void;
};

/** Result of one upload of the file to play into the ioBroker file storage */
export type UploadResult = { fileInDB: string; fileOnDisk: string | null };

export type SayItProps = {
    text: string;
    fileName?: string;

    type: SayItAdapterConfig['type'];
    language: EngineType;
    volume?: number;
    testOptions?: TestOptions;
    /** The outputs that play the text. The rest of a long text, which is queued again, goes to the same outputs */
    targets?: SayItOutput[];
};

export type SayItDeviceProps = SayItProps & {
    duration: number;
    /** The output that plays the file */
    output: SayItOutput;
    /** Why the output did not play, set by Speech2Device */
    failure?: string;
    /**
     * Uploads of the same text, shared by all outputs that play it at the same time: the file is uploaded once,
     * so one output cannot rewrite the file while another device downloads it
     */
    uploads?: Map<string, Promise<UploadResult>>;
};
