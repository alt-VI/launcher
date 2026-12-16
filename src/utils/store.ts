// Simple reactive store implementation
export interface Store<T> {
    state: T;
    subscribe(listener: () => void): () => void;
}

type Listener = () => void;

export function createStore<T>(
    name: string,
    initialState: T,
    actions: Record<string, (this: T, ...args: any[]) => any> = {}
): Store<T> & T {
    const listeners = new Set<Listener>();
    let state = { ...initialState };
    
    const store: any = {
        get state() {
            return state;
        },
        set state(value: T) {
            state = value;
            notify();
        },
        subscribe(listener: Listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
    
    // Add actions
    Object.entries(actions).forEach(([key, fn]) => {
        store[key] = function(...args: any[]) {
            const result = fn.apply(state, args);
            notify();
            return result;
        };
    });
    
    function notify() {
        listeners.forEach(listener => listener());
    }
    
    return store as Store<T> & T;
}

// Persisted store helper
export async function loadPersistedStore<T>(key: string, defaultValue: T): Promise<T> {
    try {
        const stored = localStorage.getItem(key);
        if (stored) {
            return { ...defaultValue, ...JSON.parse(stored) };
        }
    } catch (e) {
        console.error(`Failed to load persisted store ${key}:`, e);
    }
    return defaultValue;
}

export function savePersistedStore<T>(key: string, value: T): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error(`Failed to save persisted store ${key}:`, e);
    }
}