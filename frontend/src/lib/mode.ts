export type Mode = "light" | "dark";

/** Where the choice is kept. The script at the top of index.html reads the same key, before the app starts. */
export const MODE_KEY = "accountable-mode";

/** The saved mode. Light is the default, including when storage is blocked or holds something unexpected. */
export function readMode(storage: Storage = localStorage): Mode {
  try {
    return storage.getItem(MODE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Keeps the choice for next time. False when the browser blocks storage, so the caller can say so. */
export function saveMode(mode: Mode, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(MODE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

export function applyMode(mode: Mode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
}
