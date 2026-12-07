// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { applyMode, chooseMode, currentMode, MODE_KEY, readMode, saveMode } from "./mode";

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

/** A device set to light or dark, as jsdom has no matchMedia. */
const device = { dark: false };
vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(prefers-color-scheme: dark)" && device.dark }));

beforeEach(() => {
  localStorage.clear();
  html.className = "";
  device.dark = false;
});

describe("reading the choice", () => {
  test("is light with nothing stored, even on a dark device", () => {
    device.dark = true;
    expect(readMode()).toBe("light");
  });

  test("gives back what was saved", () => {
    for (const mode of ["dark", "light"] as const) {
      saveMode(mode);
      expect(readMode()).toBe(mode);
    }
  });

  test("turns System, saved when the menu offered it, into the device's setting", () => {
    localStorage.setItem(MODE_KEY, "system");
    expect(readMode()).toBe("light");
    device.dark = true;
    expect(readMode()).toBe("dark");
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
  expect(saveMode("light", blocked)).toBe(false);
});

test("applying the choice sets or clears the dark class on the page, whatever the device", () => {
  device.dark = true;
  applyMode("dark");
  expect(html.classList.contains("dark")).toBe(true);
  applyMode("light");
  expect(html.classList.contains("dark")).toBe(false);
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

  test("with System saved, opens as the device is set, as readMode does", () => {
    localStorage.setItem(MODE_KEY, "system");
    run();
    expect(html.classList.contains("dark")).toBe(false);
    device.dark = true;
    run();
    expect(html.classList.contains("dark")).toBe(true);
    expect(readMode()).toBe("dark");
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

test("choosing switches at once and keeps the choice", () => {
  expect(chooseMode("dark")).toBe(true);
  expect(currentMode()).toBe("dark");
  expect(readMode()).toBe("dark");
  expect(html.classList.contains("dark")).toBe(true);
  chooseMode("light");
  expect(html.classList.contains("dark")).toBe(false);
  expect(readMode()).toBe("light");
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
