export const SESSION_COOKIE_NAME = "entnotes_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 días

export interface SessionPayload {
  username: string;
  exp: number;
}

function getConfiguredUsers(): Map<string, string> {
  const users = new Map<string, string>();

  // Formato opcional multiusuario: "drpaco:clave1,draana:clave2"
  const rawList = process.env.ENTNOTES_AUTH_USERS?.trim();
  if (rawList) {
    for (const pair of rawList.split(",")) {
      const idx = pair.indexOf(":");
      if (idx > 0) {
        const u = pair.slice(0, idx).trim().toLowerCase();
        const p = pair.slice(idx + 1).trim();
        if (u && p) users.set(u, p);
      }
    }
  }

  const singleUser = (process.env.ENTNOTES_USERNAME?.trim() || "medico").toLowerCase();
  const singlePass = process.env.ENTNOTES_PASSWORD?.trim();
  if (singlePass) {
    users.set(singleUser, singlePass);
  }

  return users;
}

export function isAuthEnabled(): boolean {
  return getConfiguredUsers().size > 0;
}

export function validateCredentials(
  username: string,
  password: string
): string | null {
  const users = getConfiguredUsers();
  const normalized = username.trim().toLowerCase();
  const expected = users.get(normalized);
  if (!expected) return null;
  if (password !== expected) return null;
  return normalized;
}

function getSigningSecret(): string {
  return (
    process.env.ENTNOTES_SESSION_SECRET?.trim() ||
    process.env.ENTNOTES_PASSWORD?.trim() ||
    process.env.ENTNOTES_AUTH_USERS?.trim() ||
    "entnotes-local-dev-secret-change-in-production"
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToString(b64url: string): string {
  const padLen = (4 - (b64url.length % 4)) % 4;
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function hmacSign(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function createSessionToken(username: string): Promise<string> {
  const payload: SessionPayload = {
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const signature = await hmacSign(encodedPayload, getSigningSecret());
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, receivedSig] = parts;

  try {
    const expectedSig = await hmacSign(encodedPayload, getSigningSecret());
    if (receivedSig !== expectedSig) return null;

    const payload = JSON.parse(
      base64UrlToString(encodedPayload)
    ) as SessionPayload;

    if (!payload.username || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
