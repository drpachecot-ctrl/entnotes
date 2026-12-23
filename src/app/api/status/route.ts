import { NextResponse } from "next/server";
import { getAwsStatus } from "@/lib/aws/config";
import { requireApiAuth } from "@/lib/authServer";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json(getAwsStatus());
}
