export type Mode = "light" | "dark";

export const MODE_KEY = "accountable-mode";

export function readMode(storage: Storage = localStorage): Mode {
  try {
    const saved = storage.getItem(MODE_KEY);
    if (saved === "system") return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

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

let chosen: Mode | undefined;

export function currentMode(): Mode {
  return (chosen ??= readMode());
}

export function chooseMode(mode: Mode): boolean {
  chosen = mode;
  applyMode(mode);
  return saveMode(mode);
}
