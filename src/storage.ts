import type { Attempt, Paper, Result } from "./types";

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

export const loadPapers = () => read<Paper[]>("mt.papers", []);
export const savePapers = (p: Paper[]) => write("mt.papers", p);
export const loadResults = () => read<Result[]>("mt.results", []);
export const saveResults = (r: Result[]) => write("mt.results", r);
export const loadAttempt = () => read<Attempt | null>("mt.attempt", null);
export const saveAttempt = (a: Attempt | null) => {
  if (a) write("mt.attempt", a);
  else {
    try { localStorage.removeItem("mt.attempt"); } catch { /* ignore */ }
  }
};
