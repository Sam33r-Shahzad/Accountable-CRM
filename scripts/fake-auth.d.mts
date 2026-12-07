// Types for fake-auth.mjs, for the end-to-end tests.
export const FAKE_USERS: { id: string; email: string; password: string; name: string }[];
export function startFakeAuth(port?: number): Promise<{ url: string; stop: () => Promise<void> }>;
