import { SessionStatus } from "@prisma/client";
import prisma from "./prisma";
import {
  createTrainingSessionsWithConflictCheck,
  ScheduleConflictError,
  updateTrainingSessionWithConflictCheck,
} from "./scheduling-service";

export type ScheduleIntentAction = "CREATE" | "RESCHEDULE" | "CANCEL";

export interface ParsedScheduleCommand {
  action: ScheduleIntentAction;
  teamQuery?: string;
  sessionTitle?: string;
  groundName?: string;
  coachQuery?: string;
  targetDateISO?: string;
  durationMinutes: number;
  notes?: string;
  confidence: "llm" | "rule-based";
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function resolveDateAndTime(command: string, now: Date = new Date()): {
  date: Date;
  durationMinutes: number;
} {
  const lower = command.toLowerCase();
  const base = new Date(now);
  base.setSeconds(0, 0);

  let foundDate = false;

  // Check explicit YYYY-MM-DD
  const isoMatch = lower.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    base.setFullYear(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    foundDate = true;
  } else if (/\btomorrow\b/.test(lower)) {
    base.setDate(base.getDate() + 1);
    foundDate = true;
  } else if (/\btoday\b/.test(lower)) {
    foundDate = true;
  } else {
    for (const [dayName, dayIndex] of Object.entries(WEEKDAYS)) {
      const regex = new RegExp(`\\b${dayName}\\b`, "i");
      if (regex.test(lower)) {
        const currentDay = base.getDay();
        let diff = (dayIndex - currentDay + 7) % 7;
        if (diff === 0 && /\bnext\b/.test(lower)) {
          diff = 7;
        } else if (diff === 0) {
          diff = 7;
        }
        base.setDate(base.getDate() + diff);
        foundDate = true;
        break;
      }
    }
  }

  if (!foundDate) {
    base.setDate(base.getDate() + 1);
  }

  // Parse time like "5 PM", "5:30 pm", "17:00"
  let hour = 17;
  let minute = 0;

  const ampmMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (ampmMatch) {
    hour = Number(ampmMatch[1]);
    minute = ampmMatch[2] ? Number(ampmMatch[2]) : 0;
    const period = ampmMatch[3];
    if (period === "pm" && hour < 12) hour += 12;
    if (period === "am" && hour === 12) hour = 0;
  } else {
    const milMatch = lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (milMatch) {
      hour = Number(milMatch[1]);
      minute = Number(milMatch[2]);
    }
  }

  base.setHours(hour, minute, 0, 0);

  // Duration e.g. "for 2 hours", "90 mins"
  let durationMinutes = 90;
  const hourDur = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:hour|hours|hr|hrs)\b/);
  const minDur = lower.match(/\b(\d+)\s*(?:minute|minutes|min|mins)\b/);
  if (hourDur) {
    durationMinutes = Math.round(Number(hourDur[1]) * 60);
  } else if (minDur) {
    durationMinutes = Number(minDur[1]);
  }

  return { date: base, durationMinutes };
}

export function parseScheduleCommandRuleBased(
  command: string,
  teams: Array<{ id: string; name: string; sport: string }>,
  now: Date = new Date()
): ParsedScheduleCommand {
  const lower = command.toLowerCase();

  let action: ScheduleIntentAction = "CREATE";
  if (/\b(cancel|delete|remove|call off)\b/.test(lower)) {
    action = "CANCEL";
  } else if (/\b(move|reschedule|shift|change|postpone|push)\b/.test(lower)) {
    action = "RESCHEDULE";
  }

  // Match team by full name, or sport + age token
  let matchedTeam = teams.find((t) => lower.includes(t.name.toLowerCase()));
  if (!matchedTeam) {
    matchedTeam = teams.find((t) => {
      const sportMatch = lower.includes(t.sport.toLowerCase());
      const tokens = t.name.toLowerCase().split(/\s+/);
      const tokenMatch = tokens.some((tok) => tok.length > 2 && lower.includes(tok));
      return sportMatch || tokenMatch;
    });
  }

  // Extract ground name
  let groundName: string | undefined;
  const groundPatterns = [
    /\bon\s+(pitch\s+[a-z0-9]+|main\s+court|training\s+court\s*\d*|clay\s+court\s*\d*|fitness[^,]*)/i,
    /\bat\s+(pitch\s+[a-z0-9]+|main\s+court|training\s+court\s*\d*|clay\s+court\s*\d*)/i,
  ];
  for (const pat of groundPatterns) {
    const m = command.match(pat);
    if (m) {
      groundName = m[1].trim();
      break;
    }
  }

  const { date, durationMinutes } = resolveDateAndTime(command, now);

  return {
    action,
    teamQuery: matchedTeam?.name,
    sessionTitle: matchedTeam ? `${matchedTeam.name} Practice` : "Team Practice",
    groundName,
    targetDateISO: date.toISOString(),
    durationMinutes,
    confidence: "rule-based",
  };
}

async function parseWithLLMIfAvailable(
  command: string,
  teams: Array<{ id: string; name: string; sport: string }>,
  now: Date
): Promise<ParsedScheduleCommand | null> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openAiKey) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are a sports club scheduling command parser. Current ISO time: ${now.toISOString()}.
Available teams: ${teams.map((t) => `${t.name} (${t.sport})`).join(", ")}.
Return strict JSON with keys:
- action: "CREATE" | "RESCHEDULE" | "CANCEL"
- teamQuery: string (matching one of the available team names if possible)
- sessionTitle: string
- groundName: string (optional)
- targetDateISO: ISO-8601 date-time string for the session start
- durationMinutes: number (default 90)`,
          },
          { role: "user", content: command },
        ],
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    return {
      action: parsed.action || "CREATE",
      teamQuery: parsed.teamQuery,
      sessionTitle: parsed.sessionTitle,
      groundName: parsed.groundName,
      targetDateISO: parsed.targetDateISO,
      durationMinutes: Number(parsed.durationMinutes) || 90,
      confidence: "llm",
    };
  } catch {
    return null;
  }
}

export async function executeSmartScheduleCommand(params: {
  command: string;
  actorUserId: string;
  dryRun?: boolean;
}) {
  const now = new Date();
  const teams = await prisma.team.findMany({
    include: { coach: { select: { id: true, name: true } } },
  });

  if (teams.length === 0) {
    return {
      ok: false as const,
      status: 400,
      message: "No teams exist yet. Create a team before using the scheduling assistant.",
    };
  }

  const llmParsed = await parseWithLLMIfAvailable(params.command, teams, now);
  const parsed =
    llmParsed ?? parseScheduleCommandRuleBased(params.command, teams, now);

  const matchedTeam =
    teams.find(
      (t) =>
        parsed.teamQuery &&
        t.name.toLowerCase() === parsed.teamQuery.toLowerCase()
    ) ||
    teams.find(
      (t) =>
        parsed.teamQuery &&
        t.name.toLowerCase().includes(parsed.teamQuery.toLowerCase())
    ) ||
    teams.find((t) =>
      params.command.toLowerCase().includes(t.sport.toLowerCase())
    );

  if (!matchedTeam) {
    return {
      ok: false as const,
      status: 422,
      message: `Could not identify which team to schedule. Available teams: ${teams
        .map((t) => t.name)
        .join(", ")}.`,
      parsed,
    };
  }

  const startTime = parsed.targetDateISO
    ? new Date(parsed.targetDateISO)
    : new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const endTime = new Date(
    startTime.getTime() + (parsed.durationMinutes || 90) * 60 * 1000
  );

  if (parsed.action === "RESCHEDULE") {
    const existingSession = await prisma.trainingSession.findFirst({
      where: {
        teamId: matchedTeam.id,
        status: SessionStatus.SCHEDULED,
        startTime: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      },
      orderBy: { startTime: "asc" },
    });

    if (!existingSession) {
      return {
        ok: false as const,
        status: 404,
        message: `No upcoming scheduled training session found for ${matchedTeam.name} to reschedule.`,
        parsed,
      };
    }

    const durationMs =
      existingSession.endTime.getTime() - existingSession.startTime.getTime();
    const updatedEnd = new Date(startTime.getTime() + durationMs);

    if (params.dryRun) {
      return {
        ok: true as const,
        dryRun: true,
        action: "RESCHEDULE" as const,
        parsed,
        preview: {
          sessionId: existingSession.id,
          title: existingSession.title,
          teamName: matchedTeam.name,
          groundName: parsed.groundName || existingSession.groundName,
          from: existingSession.startTime.toISOString(),
          toStart: startTime.toISOString(),
          toEnd: updatedEnd.toISOString(),
        },
        message: `Preview: Move "${existingSession.title}" (${matchedTeam.name}) to ${startTime.toLocaleString()} on ${parsed.groundName || existingSession.groundName}.`,
      };
    }

    try {
      const updated = await updateTrainingSessionWithConflictCheck(
        existingSession.id,
        {
          startTime,
          endTime: updatedEnd,
          groundName: parsed.groundName || existingSession.groundName,
        }
      );

      return {
        ok: true as const,
        action: "RESCHEDULE" as const,
        parsed,
        session: updated,
        message: `Rescheduled "${existingSession.title}" for ${matchedTeam.name} to ${startTime.toLocaleString()} (${updated?.groundName}).`,
      };
    } catch (err) {
      if (err instanceof ScheduleConflictError) {
        return {
          ok: false as const,
          status: 409,
          message: err.message,
          conflicts: err.conflicts,
          parsed,
        };
      }
      throw err;
    }
  }

  if (parsed.action === "CANCEL") {
    const existingSession = await prisma.trainingSession.findFirst({
      where: {
        teamId: matchedTeam.id,
        status: SessionStatus.SCHEDULED,
        startTime: { gte: now },
      },
      orderBy: { startTime: "asc" },
    });

    if (!existingSession) {
      return {
        ok: false as const,
        status: 404,
        message: `No upcoming scheduled session found for ${matchedTeam.name} to cancel.`,
        parsed,
      };
    }

    if (params.dryRun) {
      return {
        ok: true as const,
        dryRun: true,
        action: "CANCEL" as const,
        parsed,
        message: `Preview: Cancel "${existingSession.title}" (${matchedTeam.name}) on ${existingSession.startTime.toLocaleString()}.`,
      };
    }

    const cancelled = await updateTrainingSessionWithConflictCheck(
      existingSession.id,
      { status: SessionStatus.CANCELLED }
    );

    return {
      ok: true as const,
      action: "CANCEL" as const,
      parsed,
      session: cancelled,
      message: `Cancelled "${existingSession.title}" for ${matchedTeam.name}.`,
    };
  }

  // CREATE
  const defaultGroundBySport: Record<string, string> = {
    Football: "Pitch A",
    Basketball: "Main Court",
    Tennis: "Clay Court 1",
  };
  const groundName =
    parsed.groundName || defaultGroundBySport[matchedTeam.sport] || "Pitch A";
  const title = parsed.sessionTitle || `${matchedTeam.name} Practice`;

  if (params.dryRun) {
    return {
      ok: true as const,
      dryRun: true,
      action: "CREATE" as const,
      parsed,
      message: `Preview: Schedule "${title}" on ${groundName} at ${startTime.toLocaleString()} with Coach ${matchedTeam.coach.name}.`,
    };
  }

  try {
    const created = await createTrainingSessionsWithConflictCheck({
      title,
      teamId: matchedTeam.id,
      coachId: matchedTeam.coachId || params.actorUserId,
      groundName,
      startTime,
      endTime,
      notes: `Created via Smart Scheduling Assistant: "${params.command}"`,
    });

    return {
      ok: true as const,
      action: "CREATE" as const,
      parsed,
      session: created[0],
      message: `Scheduled "${title}" for ${matchedTeam.name} on ${groundName} at ${startTime.toLocaleString()}.`,
    };
  } catch (err) {
    if (err instanceof ScheduleConflictError) {
      return {
        ok: false as const,
        status: 409,
        message: err.message,
        conflicts: err.conflicts,
        parsed,
      };
    }
    throw err;
  }
}
