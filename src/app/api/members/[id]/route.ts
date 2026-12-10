import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const updateMemberSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.nativeEnum(Role).optional(),
  sport: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  emergencyContact: z.string().trim().max(191).nullable().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const member = await prisma.user.findUnique({
    where: { id },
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

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  return NextResponse.json({ member });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const isSelf = auth.user.userId === id;
  const isAdmin = auth.user.role === Role.ADMIN;

  if (!isSelf && !isAdmin) {
    return NextResponse.json(
      { error: "Forbidden: you can only update your own profile" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.role && !isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: only Admins can change member roles" },
        { status: 403 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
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
      },
    });

    return NextResponse.json({ member: updated });
  } catch (err) {
    console.error("Update member error:", err);
    return NextResponse.json(
      { error: "Failed to update member" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (id === auth.user.userId) {
    return NextResponse.json(
      { error: "Admins cannot delete their own active account" },
      { status: 400 }
    );
  }

  try {
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete member error:", err);
    return NextResponse.json(
      { error: "Cannot delete member (reassign coached teams/sessions first)" },
      { status: 400 }
    );
  }
}
