/** Light or dark, switched in the sidebar. */
export type Mode = "light" | "dark";

/** Where the choice is kept. The script at the top of index.html reads the same key, before the app starts. */
export const MODE_KEY = "accountable-mode";

/**
 * The saved choice. Light is the default, including when storage is blocked or holds something unexpected.
 * "system", saved when the user menu offered it, opens as the device is set at that moment.
 */
export function readMode(storage: Storage = localStorage): Mode {
  try {
    const saved = storage.getItem(MODE_KEY);
    if (saved === "system") return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    return saved === "dark" ? "dark" : "light";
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

// This tab's choice. Other tabs keep theirs until they're refreshed.
let chosen: Mode | undefined;

export function currentMode(): Mode {
  return (chosen ??= readMode());
}

/** Switches at once and keeps the choice. False when the browser blocks storage, so it lasts only until a reload. */
export function chooseMode(mode: Mode): boolean {
  chosen = mode;
  applyMode(mode);
  return saveMode(mode);
}
