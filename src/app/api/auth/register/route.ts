import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import prisma from "@/lib/prisma";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
  sport: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  emergencyContact: z.string().trim().max(191).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid registration input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: Role.MEMBER,
        sport: parsed.data.sport || null,
        phone: parsed.data.phone || null,
        emergencyContact: parsed.data.emergencyContact || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        sport: true,
        phone: true,
        createdAt: true,
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({ user, token }, { status: 201 });
    return attachSessionCookie(res, token);
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Failed to register user" },
      { status: 500 }
    );
  }
}
