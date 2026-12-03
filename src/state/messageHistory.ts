/**
 * Messages received while the app is running, newest first, kept in memory
 * only (cleared on app restart). Shown on the phone WebView so messages that
 * arrived while the glasses were not worn can be read later.
 *
 * A message is recorded when its text differs from the most recent entry, so
 * repeated fetches / events of the same message.txt are not duplicated.
 */

export type HistoryEntry = {
  receivedAt: Date;
  text: string;
};

const MAX_ENTRIES = 100;

let entries: HistoryEntry[] = [];
const listeners = new Set<() => void>();

/** Record a received message. Returns true when a new entry was added. */
export function recordMessage(raw: string, receivedAt: Date = new Date()): boolean {
  const text = raw.replace(/\s+$/g, "");
  if (text.length === 0) return false;
  if (entries[0]?.text === text) return false;
  entries.unshift({ receivedAt, text });
  if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
  for (const listener of listeners) listener();
  return true;
}

export function getHistory(): readonly HistoryEntry[] {
  return entries;
}

export function onHistoryChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** @internal test only */
export function __resetHistoryForTest(): void {
  entries = [];
  listeners.clear();
}
