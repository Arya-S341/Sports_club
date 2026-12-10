import { RecurrenceRule, SessionStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  detectConflicts,
  expandRecurringOccurrences,
  normalizeGroundName,
  rangesOverlap,
} from "@/lib/scheduling";

describe("Scheduling conflict & recurrence engine", () => {
  const baseDate = new Date("2026-12-15T17:00:00.000Z");
  const baseEnd = new Date("2026-12-15T18:30:00.000Z");

  const existing = [
    {
      id: "sess_1",
      title: "U-19 Tactical Session",
      teamId: "team_u19",
      coachId: "coach_marcus",
      groundName: "Pitch A",
      startTime: baseDate,
      endTime: baseEnd,
      status: SessionStatus.SCHEDULED,
    },
  ];

  it("normalizes ground names consistently", () => {
    expect(normalizeGroundName("  Pitch   A ")).toBe("pitch a");
  });

  it("allows adjacent non-overlapping sessions", () => {
    expect(
      rangesOverlap(
        new Date("2026-12-15T17:00:00.000Z"),
        new Date("2026-12-15T18:00:00.000Z"),
        new Date("2026-12-15T18:00:00.000Z"),
        new Date("2026-12-15T19:00:00.000Z")
      )
    ).toBe(false);

    const conflicts = detectConflicts(
      [
        {
          title: "Next Block",
          teamId: "team_u19",
          coachId: "coach_marcus",
          groundName: "Pitch A",
          startTime: baseEnd,
          endTime: new Date("2026-12-15T20:00:00.000Z"),
        },
      ],
      existing
    );
    expect(conflicts).toHaveLength(0);
  });

  it("flags coach double-booking across different grounds and teams", () => {
    const conflicts = detectConflicts(
      [
        {
          title: "Private Coaching",
          teamId: "team_other",
          coachId: "coach_marcus",
          groundName: "Pitch B",
          startTime: new Date("2026-12-15T17:30:00.000Z"),
          endTime: new Date("2026-12-15T19:00:00.000Z"),
        },
      ],
      existing
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe("COACH");
  });

  it("flags ground double-booking case-insensitively", () => {
    const conflicts = detectConflicts(
      [
        {
          title: "Reserve Squad",
          teamId: "team_other",
          coachId: "coach_elena",
          groundName: "  pitch   a ",
          startTime: new Date("2026-12-15T16:30:00.000Z"),
          endTime: new Date("2026-12-15T17:30:00.000Z"),
        },
      ],
      existing
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe("GROUND");
  });

  it("flags team double-booking even on a different pitch and coach", () => {
    const conflicts = detectConflicts(
      [
        {
          title: "Fitness Split",
          teamId: "team_u19",
          coachId: "coach_elena",
          groundName: "Pitch B",
          startTime: baseDate,
          endTime: baseEnd,
        },
      ],
      existing
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe("TEAM");
  });

  it("ignores CANCELLED sessions and respects excludeSessionId", () => {
    const cancelledExisting = [
      { ...existing[0], status: SessionStatus.CANCELLED },
    ];
    expect(
      detectConflicts(
        [
          {
            title: "Replacement",
            teamId: "team_u19",
            coachId: "coach_marcus",
            groundName: "Pitch A",
            startTime: baseDate,
            endTime: baseEnd,
          },
        ],
        cancelledExisting
      )
    ).toHaveLength(0);

    expect(
      detectConflicts(
        [
          {
            title: "Updated Self",
            teamId: "team_u19",
            coachId: "coach_marcus",
            groundName: "Pitch A",
            startTime: baseDate,
            endTime: baseEnd,
          },
        ],
        existing,
        "sess_1"
      )
    ).toHaveLength(0);
  });

  it("expands weekly recurring series and detects a conflict on week 2", () => {
    const occurrences = expandRecurringOccurrences({
      startTime: new Date("2026-12-08T17:00:00.000Z"),
      endTime: new Date("2026-12-08T18:30:00.000Z"),
      isRecurring: true,
      recurrenceRule: RecurrenceRule.WEEKLY,
      recurrenceEndDate: new Date("2026-12-22T23:59:59.000Z"),
    });

    expect(occurrences).toHaveLength(3);

    const conflicts = detectConflicts(
      occurrences.map((o) => ({
        title: "Weekly Series",
        teamId: "team_other",
        coachId: "coach_elena",
        groundName: "Pitch A",
        startTime: o.startTime,
        endTime: o.endTime,
      })),
      existing
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe("GROUND");
  });

  it("throws when endTime is not after startTime", () => {
    expect(() =>
      detectConflicts(
        [
          {
            title: "Invalid",
            teamId: "t1",
            coachId: "c1",
            groundName: "Pitch A",
            startTime: baseEnd,
            endTime: baseDate,
          },
        ],
        []
      )
    ).toThrow(/endTime/i);
  });
});
