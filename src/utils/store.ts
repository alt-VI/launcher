// Simple reactive store implementation
export interface Store<T> {
  state: T;
  subscribe(listener: () => void): () => void;
}

export function createStore<T>(
  _name: string,
  initialState: T,
  actions: Record<string, (this: T, ...args: any[]) => any> = {}
): Store<T> & T {
  const listeners = new Set<() => void>();
  let state = { ...initialState };
  
  const store: any = {
    get state() {
      return state;
    },
    set state(value: T) {
      state = value;
      notify();
    },
    subscribe(listener: () => void) {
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