import { Role, SessionStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  ScheduleConflictError,
  updateTrainingSessionWithConflictCheck,
} from "@/lib/scheduling-service";

const updateSessionSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  teamId: z.string().min(1).optional(),
  coachId: z.string().min(1).optional(),
  groundName: z.string().trim().min(2).max(120).optional(),
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  status: z.nativeEnum(SessionStatus).optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const session = await prisma.trainingSession.findUnique({
    where: { id },
    include: {
      team: { select: { id: true, name: true, sport: true, ageGroup: true } },
      coach: { select: { id: true, name: true, email: true } },
    },
  });

  if (!session) {
    return NextResponse.json(
      { error: "Training session not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ session });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await req.json();
    const parsed = updateSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid session update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateTrainingSessionWithConflictCheck(id, {
      ...parsed.data,
      startTime: parsed.data.startTime
        ? new Date(parsed.data.startTime)
        : undefined,
      endTime: parsed.data.endTime ? new Date(parsed.data.endTime) : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Training session not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ session: updated });
  } catch (err) {
    if (err instanceof ScheduleConflictError) {
      return NextResponse.json(
        { error: err.message, conflicts: err.conflicts },
        { status: 409 }
      );
    }
    if (err instanceof Error && err.message.includes("endTime")) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Update session error:", err);
    return NextResponse.json(
      { error: "Failed to update training session" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    await prisma.trainingSession.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Training session not found" },
      { status: 404 }
    );
  }
}
