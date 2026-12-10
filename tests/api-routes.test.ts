import { Role, RSVPStatus, SessionStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signSessionToken } from "@/lib/auth";

const mockPrisma = vi.hoisted(() => ({
  trainingSession: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  event: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  rSVP: {
    upsert: vi.fn(),
    findMany: vi.fn(),
  },
  announcement: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  notification: {
    createMany: vi.fn(),
  },
  user: {
    findMany: vi.fn(),
  },
  $transaction: vi.fn(async (ops: unknown) => {
    if (Array.isArray(ops)) {
      return Promise.all(ops);
    }
    return ops;
  }),
}));

vi.mock("@/lib/prisma", () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

import { POST as createSessionPost } from "@/app/api/sessions/route";
import { POST as rsvpPost } from "@/app/api/events/[id]/rsvp/route";
import { POST as createAnnouncementPost } from "@/app/api/announcements/route";
import { GET as cronRemindersGet } from "@/app/api/cron/reminders/route";

async function makeAuthReq(
  url: string,
  method: string,
  role: Role | null,
  body?: unknown,
  extraHeaders?: Record<string, string>
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extraHeaders || {}),
  };

  if (role) {
    const token = await signSessionToken({
      userId: `user_${role.toLowerCase()}`,
      email: `${role.toLowerCase()}@apexclub.io`,
      name: `Test ${role}`,
      role,
    });
    headers["Authorization"] = `Bearer ${token}`;
  }

  return new NextRequest(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Core API Routes & RBAC Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret";
  });

  it("blocks unauthenticated and MEMBER users from creating training sessions", async () => {
    const unauthReq = await makeAuthReq(
      "http://localhost/api/sessions",
      "POST",
      null,
      {}
    );
    const unauthRes = await createSessionPost(unauthReq);
    expect(unauthRes.status).toBe(401);

    const memberReq = await makeAuthReq(
      "http://localhost/api/sessions",
      "POST",
      Role.MEMBER,
      {
        title: "Unauthorized Session",
        teamId: "t1",
        coachId: "c1",
        groundName: "Pitch A",
        startTime: "2026-12-20T17:00:00.000Z",
        endTime: "2026-12-20T18:30:00.000Z",
      }
    );
    const memberRes = await createSessionPost(memberReq);
    expect(memberRes.status).toBe(403);
  });

  it("returns 409 Conflict when POST /api/sessions overlaps an existing ground or coach booking", async () => {
    mockPrisma.trainingSession.findMany.mockResolvedValue([
      {
        id: "existing_1",
        title: "Existing Pitch A Session",
        teamId: "team_1",
        coachId: "coach_1",
        groundName: "Pitch A",
        startTime: new Date("2026-12-20T17:00:00.000Z"),
        endTime: new Date("2026-12-20T18:30:00.000Z"),
        status: SessionStatus.SCHEDULED,
      },
    ]);

    const coachReq = await makeAuthReq(
      "http://localhost/api/sessions",
      "POST",
      Role.COACH,
      {
        title: "Overlapping Practice",
        teamId: "team_2",
        coachId: "coach_2",
        groundName: "pitch a",
        startTime: "2026-12-20T17:30:00.000Z",
        endTime: "2026-12-20T19:00:00.000Z",
      }
    );

    const res = await createSessionPost(coachReq);
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.conflicts).toHaveLength(1);
    expect(json.conflicts[0].type).toBe("GROUND");
  });

  it("creates a training session when slot has no conflicts", async () => {
    mockPrisma.trainingSession.findMany.mockResolvedValue([]);
    mockPrisma.trainingSession.create.mockResolvedValue({
      id: "new_sess_1",
      title: "Clean Slot Session",
      teamId: "team_1",
      coachId: "coach_1",
      groundName: "Pitch B",
      startTime: new Date("2026-12-20T17:00:00.000Z"),
      endTime: new Date("2026-12-20T18:30:00.000Z"),
      status: SessionStatus.SCHEDULED,
      team: { id: "team_1", name: "U-19 Football", sport: "Football" },
      coach: { id: "coach_1", name: "Marcus", email: "marcus@apexclub.io" },
    });

    const coachReq = await makeAuthReq(
      "http://localhost/api/sessions",
      "POST",
      Role.COACH,
      {
        title: "Clean Slot Session",
        teamId: "team_1",
        coachId: "coach_1",
        groundName: "Pitch B",
        startTime: "2026-12-20T17:00:00.000Z",
        endTime: "2026-12-20T18:30:00.000Z",
      }
    );

    const res = await createSessionPost(coachReq);
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.count).toBe(1);
    expect(json.sessions[0].id).toBe("new_sess_1");
  });

  it("allows members to RSVP and returns live headcounts", async () => {
    mockPrisma.event.findUnique.mockResolvedValue({ id: "ev_1" });
    mockPrisma.rSVP.upsert.mockResolvedValue({
      id: "rsvp_1",
      eventId: "ev_1",
      userId: "user_member",
      status: RSVPStatus.GOING,
    });
    mockPrisma.rSVP.findMany.mockResolvedValue([
      { status: RSVPStatus.GOING },
      { status: RSVPStatus.GOING },
      { status: RSVPStatus.MAYBE },
      { status: RSVPStatus.NOT_GOING },
    ]);

    const req = await makeAuthReq(
      "http://localhost/api/events/ev_1/rsvp",
      "POST",
      Role.MEMBER,
      { status: RSVPStatus.GOING }
    );

    const res = await rsvpPost(req, { params: Promise.resolve({ id: "ev_1" }) });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.headcount).toEqual({ going: 2, maybe: 1, notGoing: 1 });
  });

  it("enforces Coach/Admin RBAC on announcements", async () => {
    const memberReq = await makeAuthReq(
      "http://localhost/api/announcements",
      "POST",
      Role.MEMBER,
      { title: "Test", content: "Member should not post" }
    );
    const memberRes = await createAnnouncementPost(memberReq);
    expect(memberRes.status).toBe(403);

    mockPrisma.announcement.create.mockResolvedValue({
      id: "ann_1",
      title: "Match Update",
      content: "Kickoff moved to 4 PM",
      priority: "IMPORTANT",
    });

    const coachReq = await makeAuthReq(
      "http://localhost/api/announcements",
      "POST",
      Role.COACH,
      {
        title: "Match Update",
        content: "Kickoff moved to 4 PM",
        priority: "IMPORTANT",
      }
    );
    const coachRes = await createAnnouncementPost(coachReq);
    expect(coachRes.status).toBe(201);
  });

  it("protects /api/cron/reminders and flags 24h upcoming items", async () => {
    const unauthReq = await makeAuthReq(
      "http://localhost/api/cron/reminders",
      "GET",
      null
    );
    const unauthRes = await cronRemindersGet(unauthReq);
    expect(unauthRes.status).toBe(401);

    const soon = new Date(Date.now() + 4 * 60 * 60 * 1000);
    mockPrisma.trainingSession.findMany.mockResolvedValue([
      {
        id: "sess_soon",
        title: "Morning Tactical",
        coachId: "coach_1",
        groundName: "Pitch A",
        startTime: soon,
        team: {
          name: "U-19 Football",
          members: [{ userId: "m1" }, { userId: "m2" }],
        },
      },
    ]);
    mockPrisma.event.findMany.mockResolvedValue([]);
    mockPrisma.notification.createMany.mockResolvedValue({ count: 3 });
    mockPrisma.trainingSession.update.mockResolvedValue({});

    const cronReq = await makeAuthReq(
      "http://localhost/api/cron/reminders",
      "GET",
      null,
      undefined,
      { Authorization: "Bearer test-cron-secret" }
    );

    const cronRes = await cronRemindersGet(cronReq);
    const json = await cronRes.json();
    expect(cronRes.status).toBe(200);
    expect(json.sessionsFlagged).toBe(1);
    expect(json.notificationsCreated).toBe(3);
  });
});
