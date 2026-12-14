import { useEffect, useReducer } from "react";
import { observePractice, practiceSynced } from "./practice-memory";

// Only mount this on practice surfaces. Rendering a page never waits on a sync.
export function usePracticeMemory(id?: number) {
  const [version, refresh] = useReducer(n => n + 1, 0);
  useEffect(() => id == null ? undefined : observePractice(id, refresh), [id]);
  return { version, synced: practiceSynced(id) };
}
