import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  sport: z.string().trim().min(2).max(80).optional(),
  ageGroup: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  coachId: z.string().min(1).optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      coach: { select: { id: true, name: true, email: true, phone: true } },
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              sport: true,
              phone: true,
            },
          },
        },
      },
    },
  });

  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  return NextResponse.json({ team });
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
    const parsed = updateTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid team update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const team = await prisma.team.update({
      where: { id },
      data: parsed.data,
      include: {
        coach: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ team });
  } catch (err) {
    console.error("Update team error:", err);
    return NextResponse.json({ error: "Failed to update team" }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    await prisma.team.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete team error:", err);
    return NextResponse.json({ error: "Failed to delete team" }, { status: 400 });
  }
}
