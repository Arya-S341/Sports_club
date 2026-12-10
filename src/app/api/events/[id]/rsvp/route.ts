import { RSVPStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const rsvpSchema = z.object({
  status: z.nativeEnum(RSVPStatus),
  note: z.string().trim().max(255).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id: eventId } = await context.params;

  try {
    const body = await req.json();
    const parsed = rsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid RSVP payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const eventExists = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true },
    });

    if (!eventExists) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const rsvp = await prisma.rSVP.upsert({
      where: {
        eventId_userId: {
          eventId,
          userId: auth.user.userId,
        },
      },
      update: {
        status: parsed.data.status,
        note: parsed.data.note ?? null,
      },
      create: {
        eventId,
        userId: auth.user.userId,
        status: parsed.data.status,
        note: parsed.data.note ?? null,
      },
    });

    const allRsvps = await prisma.rSVP.findMany({
      where: { eventId },
      select: { status: true },
    });

    const headcount = {
      going: allRsvps.filter((r) => r.status === RSVPStatus.GOING).length,
      maybe: allRsvps.filter((r) => r.status === RSVPStatus.MAYBE).length,
      notGoing: allRsvps.filter((r) => r.status === RSVPStatus.NOT_GOING).length,
    };

    return NextResponse.json({ rsvp, headcount });
  } catch (err) {
    console.error("RSVP error:", err);
    return NextResponse.json(
      { error: "Failed to save RSVP" },
      { status: 500 }
    );
  }
}
