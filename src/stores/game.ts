// Game Store
import { createStore } from './store';

interface GameStatus {
  installed: boolean;
  running: boolean;
  pid: number | null;
  path: string | null;
  version: string | null;
  vodka_path: string | null;
  vodka_version: string | null;
  vodka_installed: boolean;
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