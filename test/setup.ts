import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node 26 exposes native Web Storage even without a backing file. Tests need
// the browser storage owned by this JSDOM instance, including prototype spies.
const testDom = (globalThis as typeof globalThis & { jsdom?: { window: Window } }).jsdom;
if (testDom) {
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: testDom.window[key],
    });
  }
}

afterEach(() => {
  cleanup();
});
