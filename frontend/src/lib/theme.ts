export type Theme = "light" | "dark" | "system";
export type Mode = "light" | "dark";

export const THEMES: Theme[] = ["light", "dark", "system"];

export const THEME_KEY = "accountable-mode";

function darkDevice() {
  return window.matchMedia("(prefers-color-scheme: dark)");
}

export function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

export function modeFor(theme: Theme): Mode {
  if (theme !== "system") return theme;
  return darkDevice().matches ? "dark" : "light";
}

function showMode(mode: Mode) {
  const root = document.documentElement;
  root.dataset.mode = mode;
  root.style.colorScheme = mode;
}

let stopFollowingDevice: (() => void) | undefined;

export function applyTheme(theme: Theme) {
  stopFollowingDevice?.();
  stopFollowingDevice = undefined;
  showMode(modeFor(theme));
  if (theme !== "system") return;

  const device = darkDevice();
  const follow = () => showMode(device.matches ? "dark" : "light");
  device.addEventListener("change", follow);
  stopFollowingDevice = () => device.removeEventListener("change", follow);
}

export function setTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be off, as in private browsing: the theme still applies, just not remembered.
  }
}
