import { z } from "zod";


const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i;

export const EMAIL_MESSAGE = "Enter a valid email address";
export const WEBSITE_MESSAGE = "Enter a website address, such as https://example.com";

const MAX_ID = 2 ** 31 - 1;

export function recordId(text: string | undefined): number | null {
  const id = Number(text);
  return text && /^[1-9]\d*$/.test(text) && id <= MAX_ID ? id : null;
}

export function isEmail(value: string): boolean {
  return EMAIL.test(value);
}

export function isWebsite(value: string): boolean {
  if (/\s/.test(value)) return false;
  const address = HAS_SCHEME.test(value) ? value : `https://${value}`;
  if (!/^https?:\/\/[^/]/i.test(address)) return false;
  try {
    return new URL(address).hostname !== "";
  } catch {
    return false;
  }
}

export function link(blankAllowed: boolean, message: string) {
  return z
    .number()
    .nullable()
    .refine((id) => id !== null || blankAllowed, message);
}
