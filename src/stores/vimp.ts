// VI:MP Store
import { createStore } from './store';

const initialState = {
  connected: false,
  server: null as string | null,
  username: null as string | null,
  players: 0,
  ping: 0,
  server_list: [] as any[],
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
  setPlayers(this: any, count: number) {
    this.players = count;
  },
  setPing(this: any, ping: number) {
    this.ping = ping;
  },
  setServers(this: any, servers: any[]) {
    this.server_list = servers;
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
  setPlayers(this: any, count: number) {
    this.players = count;
  },
  setPing(this: any, ping: number) {
    this.ping = ping;
  },
  setServers(this: any, servers: any[]) {
    this.server_list = servers;
  },
  updateVoiceSettings(this: any, settings: Partial<any>) {
    this.voiceSettings = { ...this.voiceSettings, ...settings };
  },
});