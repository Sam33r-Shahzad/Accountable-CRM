export const FAKE_USERS: { id: string; email: string; password: string; name: string }[];
export function startFakeAuth(port?: number): Promise<{ url: string; stop: () => Promise<void> }>;
