// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { applyMode, MODE_KEY, readMode, saveMode } from "./mode";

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

beforeEach(() => {
  localStorage.clear();
  html.className = "";
});

describe("reading the mode", () => {
  test("is light with nothing stored", () => {
    expect(readMode()).toBe("light");
  });

  test("gives back what was saved", () => {
    saveMode("dark");
    expect(readMode()).toBe("dark");
    saveMode("light");
    expect(readMode()).toBe("light");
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
  expect(saveMode("dark", blocked)).toBe(false);
});

test("applying the mode sets or clears the dark class on the page", () => {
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

  test("leaves the page light when light was saved, or nothing was", () => {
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
