import { NotificationType, SessionStatus } from "@prisma/client";
import prisma from "./prisma";

export interface ReminderRunSummary {
  checkedAt: string;
  windowEnd: string;
  sessionsFlagged: number;
  eventsFlagged: number;
  notificationsCreated: number;
  flaggedSessionIds: string[];
  flaggedEventIds: string[];
}

export async function processUpcomingReminders(
  now: Date = new Date()
): Promise<ReminderRunSummary> {
  const windowEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcomingSessions = await prisma.trainingSession.findMany({
    where: {
      status: SessionStatus.SCHEDULED,
      reminderSentAt: null,
      startTime: {
        gte: now,
        lte: windowEnd,
      },
    },
    include: {
      team: {
        include: {
          members: { select: { userId: true } },
        },
      },
    },
  });

  const upcomingEvents = await prisma.event.findMany({
    where: {
      reminderSentAt: null,
      startTime: {
        gte: now,
        lte: windowEnd,
      },
    },
    include: {
      team: {
        include: {
          members: { select: { userId: true } },
        },
      },
      rsvps: { select: { userId: true } },
    },
  });

  let notificationsCreated = 0;
  const flaggedSessionIds: string[] = [];
  const flaggedEventIds: string[] = [];

  for (const session of upcomingSessions) {
    const recipientIds = new Set<string>([
      session.coachId,
      ...session.team.members.map((m) => m.userId),
    ]);

    const notificationsData = Array.from(recipientIds).map((userId) => ({
      userId,
      title: `Training Reminder: ${session.title}`,
      body: `${session.team.name} training starts at ${session.startTime.toLocaleString()} on ${session.groundName}.`,
      type: NotificationType.SESSION_REMINDER,
      referenceId: session.id,
    }));

    await prisma.$transaction([
      prisma.notification.createMany({ data: notificationsData }),
      prisma.trainingSession.update({
        where: { id: session.id },
        data: { reminderSentAt: now },
      }),
    ]);

    notificationsCreated += notificationsData.length;
    flaggedSessionIds.push(session.id);
  }

  let allMemberIds: string[] | null = null;

  for (const event of upcomingEvents) {
    const recipientIds = new Set<string>([event.organizerId]);

    if (event.team) {
      event.team.members.forEach((m) => recipientIds.add(m.userId));
    } else {
      if (!allMemberIds) {
        const users = await prisma.user.findMany({ select: { id: true } });
        allMemberIds = users.map((u) => u.id);
      }
      allMemberIds.forEach((id) => recipientIds.add(id));
    }

    event.rsvps.forEach((r) => recipientIds.add(r.userId));

    const notificationsData = Array.from(recipientIds).map((userId) => ({
      userId,
      title: `Event Reminder: ${event.title}`,
      body: `${event.type.replace("_", " ")} at ${event.location} starts ${event.startTime.toLocaleString()}.`,
      type: NotificationType.EVENT_REMINDER,
      referenceId: event.id,
    }));

    await prisma.$transaction([
      prisma.notification.createMany({ data: notificationsData }),
      prisma.event.update({
        where: { id: event.id },
        data: { reminderSentAt: now },
      }),
    ]);

    notificationsCreated += notificationsData.length;
    flaggedEventIds.push(event.id);
  }

  return {
    checkedAt: now.toISOString(),
    windowEnd: windowEnd.toISOString(),
    sessionsFlagged: flaggedSessionIds.length,
    eventsFlagged: flaggedEventIds.length,
    notificationsCreated,
    flaggedSessionIds,
    flaggedEventIds,
  };
}
