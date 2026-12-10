import { AnnouncementPriority, Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(4).max(3000),
  priority: z.nativeEnum(AnnouncementPriority).default(AnnouncementPriority.NORMAL),
  pinned: z.boolean().optional().default(false),
  teamId: z.string().min(1).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get("teamId")?.trim();

  const announcements = await prisma.announcement.findMany({
    where: teamId ? { OR: [{ teamId }, { teamId: null }] } : undefined,
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
    include: {
      author: { select: { id: true, name: true, role: true } },
      team: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ announcements });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, [Role.ADMIN, Role.COACH]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid announcement", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const announcement = await prisma.announcement.create({
      data: {
        title: parsed.data.title,
        content: parsed.data.content,
        priority: parsed.data.priority,
        pinned: parsed.data.pinned,
        teamId: parsed.data.teamId || null,
        authorId: auth.user.userId,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
        team: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (err) {
    console.error("Create announcement error:", err);
    return NextResponse.json(
      { error: "Failed to create announcement" },
      { status: 500 }
    );
  }
}
