// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { applyMode, chooseMode, currentMode, followDevice, looksDark, MODE_KEY, onDeviceChange, readMode, saveMode } from "./mode";

const html = document.documentElement;

/** Storage that refuses every read and write, as a browser can when storage is blocked. */
const blocked = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
} as unknown as Storage;

/** A device set to light or dark, which can be switched while the page is open, as jsdom has no matchMedia. */
const device = { dark: false, listeners: new Set<() => void>() };
function switchDevice(dark: boolean) {
  device.dark = dark;
  for (const listener of device.listeners) listener();
}
vi.stubGlobal("matchMedia", (query: string) => ({
  get matches() {
    return query === "(prefers-color-scheme: dark)" && device.dark;
  },
  addEventListener: (_type: string, listener: () => void) => device.listeners.add(listener),
  removeEventListener: (_type: string, listener: () => void) => device.listeners.delete(listener),
}));

beforeEach(() => {
  localStorage.clear();
  html.className = "";
  device.dark = false;
  device.listeners.clear();
});

describe("reading the choice", () => {
  test("is light with nothing stored", () => {
    expect(readMode()).toBe("light");
  });

  test("gives back what was saved, including dark saved before System existed", () => {
    for (const mode of ["dark", "system", "light"] as const) {
      saveMode(mode);
      expect(readMode()).toBe(mode);
    }
  });

  test("is light for a value it doesn't know", () => {
    localStorage.setItem(MODE_KEY, "midnight");
    expect(readMode()).toBe("light");
  });

  test("is light when storage can't be read, without an error", () => {
    expect(readMode(blocked)).toBe("light");
  });
});

test("saving says whether the choice was kept", () => {
  expect(saveMode("dark")).toBe(true);
  expect(saveMode("system", blocked)).toBe(false);
});

test("light and dark ignore the device, and System follows it", () => {
  device.dark = true;
  expect([looksDark("light"), looksDark("dark"), looksDark("system")]).toEqual([false, true, true]);
  device.dark = false;
  expect([looksDark("light"), looksDark("dark"), looksDark("system")]).toEqual([false, true, false]);
});

test("applying the choice sets or clears the dark class on the page", () => {
  applyMode("dark");
  expect(html.classList.contains("dark")).toBe(true);
  applyMode("light");
  expect(html.classList.contains("dark")).toBe(false);
  device.dark = true;
  applyMode("system");
  expect(html.classList.contains("dark")).toBe(true);
});

test("hears the device switch until told to stop", () => {
  const heard = vi.fn();
  const stop = onDeviceChange(heard);
  switchDevice(true);
  expect(heard).toHaveBeenCalledOnce();
  stop();
  switchDevice(false);
  expect(heard).toHaveBeenCalledOnce();
});

describe("the script in index.html, which runs before the app", () => {
  const page = readFileSync(join(import.meta.dirname, "..", "..", "index.html"), "utf8");
  const script = page.match(/<script>([\s\S]*?)<\/script>/)![1];
  const run = () => new Function(script)();

  test("comes before the app's own script", () => {
    expect(page.indexOf(script)).toBeLessThan(page.indexOf('src="/src/main.tsx"'));
  });

  test("makes the page dark when dark was saved by the app", () => {
    saveMode("dark");
    run();
    expect(html.classList.contains("dark")).toBe(true);
  });

  test("with System, follows the device", () => {
    saveMode("system");
    run();
    expect(html.classList.contains("dark")).toBe(false);
    device.dark = true;
    run();
    expect(html.classList.contains("dark")).toBe(true);
  });

  test("leaves the page light when light was saved, or nothing was, even on a dark device", () => {
    device.dark = true;
    run();
    expect(html.classList.contains("dark")).toBe(false);
    saveMode("light");
    run();
    expect(html.classList.contains("dark")).toBe(false);
  });

  test("leaves the page light when storage can't be read", () => {
    const real = Object.getOwnPropertyDescriptor(window, "localStorage")!;
    Object.defineProperty(window, "localStorage", { configurable: true, get: () => blocked });
    try {
      expect(run).not.toThrow();
      expect(html.classList.contains("dark")).toBe(false);
    } finally {
      Object.defineProperty(window, "localStorage", real);
    }
  });
});

test("choosing switches at once and keeps the choice, and System then follows the device", () => {
  const stop = followDevice();
  expect(chooseMode("system")).toBe(true);
  expect(currentMode()).toBe("system");
  expect(readMode()).toBe("system");
  switchDevice(true);
  expect(html.classList.contains("dark")).toBe(true);
  chooseMode("light");
  switchDevice(false);
  switchDevice(true);
  expect(html.classList.contains("dark")).toBe(false);
  stop();
});

test("choosing with storage blocked still switches, and says it can't be kept", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(chooseMode("dark")).toBe(false);
  expect(currentMode()).toBe("dark");
  expect(html.classList.contains("dark")).toBe(true);
  vi.restoreAllMocks();
});
