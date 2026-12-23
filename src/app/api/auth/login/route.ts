import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  isAuthEnabled,
  validateCredentials,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    if (!isAuthEnabled()) {
      return NextResponse.json({
        ok: true,
        username: "medico",
        authEnabled: false,
      });
    }

    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };

    const username = body.username?.trim() || "";
    const password = body.password || "";

    const validUser = validateCredentials(username, password);
    if (!validUser) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps =
      forwardedProto === "https" || request.url.startsWith("https://");

    const token = await createSessionToken(validUser);
    const response = NextResponse.json({
      ok: true,
      username: validUser,
      authEnabled: true,
    });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(isHttps)
    );
    return response;
  } catch {
    return NextResponse.json(
      { error: "Error al iniciar sesión." },
      { status: 400 }
    );
  }
}
