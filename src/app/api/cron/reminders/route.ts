import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { processUpcomingReminders } from "@/lib/reminders";

async function authorizeCronOrAdmin(req: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const user = await getSessionFromRequest(req);
  if (user && (user.role === Role.ADMIN || user.role === Role.COACH)) {
    return true;
  }

  return false;
}

export async function GET(req: NextRequest) {
  const authorized = await authorizeCronOrAdmin(req);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await processUpcomingReminders();
    return NextResponse.json({ success: true, ...summary });
  } catch (err) {
    console.error("Cron reminder error:", err);
    return NextResponse.json(
      { error: "Failed to process 24h reminders" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
