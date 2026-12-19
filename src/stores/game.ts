// Game Store
import { createStore } from './store';

export interface GameStatus {
  installed: boolean;
  running: boolean;
  pid: number | null;
  path: string | null;
  version: string | null;
  vodka_path: string | null;
  vodka_version: string | null;
  vodka_installed: boolean;
  vimp_installed: boolean;
  vimp_path: string | null;
  sixm_installed: boolean;
  sixm_path: string | null;
  runtimes_ready: boolean;
  shaders_ready: boolean;
  shader_cache_entries: number;
  shader_cache_path: string | null;
}

interface GameState {
  status: GameStatus;
  updateStatus(status: Partial<GameStatus>): void;
  setRunning(running: boolean): void;
  setPath(path: string): void;
  setVodkaPath(path: string): void;
}

const initialState: GameState = {
  status: {
    installed: false,
    running: false,
    pid: null,
    path: null,
    version: null,
    vodka_path: null,
    vodka_version: null,
    vodka_installed: false,
    vimp_installed: false,
    vimp_path: null,
    sixm_installed: false,
    sixm_path: null,
    runtimes_ready: false,
    shaders_ready: false,
    shader_cache_entries: 0,
    shader_cache_path: null,
  },
  updateStatus(this: GameState, status: Partial<GameStatus>) {
    this.status = { ...this.status, ...status };
  },
  setRunning(this: GameState, running: boolean) {
    this.status.running = running;
  },
  setPath(this: GameState, path: string) {
    this.status.path = path;
    this.status.installed = true;
  },
  setVodkaPath(this: GameState, path: string) {
    this.status.vodka_path = path;
    this.status.vodka_installed = true;
  },
};

export const useGameStore = createStore<GameState>('game', initialState, {
  updateStatus(this: GameState, status: Partial<GameStatus>) {
    this.status = { ...this.status, ...status };
  },
  setRunning(this: GameState, running: boolean) {
    this.status.running = running;
  },
  setPath(this: GameState, path: string) {
    this.status.path = path;
    this.status.installed = true;
  },
  setVodkaPath(this: GameState, path: string) {
    this.status.vodka_path = path;
    this.status.vodka_installed = true;
  },
});
