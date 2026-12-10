import { AnnouncementPriority, Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(4).max(3000).optional(),
  priority: z.nativeEnum(AnnouncementPriority).optional(),
  pinned: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
  }

  if (
    auth.user.role !== Role.ADMIN &&
    existing.authorId !== auth.user.userId
  ) {
    return NextResponse.json(
      { error: "Forbidden: only the author or an Admin can edit this announcement" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = updateAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await prisma.announcement.update({
    where: { id },
    data: parsed.data,
    include: {
      author: { select: { id: true, name: true, role: true } },
      team: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ announcement: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
  }

  if (
    auth.user.role !== Role.ADMIN &&
    existing.authorId !== auth.user.userId
  ) {
    return NextResponse.json(
      { error: "Forbidden: only the author or an Admin can delete this announcement" },
      { status: 403 }
    );
  }

  await prisma.announcement.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
