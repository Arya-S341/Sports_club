import { RecurrenceRule, SessionStatus } from "@prisma/client";

export interface SessionSlot {
  id?: string;
  title: string;
  teamId: string;
  coachId: string;
  groundName: string;
  startTime: Date;
  endTime: Date;
  status?: SessionStatus;
}

export type ConflictType = "COACH" | "GROUND" | "TEAM";

export interface ScheduleConflict {
  type: ConflictType;
  existingSessionId: string;
  existingTitle: string;
  startTime: string;
  endTime: string;
  candidateStartTime: string;
  candidateEndTime: string;
  detail: string;
}

export function normalizeGroundName(groundName: string): string {
  return groundName.trim().toLowerCase().replace(/\s+/g, " ");
}

export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart.getTime() < bEnd.getTime() && aEnd.getTime() > bStart.getTime();
}

export function expandRecurringOccurrences(params: {
  startTime: Date;
  endTime: Date;
  isRecurring: boolean;
  recurrenceRule: RecurrenceRule;
  recurrenceEndDate?: Date | null;
  maxOccurrences?: number;
}): Array<{ startTime: Date; endTime: Date }> {
  const {
    startTime,
    endTime,
    isRecurring,
    recurrenceRule,
    recurrenceEndDate,
    maxOccurrences = 26,
  } = params;

  if (!isRecurring || recurrenceRule === RecurrenceRule.NONE) {
    return [{ startTime, endTime }];
  }

  const intervalDays = recurrenceRule === RecurrenceRule.BIWEEKLY ? 14 : 7;
  const durationMs = endTime.getTime() - startTime.getTime();
  const limitDate =
    recurrenceEndDate ??
    new Date(startTime.getTime() + 8 * 7 * 24 * 60 * 60 * 1000);

  const occurrences: Array<{ startTime: Date; endTime: Date }> = [];
  let cursor = new Date(startTime);

  while (
    cursor.getTime() <= limitDate.getTime() &&
    occurrences.length < maxOccurrences
  ) {
    const occStart = new Date(cursor);
    const occEnd = new Date(cursor.getTime() + durationMs);
    occurrences.push({ startTime: occStart, endTime: occEnd });

    const next = new Date(cursor);
    next.setDate(next.getDate() + intervalDays);
    cursor = next;
  }

  return occurrences;
}

export function detectConflicts(
  candidates: SessionSlot[],
  existingSessions: Array<SessionSlot & { id: string }>,
  excludeSessionId?: string
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];

  for (const candidate of candidates) {
    if (candidate.endTime.getTime() <= candidate.startTime.getTime()) {
      throw new Error("Session endTime must be strictly after startTime");
    }

    const candidateGround = normalizeGroundName(candidate.groundName);

    for (const existing of existingSessions) {
      if (excludeSessionId && existing.id === excludeSessionId) continue;
      if (existing.status === SessionStatus.CANCELLED) continue;

      if (
        !rangesOverlap(
          candidate.startTime,
          candidate.endTime,
          existing.startTime,
          existing.endTime
        )
      ) {
        continue;
      }

      if (candidate.coachId === existing.coachId) {
        conflicts.push({
          type: "COACH",
          existingSessionId: existing.id,
          existingTitle: existing.title,
          startTime: existing.startTime.toISOString(),
          endTime: existing.endTime.toISOString(),
          candidateStartTime: candidate.startTime.toISOString(),
          candidateEndTime: candidate.endTime.toISOString(),
          detail: `Coach is already booked for "${existing.title}" during this time slot.`,
        });
      }

      if (candidateGround === normalizeGroundName(existing.groundName)) {
        conflicts.push({
          type: "GROUND",
          existingSessionId: existing.id,
          existingTitle: existing.title,
          startTime: existing.startTime.toISOString(),
          endTime: existing.endTime.toISOString(),
          candidateStartTime: candidate.startTime.toISOString(),
          candidateEndTime: candidate.endTime.toISOString(),
          detail: `Ground "${existing.groundName}" is already reserved for "${existing.title}".`,
        });
      }

      if (candidate.teamId === existing.teamId) {
        conflicts.push({
          type: "TEAM",
          existingSessionId: existing.id,
          existingTitle: existing.title,
          startTime: existing.startTime.toISOString(),
          endTime: existing.endTime.toISOString(),
          candidateStartTime: candidate.startTime.toISOString(),
          candidateEndTime: candidate.endTime.toISOString(),
          detail: `Team already has "${existing.title}" scheduled in this time window.`,
        });
      }
    }
  }

  return conflicts;
}
