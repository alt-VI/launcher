/// <reference types="vite/client" />
/// <reference types="@tauri-apps/api" />

interface Window {
  __TAURI__: any;
  __TAURI_INTERNALS__: any;
}

// Tauri API declarations
declare namespace Tauri {
  namespace event {
    function listen(event: string, handler: (event: any) => void): Promise<() => void>;
  }
  namespace invoke {
    function invoke<T>(cmd: string, args?: any): Promise<T>;
  }
}