// Online / multiplayer store
import { createStore } from './store';

export interface CustomServer {
  id: string;
  name: string;
  host: string;
  port: number;
  password?: string | null;
  gamemode?: string | null;
  map?: string | null;
  backend: string;
  character?: string | null;
}

export interface ServerStore {
  servers: CustomServer[];
  active_server_id: string | null;
}

const initialState = {
  connected: false,
  server: null as string | null,
  username: null as string | null,
  character: null as string | null,
  players: 0,
  ping: 0,
  addedServers: [] as CustomServer[],
  activeServerId: null as string | null,
  voiceSettings: {
    enabled: true,
    input_device: null as string | null,
    output_device: null as string | null,
    input_volume: 1.0,
    output_volume: 1.0,
    push_to_talk: true,
    push_to_talk_key: 'V',
    voice_activation_threshold: 0.1,
  },
  setConnected(this: any, connected: boolean, server?: string) {
    this.connected = connected;
    if (server) this.server = server;
    if (!connected) this.server = null;
  },
  setUsername(this: any, username: string) {
    this.username = username;
  },
  setCharacter(this: any, character: string) {
    this.character = character;
  },
  setPlayers(this: any, count: number) {
    this.players = count;
  },
  setPing(this: any, ping: number) {
    this.ping = ping;
  },
  setServerStore(this: any, store: ServerStore | null) {
    this.addedServers = store?.servers ?? [];
    this.activeServerId = store?.active_server_id ?? null;
  },
  setActiveServerId(this: any, id: string | null) {
    this.activeServerId = id;
  },
  updateVoiceSettings(this: any, settings: Partial<any>) {
    this.voiceSettings = { ...this.voiceSettings, ...settings };
  },
};

export const useVimpStore = createStore('vimp', initialState, {
  setConnected(this: any, connected: boolean, server?: string) {
    this.connected = connected;
    if (server) this.server = server;
    if (!connected) this.server = null;
  },
  setUsername(this: any, username: string) {
    this.username = username;
  },
  setCharacter(this: any, character: string) {
    this.character = character;
  },
  setPlayers(this: any, count: number) {
    this.players = count;
  },
  setPing(this: any, ping: number) {
    this.ping = ping;
  },
  setServerStore(this: any, store: ServerStore | null) {
    this.addedServers = store?.servers ?? [];
    this.activeServerId = store?.active_server_id ?? null;
  },
  setActiveServerId(this: any, id: string | null) {
    this.activeServerId = id;
  },
  updateVoiceSettings(this: any, settings: Partial<any>) {
    this.voiceSettings = { ...this.voiceSettings, ...settings };
  },
});
