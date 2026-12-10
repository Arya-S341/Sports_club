import { EventType, Role, RSVPStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const createEventSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    type: z.nativeEnum(EventType),
    teamId: z.string().min(1).nullable().optional(),
    location: z.string().trim().min(2).max(160),
    opponent: z.string().trim().max(120).nullable().optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((d) => new Date(d.endTime) > new Date(d.startTime), {
    message: "endTime must be after startTime",
    path: ["endTime"],
  });

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const typeParam = searchParams.get("type")?.trim();
  const teamId = searchParams.get("teamId")?.trim();

  const events = await prisma.event.findMany({
    where: {
      ...(typeParam && Object.values(EventType).includes(typeParam as EventType)
        ? { type: typeParam as EventType }
        : {}),
      ...(teamId ? { teamId } : {}),
    },
    orderBy: { startTime: "asc" },
    include: {
      team: { select: { id: true, name: true, sport: true } },
      organizer: { select: { id: true, name: true, role: true } },
      rsvps: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
    },
  });

  const enriched = events.map((ev) => {
    const counts = {
      going: ev.rsvps.filter((r) => r.status === RSVPStatus.GOING).length,
      maybe: ev.rsvps.filter((r) => r.status === RSVPStatus.MAYBE).length,
      notGoing: ev.rsvps.filter((r) => r.status === RSVPStatus.NOT_GOING).length,
    };
    const myRsvp = ev.rsvps.find((r) => r.userId === auth.user.userId) || null;
    return {
      ...ev,
      headcount: counts,
      myRsvpStatus: myRsvp?.status ?? null,
    };
  });

  return NextResponse.json({ events: enriched });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid event input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        title: parsed.data.title,
        type: parsed.data.type,
        teamId: parsed.data.teamId || null,
        organizerId: auth.user.userId,
        location: parsed.data.location,
        opponent: parsed.data.opponent || null,
        startTime: new Date(parsed.data.startTime),
        endTime: new Date(parsed.data.endTime),
        description: parsed.data.description || null,
      },
      include: {
        team: { select: { id: true, name: true, sport: true } },
        organizer: { select: { id: true, name: true, role: true } },
      },
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    console.error("Create event error:", err);
    return NextResponse.json(
      { error: "Failed to create event" },
      { status: 500 }
    );
  }
}
