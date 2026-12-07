// A stand-in for Supabase Auth, so the tests and ui-check can sign in without anyone's real password or reaching Supabase.
// It answers only what Accountable uses, in Supabase's own shapes: signing in with a password, refreshing,
// the signed-in user, signing out, and the public key the backend checks tokens with. Uses only Node.js.
import { createServer } from "node:http";
import { createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";

/** Made-up people. Their passwords are for the fake only. Lee has no name, to show the email instead. */
export const FAKE_USERS = [
  { id: "7f3c9a52-0b1e-4d8a-9c61-2f5e8b7a4d10", email: "pat@example.test", password: "pat-fake-password", name: "Pat Tester" },
  { id: "c2b84e17-6a3d-4f95-8e02-91d7c5a6b3f4", email: "lee@example.test", password: "lee-fake-password", name: "" },
];

const LIFETIME = 3600; // seconds, as Supabase's tokens last
const base64url = (value) => Buffer.from(value).toString("base64url");

/** Starts the fake on this computer. Returns its address, as SUPABASE_URL, and how to stop it. */
export async function startFakeAuth(port = 0) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const kid = randomUUID();
  const refreshTokens = new Map(); // refresh token -> user
  let url;

  function accessToken(user) {
    const now = Math.floor(Date.now() / 1000);
    const header = base64url(JSON.stringify({ alg: "ES256", typ: "JWT", kid }));
    const claims = {
      sub: user.id,
      email: user.email,
      aud: "authenticated",
      role: "authenticated",
      iss: `${url}/auth/v1`,
      iat: now,
      exp: now + LIFETIME,
      user_metadata: user.name ? { full_name: user.name } : {},
      app_metadata: { provider: "email" },
    };
    const body = `${header}.${base64url(JSON.stringify(claims))}`;
    return `${body}.${sign("sha256", Buffer.from(body), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  }

  function userFromToken(token = "") {
    const [header, claims, signature] = token.split(".");
    if (!signature) return undefined;
    const good = verify(
      "sha256",
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    );
    const { sub, exp } = JSON.parse(Buffer.from(claims, "base64url").toString());
    return good && exp > Date.now() / 1000 ? FAKE_USERS.find((user) => user.id === sub) : undefined;
  }

  const userShape = (user) => ({
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    user_metadata: user.name ? { full_name: user.name } : {},
    app_metadata: { provider: "email", providers: ["email"] },
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  });

  function session(user) {
    const refreshToken = randomUUID();
    refreshTokens.set(refreshToken, user);
    return {
      access_token: accessToken(user),
      token_type: "bearer",
      expires_in: LIFETIME,
      expires_at: Math.floor(Date.now() / 1000) + LIFETIME,
      refresh_token: refreshToken,
      user: userShape(user),
    };
  }

  const refuse = (code, msg) => [400, { code, error_code: code, msg }];

  // Each address the app uses, by method and path. The token address answers by its grant type.
  const routes = {
    "GET /auth/v1/.well-known/jwks.json": () => [
      200,
      { keys: [{ ...createPublicKey(privateKey).export({ format: "jwk" }), kid, alg: "ES256", use: "sig", key_ops: ["verify"] }] },
    ],
    "POST /auth/v1/token": ({ query, body }) => grants[query.get("grant_type")]?.(body) ?? notFound,
    "GET /auth/v1/user": ({ bearer }) => {
      const user = userFromToken(bearer);
      return user ? [200, userShape(user)] : [401, { code: "bad_jwt", error_code: "bad_jwt", msg: "invalid JWT" }];
    },
    "POST /auth/v1/logout": () => [204],
  };
  const grants = {
    password: (body) => {
      const user = FAKE_USERS.find((user) => user.email === body.email?.trim().toLowerCase() && user.password === body.password);
      return user ? [200, session(user)] : refuse("invalid_credentials", "Invalid login credentials");
    },
    refresh_token: (body) => {
      const user = refreshTokens.get(body.refresh_token);
      if (!user) return refuse("refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      refreshTokens.delete(body.refresh_token);
      return [200, session(user)];
    },
  };
  const notFound = [404, { code: "not_found", error_code: "not_found", msg: "Not found" }];

  const server = createServer(async (request, response) => {
    // The app's page is on another port, so the browser asks first.
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", request.headers["access-control-request-headers"] ?? "*");
    response.setHeader("X-Supabase-Api-Version", "2024-01-01");
    if (request.method === "OPTIONS") return response.writeHead(204).end();

    let text = "";
    for await (const chunk of request) text += chunk;
    const { pathname, searchParams } = new URL(request.url, "http://localhost");
    const bearer = request.headers.authorization?.replace(/^Bearer /, "");
    const route = routes[`${request.method} ${pathname}`];
    const [status, body] = route ? route({ query: searchParams, body: text ? JSON.parse(text) : {}, bearer }) : notFound;
    response.writeHead(status, body && { "Content-Type": "application/json" }).end(body && JSON.stringify(body));
  });

  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  url = `http://localhost:${server.address().port}`;
  return { url, stop: () => new Promise((resolve) => server.close(resolve)) };
}
