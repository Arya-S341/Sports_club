import { Prisma, Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const createMemberSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
  role: z.nativeEnum(Role).default(Role.MEMBER),
  sport: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  bio: z.string().trim().max(1000).optional(),
  emergencyContact: z.string().trim().max(191).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const roleParam = searchParams.get("role")?.trim();
  const sport = searchParams.get("sport")?.trim();
  const teamId = searchParams.get("teamId")?.trim();

  const where: Prisma.UserWhereInput = {};

  if (q) {
    where.OR = [
      { name: { contains: q } },
      { email: { contains: q } },
      { sport: { contains: q } },
    ];
  }

  if (roleParam && Object.values(Role).includes(roleParam as Role)) {
    where.role = roleParam as Role;
  }

  if (sport) {
    where.sport = { contains: sport };
  }

  if (teamId) {
    where.OR = [
      ...(where.OR ?? []),
      { teamMemberships: { some: { teamId } } },
      { coachedTeams: { some: { id: teamId } } },
    ];
    // If q was also provided, combine properly with AND
    if (q) {
      delete where.OR;
      where.AND = [
        {
          OR: [
            { name: { contains: q } },
            { email: { contains: q } },
            { sport: { contains: q } },
          ],
        },
        {
          OR: [
            { teamMemberships: { some: { teamId } } },
            { coachedTeams: { some: { id: teamId } } },
          ],
        },
      ];
    }
  }

  const members = await prisma.user.findMany({
    where,
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      sport: true,
      phone: true,
      bio: true,
      avatarUrl: true,
      emergencyContact: true,
      createdAt: true,
      teamMemberships: {
        include: {
          team: { select: { id: true, name: true, sport: true, ageGroup: true } },
        },
      },
      coachedTeams: {
        select: { id: true, name: true, sport: true, ageGroup: true },
      },
    },
  });

  return NextResponse.json({ members });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid member payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A member with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const member = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: parsed.data.role,
        sport: parsed.data.sport ?? null,
        phone: parsed.data.phone ?? null,
        bio: parsed.data.bio ?? null,
        emergencyContact: parsed.data.emergencyContact ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        sport: true,
        phone: true,
        bio: true,
        emergencyContact: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    console.error("Create member error:", err);
    return NextResponse.json(
      { error: "Failed to create member" },
      { status: 500 }
    );
  }
}
