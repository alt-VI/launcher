// Game Store
import { createStore } from '../utils/store';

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
};

export const useGameStore = createStore<GameState>('game', initialState, {
    updateStatus(status: Partial<GameStatus>) {
        this.status = { ...this.status, ...status };
    },
    setRunning(running: boolean) {
        this.status.running = running;
    },
    setPath(path: string) {
        this.status.path = path;
        this.status.installed = true;
    },
    setVodkaPath(path: string) {
        this.status.vodka_path = path;
        this.status.vodka_installed = true;
    },
});