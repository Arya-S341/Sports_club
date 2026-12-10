import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "apex-sports-club-platform",
    timestamp: new Date().toISOString(),
  });
}
