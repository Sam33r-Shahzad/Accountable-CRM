/** The theme chosen in the user menu. System follows the device's own light or dark setting. */
export type Mode = "light" | "dark" | "system";

/** Where the choice is kept. The script at the top of index.html reads the same key, before the app starts. */
export const MODE_KEY = "accountable-mode";

const DEVICE_DARK = "(prefers-color-scheme: dark)";

/** The saved choice. Light is the default, including when storage is blocked or holds something unexpected. */
export function readMode(storage: Storage = localStorage): Mode {
  try {
    const saved = storage.getItem(MODE_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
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

export function looksDark(mode: Mode): boolean {
  return mode === "dark" || (mode === "system" && matchMedia(DEVICE_DARK).matches);
}

export function applyMode(mode: Mode) {
  document.documentElement.classList.toggle("dark", looksDark(mode));
}

/** Calls back when the device switches between light and dark. Returns how to stop. */
export function onDeviceChange(callback: () => void): () => void {
  const device = matchMedia(DEVICE_DARK);
  device.addEventListener("change", callback);
  return () => device.removeEventListener("change", callback);
}

// This tab's choice. Other tabs keep theirs until they're refreshed.
let chosen: Mode | undefined;

export function currentMode(): Mode {
  return (chosen ??= readMode());
}

/** Switches to a choice at once and keeps it. False when the browser blocks storage, so it lasts only until a reload. */
export function chooseMode(mode: Mode): boolean {
  chosen = mode;
  applyMode(mode);
  return saveMode(mode);
}

/** Keeps the page in step with the device while System is chosen, with no reload. Returns how to stop. */
export function followDevice(): () => void {
  return onDeviceChange(() => applyMode(currentMode()));
}
