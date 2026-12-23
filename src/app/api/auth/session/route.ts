import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  isAuthEnabled,
  verifySessionToken,
} from "@/lib/auth";

export async function GET() {
  const authEnabled = isAuthEnabled();
  if (!authEnabled) {
    return NextResponse.json({
      authEnabled: false,
      authenticated: true,
      username: "medico",
    });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  return NextResponse.json({
    authEnabled: true,
    authenticated: Boolean(session),
    username: session?.username ?? null,
  });
}
