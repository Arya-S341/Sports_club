import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sport: z.string().trim().min(2).max(80),
  ageGroup: z.string().trim().min(2).max(60),
  description: z.string().trim().max(1000).optional(),
  coachId: z.string().min(1),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const teams = await prisma.team.findMany({
    orderBy: { name: "asc" },
    include: {
      coach: { select: { id: true, name: true, email: true, sport: true } },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, role: true, sport: true },
          },
        },
      },
      _count: {
        select: { members: true, sessions: true, events: true },
      },
    },
  });

  return NextResponse.json({ teams });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid team data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const team = await prisma.team.create({
      data: parsed.data,
      include: {
        coach: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (err) {
    console.error("Create team error:", err);
    return NextResponse.json(
      { error: "Failed to create team (name may already exist)" },
      { status: 400 }
    );
  }
}
