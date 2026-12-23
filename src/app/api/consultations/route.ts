import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  isAuthEnabled,
  verifySessionToken,
} from "@/lib/auth";
import {
  deleteConsultationFromDynamo,
  isDynamoDbConfigured,
  listConsultationsFromDynamo,
  saveConsultationToDynamo,
} from "@/lib/aws/dynamodb";
import type { ConsultationRecord } from "@/types/clinical";

async function resolveCurrentUsername(): Promise<string | null> {
  if (!isAuthEnabled()) return "medico";
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  return session?.username ?? null;
}

export async function GET() {
  if (!isDynamoDbConfigured()) {
    return NextResponse.json({
      enabled: false,
      consultations: [],
    });
  }

  const username = await resolveCurrentUsername();
  if (!username) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const consultations = await listConsultationsFromDynamo(username);
    return NextResponse.json({
      enabled: true,
      consultations,
    });
  } catch (err) {
    console.error("[GET /api/consultations]", err);
    return NextResponse.json(
      {
        enabled: true,
        consultations: [],
        error:
          err instanceof Error
            ? err.message
            : "Error al leer consultas de DynamoDB.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  if (!isDynamoDbConfigured()) {
    return NextResponse.json({ enabled: false, saved: false });
  }

  const username = await resolveCurrentUsername();
  if (!username) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const record = (await request.json()) as ConsultationRecord;
    if (!record?.id) {
      return NextResponse.json(
        { error: "Consulta inválida (falta id)." },
        { status: 400 }
      );
    }
    await saveConsultationToDynamo(username, record);
    return NextResponse.json({ enabled: true, saved: true });
  } catch (err) {
    console.error("[PUT /api/consultations]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al guardar consulta en DynamoDB.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isDynamoDbConfigured()) {
    return NextResponse.json({ enabled: false, deleted: false });
  }

  const username = await resolveCurrentUsername();
  if (!username) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Falta parámetro 'id'." },
        { status: 400 }
      );
    }
    await deleteConsultationFromDynamo(username, id);
    return NextResponse.json({ enabled: true, deleted: true });
  } catch (err) {
    console.error("[DELETE /api/consultations]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al eliminar consulta en DynamoDB.",
      },
      { status: 500 }
    );
  }
}
