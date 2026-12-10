import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const sendMessageSchema = z.object({
  teamId: z.string().min(1),
  content: z.string().trim().min(1).max(2000),
});

async function canAccessTeamChannel(
  userId: string,
  role: Role,
  teamId: string
): Promise<boolean> {
  if (role === Role.ADMIN || role === Role.COACH) return true;
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { id: true },
  });
  return Boolean(membership);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get("teamId")?.trim();
  if (!teamId) {
    return NextResponse.json(
      { error: "teamId query parameter is required" },
      { status: 400 }
    );
  }

  const allowed = await canAccessTeamChannel(
    auth.user.userId,
    auth.user.role,
    teamId
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Forbidden: you are not a member of this team channel" },
      { status: 403 }
    );
  }

  const messages = await prisma.message.findMany({
    where: { teamId },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: {
      sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
    },
  });

  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const allowed = await canAccessTeamChannel(
      auth.user.userId,
      auth.user.role,
      parsed.data.teamId
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "Forbidden: you are not a member of this team channel" },
        { status: 403 }
      );
    }

    const message = await prisma.message.create({
      data: {
        teamId: parsed.data.teamId,
        senderId: auth.user.userId,
        content: parsed.data.content,
      },
      include: {
        sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    console.error("Send message error:", err);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
