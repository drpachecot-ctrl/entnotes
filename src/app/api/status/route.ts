import { NextResponse } from "next/server";
import { getAwsStatus } from "@/lib/aws/config";

export async function GET() {
  return NextResponse.json(getAwsStatus());
}
