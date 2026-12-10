import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  sport: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  emergencyContact: z.string().trim().max(191).nullable().optional(),
  avatarUrl: z.string().trim().url().max(500).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      sport: true,
      phone: true,
      bio: true,
      emergencyContact: true,
      avatarUrl: true,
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

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: auth.user.userId },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        sport: true,
        phone: true,
        bio: true,
        emergencyContact: true,
        avatarUrl: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
