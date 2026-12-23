import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  isAuthEnabled,
  verifySessionToken,
} from "@/lib/auth";

export async function getAuthenticatedUsername(): Promise<string | null> {
  if (!isAuthEnabled()) {
    return "medico";
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  return session?.username ?? null;
}

export async function requireApiAuth(): Promise<
  { username: string; errorResponse: null } | { username: null; errorResponse: NextResponse }
> {
  const username = await getAuthenticatedUsername();
  if (!username) {
    return {
      username: null,
      errorResponse: NextResponse.json(
        { error: "No autenticado. Inicia sesión en ENTNotes." },
        { status: 401 }
      ),
    };
  }
  return { username, errorResponse: null };
}
