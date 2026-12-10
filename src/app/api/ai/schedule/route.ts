import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { executeSmartScheduleCommand } from "@/lib/ai-scheduler";
import { requireAuth } from "@/lib/auth";

const smartScheduleSchema = z.object({
  command: z.string().trim().min(4).max(500),
  dryRun: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = smartScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scheduling command", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await executeSmartScheduleCommand({
      command: parsed.data.command,
      actorUserId: auth.user.userId,
      dryRun: parsed.data.dryRun,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: result.status });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Smart scheduling error:", err);
    return NextResponse.json(
      { error: "Failed to process smart schedule command" },
      { status: 500 }
    );
  }
}
