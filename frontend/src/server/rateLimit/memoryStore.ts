import type { Store } from "./types";

const SWEEP_ABOVE = 10_000;

/** Contagem desta cópia apenas: só para quando o Redis não responde. */
export function createMemoryStore(now: () => number = Date.now): Store {
  const windows = new Map<string, { count: number; endsAt: number }>();

  function sweep(time: number): void {
    for (const [key, window] of windows) {
      if (window.endsAt <= time) windows.delete(key);
    }
  }

  return {
    async hit(key, windowMs) {
      const time = now();
      if (windows.size > SWEEP_ABOVE) sweep(time);
      let window = windows.get(key);
      if (!window || window.endsAt <= time) {
        window = { count: 0, endsAt: time + windowMs };
        windows.set(key, window);
      }
      window.count += 1;
      return { count: window.count, resetMs: window.endsAt - time };
    },
  };
}
