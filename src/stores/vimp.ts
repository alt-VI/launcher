// VI:MP Store
import { createStore } from '../utils/store';

interface VimpPlayer {
    id: number;
    name: string;
    score: number;
    ping: number;
}

interface VimpServer {
    id: string;
    name: string;
    host: string;
    port: number;
    players: number;
    max_players: number;
    gamemode: string;
    map: string;
    ping: number;
    version: string;
    passworded: boolean;
    language: string;
}

interface VoiceSettings {
    enabled: boolean;
    input_device: string | null;
    output_device: string | null;
    input_volume: number;
    output_volume: number;
    push_to_talk: boolean;
    push_to_talk_key: string | null;
    voice_activation_threshold: number;
}

interface VimpState {
    connected: boolean;
    server: string | null;
    username: string | null;
    players: number;
    ping: number;
    server_list: VimpServer[];
    voiceSettings: VoiceSettings;
}

const initialState: VimpState = {
    connected: false,
    server: null,
    username: null,
    players: 0,
    ping: 0,
    server_list: [],
    voiceSettings: {
        enabled: true,
        input_device: null,
        output_device: null,
        input_volume: 1.0,
        output_volume: 1.0,
        push_to_talk: true,
        push_to_talk_key: 'V',
        voice_activation_threshold: 0.1,
    },
};

export const useVimpStore = createStore<VimpState>('vimp', initialState, {
    setConnected(connected: boolean, server?: string) {
        this.connected = connected;
        if (server) this.server = server;
        if (!connected) this.server = null;
    },
    setUsername(username: string) {
        this.username = username;
    },
    setPlayers(count: number) {
        this.players = count;
    },
    setPing(ping: number) {
        this.ping = ping;
    },
    setServers(servers: VimpServer[]) {
        this.server_list = servers;
    },
    updateVoiceSettings(settings: Partial<VoiceSettings>) {
        this.voiceSettings = { ...this.voiceSettings, ...settings };
    },
});