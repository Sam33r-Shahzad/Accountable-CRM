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

export function saveMode(mode: Mode, storage: Storage = localStorage) {
  try {
    storage.setItem(MODE_KEY, mode);
  } catch {
    // Storage is blocked: the mode still applies until the page is closed, it just can't be remembered.
  }
}

export function applyMode(mode: Mode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
}
