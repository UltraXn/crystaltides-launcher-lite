interface MockTx {
  addEventListener(evt: string, fn: (ev: unknown) => void): void;
}

function createMockIdbRequest(
  result: unknown,
  onComplete: () => void,
) {
  const reqListeners: Record<string, ((ev: unknown) => void)[]> = {};
  const req = {
    result,
    error: null,
    addEventListener(evt: string, fn: (ev: unknown) => void) {
      reqListeners[evt] = reqListeners[evt] ?? [];
      reqListeners[evt].push(fn);
    },
  };
  queueMicrotask(() => {
    reqListeners['success']?.forEach((fn) => fn({ target: req }));
    onComplete();
  });
  return req;
}

function createMockObjectStore(
  storeMap: Map<string, unknown>,
  tx: MockTx,
  txListeners: Record<string, ((ev: unknown) => void)[]>,
) {
  const completeTx = () => {
    txListeners['complete']?.forEach((fn) => fn({ target: tx }));
  };

  return {
    get(key: string) {
      return createMockIdbRequest(storeMap.get(key) ?? null, completeTx);
    },
    put(val: unknown, key: string) {
      storeMap.set(key, val);
      return createMockIdbRequest(key, completeTx);
    },
  };
}

export function createMockIndexedDB() {
  const stores = new Map<string, Map<string, unknown>>();

  return {
    open(_dbName: string, _version: number) {
      const listeners: Record<string, ((ev: unknown) => void)[]> = {};
      const addEventListener = (event: string, cb: (ev: unknown) => void) => {
        listeners[event] = listeners[event] ?? [];
        listeners[event].push(cb);
      };

      const mockDb = {
        addEventListener: (_evt: string, _cb: unknown) => {},
        removeEventListener: (_evt: string, _cb: unknown) => {},
        close: () => {},
        objectStoreNames: {
          contains(name: string) {
            return stores.has(name);
          },
        },
        createObjectStore(name: string) {
          if (!stores.has(name)) {
            stores.set(name, new Map());
          }
          return {};
        },
        transaction(storeNames: string | string[], _mode: string) {
          const storeName = Array.isArray(storeNames) ? storeNames[0] : storeNames;
          if (!stores.has(storeName)) {
            stores.set(storeName, new Map());
          }
          const storeMap = stores.get(storeName)!;
          const txListeners: Record<string, ((ev: unknown) => void)[]> = {};

          const tx: MockTx = {
            addEventListener(evt: string, fn: (ev: unknown) => void) {
              txListeners[evt] = txListeners[evt] ?? [];
              txListeners[evt].push(fn);
            },
          };

          return {
            ...tx,
            error: null,
            objectStore(_name: string) {
              return createMockObjectStore(storeMap, tx, txListeners);
            },
          };
        },
      };

      const request = {
        result: mockDb,
        error: null,
        addEventListener,
      };

      queueMicrotask(() => {
        listeners['upgradeneeded']?.forEach((fn) => fn({ target: request }));
        listeners['success']?.forEach((fn) => fn({ target: request }));
      });

      return request;
    },
  };
}

if (typeof globalThis.indexedDB === 'undefined') {
  globalThis.indexedDB = createMockIndexedDB() as unknown as IDBFactory;
}

import { mockWindows, mockIPC } from '@tauri-apps/api/mocks';
import { vi } from 'vitest';

// Global Tauri v2 Mocks for Headless Vitest Environment
if (typeof window !== 'undefined') {
  (window as unknown as { __TAURI_EVENT_PLUGIN_INTERNALS__: unknown }).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener: vi.fn(),
  };

  try {
    mockWindows('main');
    mockIPC((cmd) => {
      if (cmd === 'plugin:window|is_maximized') return false;
      if (cmd === 'plugin:window|is_minimized') return false;
      if (cmd === 'plugin:window|is_fullscreen') return false;
      if (cmd === 'plugin:window|scale_factor') return 1;
      return undefined;
    });
  } catch {
    // Already initialized or non-tauri context
  }
}
