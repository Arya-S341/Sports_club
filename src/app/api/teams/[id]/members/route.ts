import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const addMemberSchema = z.object({
  userId: z.string().min(1),
  position: z.string().trim().max(80).optional(),
  jerseyNumber: z.number().int().min(0).max(99).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  const { id: teamId } = await context.params;

  try {
    const body = await req.json();
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid roster payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const membership = await prisma.teamMember.upsert({
      where: {
        teamId_userId: {
          teamId,
          userId: parsed.data.userId,
        },
      },
      update: {
        position: parsed.data.position ?? null,
        jerseyNumber: parsed.data.jerseyNumber ?? null,
      },
      create: {
        teamId,
        userId: parsed.data.userId,
        position: parsed.data.position ?? null,
        jerseyNumber: parsed.data.jerseyNumber ?? null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return NextResponse.json({ membership }, { status: 201 });
  } catch (err) {
    console.error("Add team member error:", err);
    return NextResponse.json(
      { error: "Failed to add member to team" },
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

  const { id: teamId } = await context.params;
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json(
      { error: "userId query parameter is required" },
      { status: 400 }
    );
  }

  try {
    await prisma.teamMember.delete({
      where: {
        teamId_userId: { teamId, userId },
      },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Team membership not found" },
      { status: 404 }
    );
  }
}
