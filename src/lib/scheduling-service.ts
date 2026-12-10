import { RecurrenceRule, SessionStatus } from "@prisma/client";
import { randomUUID } from "crypto";
import prisma from "./prisma";
import {
  detectConflicts,
  expandRecurringOccurrences,
  ScheduleConflict,
  SessionSlot,
} from "./scheduling";

export class ScheduleConflictError extends Error {
  public readonly conflicts: ScheduleConflict[];

  constructor(conflicts: ScheduleConflict[]) {
    super(
      conflicts[0]?.detail || "Scheduling conflict detected for the requested slot."
    );
    this.name = "ScheduleConflictError";
    this.conflicts = conflicts;
  }
}

export interface CreateSessionInput {
  title: string;
  teamId: string;
  coachId: string;
  groundName: string;
  startTime: Date;
  endTime: Date;
  isRecurring?: boolean;
  recurrenceRule?: RecurrenceRule;
  recurrenceEndDate?: Date | null;
  notes?: string | null;
}

export async function createTrainingSessionsWithConflictCheck(
  input: CreateSessionInput
) {
  const isRecurring = Boolean(input.isRecurring);
  const recurrenceRule = isRecurring
    ? input.recurrenceRule ?? RecurrenceRule.WEEKLY
    : RecurrenceRule.NONE;

  const occurrences = expandRecurringOccurrences({
    startTime: input.startTime,
    endTime: input.endTime,
    isRecurring,
    recurrenceRule,
    recurrenceEndDate: input.recurrenceEndDate,
  });

  const minStart = occurrences[0].startTime;
  const maxEnd = occurrences[occurrences.length - 1].endTime;

  const existingSessions = await prisma.trainingSession.findMany({
    where: {
      status: { not: SessionStatus.CANCELLED },
      startTime: { lt: maxEnd },
      endTime: { gt: minStart },
    },
    select: {
      id: true,
      title: true,
      teamId: true,
      coachId: true,
      groundName: true,
      startTime: true,
      endTime: true,
      status: true,
    },
  });

  const candidates: SessionSlot[] = occurrences.map((occ) => ({
    title: input.title,
    teamId: input.teamId,
    coachId: input.coachId,
    groundName: input.groundName,
    startTime: occ.startTime,
    endTime: occ.endTime,
  }));

  const conflicts = detectConflicts(candidates, existingSessions);
  if (conflicts.length > 0) {
    throw new ScheduleConflictError(conflicts);
  }

  const recurrenceGroupId = isRecurring ? `rec_${randomUUID().slice(0, 12)}` : null;

  const created = await prisma.$transaction(
    occurrences.map((occ) =>
      prisma.trainingSession.create({
        data: {
          title: input.title,
          teamId: input.teamId,
          coachId: input.coachId,
          groundName: input.groundName.trim(),
          startTime: occ.startTime,
          endTime: occ.endTime,
          isRecurring,
          recurrenceRule,
          recurrenceEndDate: isRecurring ? input.recurrenceEndDate ?? null : null,
          recurrenceGroupId,
          status: SessionStatus.SCHEDULED,
          notes: input.notes ?? null,
        },
        include: {
          team: { select: { id: true, name: true, sport: true } },
          coach: { select: { id: true, name: true, email: true } },
        },
      })
    )
  );

  return created;
}

export interface UpdateSessionInput {
  title?: string;
  teamId?: string;
  coachId?: string;
  groundName?: string;
  startTime?: Date;
  endTime?: Date;
  status?: SessionStatus;
  notes?: string | null;
}

export async function updateTrainingSessionWithConflictCheck(
  sessionId: string,
  input: UpdateSessionInput
) {
  const existing = await prisma.trainingSession.findUnique({
    where: { id: sessionId },
  });

  if (!existing) {
    return null;
  }

  const nextStatus = input.status ?? existing.status;
  const nextStart = input.startTime ?? existing.startTime;
  const nextEnd = input.endTime ?? existing.endTime;
  const nextTeamId = input.teamId ?? existing.teamId;
  const nextCoachId = input.coachId ?? existing.coachId;
  const nextGround = input.groundName ?? existing.groundName;
  const nextTitle = input.title ?? existing.title;

  if (nextStatus !== SessionStatus.CANCELLED) {
    const overlapping = await prisma.trainingSession.findMany({
      where: {
        id: { not: sessionId },
        status: { not: SessionStatus.CANCELLED },
        startTime: { lt: nextEnd },
        endTime: { gt: nextStart },
      },
      select: {
        id: true,
        title: true,
        teamId: true,
        coachId: true,
        groundName: true,
        startTime: true,
        endTime: true,
        status: true,
      },
    });

    const conflicts = detectConflicts(
      [
        {
          title: nextTitle,
          teamId: nextTeamId,
          coachId: nextCoachId,
          groundName: nextGround,
          startTime: nextStart,
          endTime: nextEnd,
        },
      ],
      overlapping,
      sessionId
    );

    if (conflicts.length > 0) {
      throw new ScheduleConflictError(conflicts);
    }
  }

  return prisma.trainingSession.update({
    where: { id: sessionId },
    data: {
      title: nextTitle,
      teamId: nextTeamId,
      coachId: nextCoachId,
      groundName: nextGround.trim(),
      startTime: nextStart,
      endTime: nextEnd,
      status: nextStatus,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      // Reset reminder flag if start time moved forward
      ...(input.startTime ? { reminderSentAt: null } : {}),
    },
    include: {
      team: { select: { id: true, name: true, sport: true } },
      coach: { select: { id: true, name: true, email: true } },
    },
  });
}
