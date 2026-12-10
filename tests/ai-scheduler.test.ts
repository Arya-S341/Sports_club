import { describe, expect, it } from "vitest";
import { parseScheduleCommandRuleBased } from "@/lib/ai-scheduler";

describe("Smart Scheduling Assistant NLP parser", () => {
  const teams = [
    { id: "t1", name: "U-19 Football", sport: "Football" },
    { id: "t2", name: "Senior Basketball", sport: "Basketball" },
    { id: "t3", name: "U-16 Tennis", sport: "Tennis" },
  ];

  // Fixed reference: Wednesday, Dec 9, 2026 10:00 AM local
  const refNow = new Date(2026, 11, 9, 10, 0, 0, 0);

  it("parses reschedule command with weekday and PM time", () => {
    const parsed = parseScheduleCommandRuleBased(
      "Move U-19 football practice to Thursday at 5 PM",
      teams,
      refNow
    );

    expect(parsed.action).toBe("RESCHEDULE");
    expect(parsed.teamQuery).toBe("U-19 Football");
    const target = new Date(parsed.targetDateISO!);
    expect(target.getDay()).toBe(4); // Thursday
    expect(target.getHours()).toBe(17);
    expect(target.getMinutes()).toBe(0);
  });

  it("parses create command with ground and duration", () => {
    const parsed = parseScheduleCommandRuleBased(
      "Schedule Senior Basketball on Main Court tomorrow at 6:30 PM for 2 hours",
      teams,
      refNow
    );

    expect(parsed.action).toBe("CREATE");
    expect(parsed.teamQuery).toBe("Senior Basketball");
    expect(parsed.groundName).toBe("Main Court");
    expect(parsed.durationMinutes).toBe(120);
    const target = new Date(parsed.targetDateISO!);
    expect(target.getDate()).toBe(10);
    expect(target.getHours()).toBe(18);
    expect(target.getMinutes()).toBe(30);
  });

  it("parses cancel command", () => {
    const parsed = parseScheduleCommandRuleBased(
      "Cancel U-16 Tennis practice on Friday",
      teams,
      refNow
    );

    expect(parsed.action).toBe("CANCEL");
    expect(parsed.teamQuery).toBe("U-16 Tennis");
  });
});
