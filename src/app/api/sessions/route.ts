import { Prisma, RecurrenceRule, Role, SessionStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  createTrainingSessionsWithConflictCheck,
  ScheduleConflictError,
} from "@/lib/scheduling-service";

const createSessionSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    teamId: z.string().min(1),
    coachId: z.string().min(1),
    groundName: z.string().trim().min(2).max(120),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    isRecurring: z.boolean().optional().default(false),
    recurrenceRule: z.nativeEnum(RecurrenceRule).optional().default(RecurrenceRule.NONE),
    recurrenceEndDate: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(1500).nullable().optional(),
  })
  .refine((d) => new Date(d.endTime) > new Date(d.startTime), {
    message: "endTime must be after startTime",
    path: ["endTime"],
  });

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get("teamId")?.trim();
  const coachId = searchParams.get("coachId")?.trim();
  const groundName = searchParams.get("groundName")?.trim();
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const includeCancelled = searchParams.get("includeCancelled") === "true";

  const where: Prisma.TrainingSessionWhereInput = {};
  if (teamId) where.teamId = teamId;
  if (coachId) where.coachId = coachId;
  if (groundName) where.groundName = { contains: groundName };
  if (!includeCancelled) {
    where.status = { not: SessionStatus.CANCELLED };
  }
  if (from || to) {
    where.startTime = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  }

  const sessions = await prisma.trainingSession.findMany({
    where,
    orderBy: { startTime: "asc" },
    include: {
      team: { select: { id: true, name: true, sport: true, ageGroup: true } },
      coach: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ sessions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid training session input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const sessions = await createTrainingSessionsWithConflictCheck({
      title: parsed.data.title,
      teamId: parsed.data.teamId,
      coachId: parsed.data.coachId,
      groundName: parsed.data.groundName,
      startTime: new Date(parsed.data.startTime),
      endTime: new Date(parsed.data.endTime),
      isRecurring: parsed.data.isRecurring,
      recurrenceRule: parsed.data.recurrenceRule,
      recurrenceEndDate: parsed.data.recurrenceEndDate
        ? new Date(parsed.data.recurrenceEndDate)
        : null,
      notes: parsed.data.notes ?? null,
    });

    return NextResponse.json(
      { sessions, count: sessions.length },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ScheduleConflictError) {
      return NextResponse.json(
        {
          error: err.message,
          conflicts: err.conflicts,
        },
        { status: 409 }
      );
    }
    console.error("Create session error:", err);
    return NextResponse.json(
      { error: "Failed to create training session" },
      { status: 500 }
    );
  }
}
