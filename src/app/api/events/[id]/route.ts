import { EventType, Role, RSVPStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const updateEventSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  type: z.nativeEnum(EventType).optional(),
  teamId: z.string().min(1).nullable().optional(),
  location: z.string().trim().min(2).max(160).optional(),
  opponent: z.string().trim().max(120).nullable().optional(),
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      team: { select: { id: true, name: true, sport: true } },
      organizer: { select: { id: true, name: true, role: true } },
      rsvps: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  return NextResponse.json({
    event: {
      ...event,
      headcount: {
        going: event.rsvps.filter((r) => r.status === RSVPStatus.GOING).length,
        maybe: event.rsvps.filter((r) => r.status === RSVPStatus.MAYBE).length,
        notGoing: event.rsvps.filter((r) => r.status === RSVPStatus.NOT_GOING)
          .length,
      },
    },
  });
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
    const parsed = updateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid event update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...parsed.data,
        startTime: parsed.data.startTime
          ? new Date(parsed.data.startTime)
          : undefined,
        endTime: parsed.data.endTime
          ? new Date(parsed.data.endTime)
          : undefined,
      },
    });

    return NextResponse.json({ event: updated });
  } catch (err) {
    console.error("Update event error:", err);
    return NextResponse.json(
      { error: "Failed to update event" },
      { status: 400 }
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
    await prisma.event.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
}
