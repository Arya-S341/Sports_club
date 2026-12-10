import { SessionStatus } from "@prisma/client";
import prisma from "./prisma";
import { CLUB_KNOWLEDGE_BASE } from "./club-knowledge";

export interface FaqResponse {
  answer: string;
  sources: string[];
  mode: "llm-rag" | "deterministic-rag";
}

export async function answerClubFaq(question: string): Promise<FaqResponse> {
  const now = new Date();

  const [upcomingEvents, upcomingSessions, teams, announcements] =
    await Promise.all([
      prisma.event.findMany({
        where: { startTime: { gte: now } },
        orderBy: { startTime: "asc" },
        take: 6,
        include: { team: { select: { name: true } } },
      }),
      prisma.trainingSession.findMany({
        where: {
          status: SessionStatus.SCHEDULED,
          startTime: { gte: now },
        },
        orderBy: { startTime: "asc" },
        take: 8,
        include: {
          team: { select: { name: true, sport: true } },
          coach: { select: { name: true } },
        },
      }),
      prisma.team.findMany({
        include: {
          coach: { select: { name: true } },
          _count: { select: { members: true } },
        },
      }),
      prisma.announcement.findMany({
        orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
        take: 4,
      }),
    ]);

  const contextLines: string[] = [
    "UPCOMING EVENTS:",
    ...upcomingEvents.map(
      (e) =>
        `- ${e.title} (${e.type}) at ${e.location} on ${e.startTime.toLocaleString()}${
          e.team ? ` [${e.team.name}]` : ""
        }`
    ),
    "",
    "UPCOMING TRAINING SESSIONS:",
    ...upcomingSessions.map(
      (s) =>
        `- ${s.title} (${s.team.name}) on ${s.groundName} at ${s.startTime.toLocaleString()} with Coach ${s.coach.name}`
    ),
    "",
    "TEAMS:",
    ...teams.map(
      (t) =>
        `- ${t.name} (${t.sport}, ${t.ageGroup}) coached by ${t.coach.name}, ${t._count.members} players`
    ),
    "",
    "RECENT ANNOUNCEMENTS:",
    ...announcements.map((a) => `- [${a.priority}] ${a.title}: ${a.content}`),
    "",
    "CLUB RULES & POLICIES:",
    ...CLUB_KNOWLEDGE_BASE.map((k) => `- ${k.topic}: ${k.answer}`),
  ];

  const contextText = contextLines.join("\n");

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content: `You are the Apex Sports Club FAQ Assistant. Answer the member's question concisely and accurately using ONLY the live club context below.\n\n${contextText}`,
            },
            { role: "user", content: question },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) {
          return {
            answer: text,
            sources: ["Live Club Database", "Club Rules & Policies"],
            mode: "llm-rag",
          };
        }
      }
    } catch {
      // Fallback to deterministic RAG below
    }
  }

  // Deterministic RAG synthesis
  const lower = question.toLowerCase();
  const sources: string[] = [];
  const parts: string[] = [];

  if (/\b(match|tournament|event|game|gala|cup|rsvp)\b/.test(lower)) {
    sources.push("Upcoming Events");
    if (upcomingEvents.length === 0) {
      parts.push("There are currently no upcoming events on the calendar.");
    } else {
      parts.push(
        "Upcoming club events & matches:\n" +
          upcomingEvents
            .slice(0, 4)
            .map(
              (e) =>
                `• ${e.title} (${e.type.replace("_", " ")}) — ${e.startTime.toLocaleString()} at ${e.location}`
            )
            .join("\n")
      );
    }
  }

  if (/\b(train|training|practice|session|schedule|pitch|court|when|football|basketball|tennis)\b/.test(lower)) {
    sources.push("Training Schedule");
    const filtered = upcomingSessions.filter((s) => {
      if (lower.includes("football")) return s.team.sport.toLowerCase() === "football";
      if (lower.includes("basketball")) return s.team.sport.toLowerCase() === "basketball";
      if (lower.includes("tennis")) return s.team.sport.toLowerCase() === "tennis";
      return true;
    });

    const list = (filtered.length > 0 ? filtered : upcomingSessions).slice(0, 4);
    if (list.length > 0) {
      parts.push(
        "Next training sessions:\n" +
          list
            .map(
              (s) =>
                `• ${s.title} (${s.team.name}) — ${s.startTime.toLocaleString()} on ${s.groundName} (Coach ${s.coach.name})`
            )
            .join("\n")
      );
    }
  }

  if (/\b(team|coach|roster|squad|who)\b/.test(lower)) {
    sources.push("Club Teams");
    parts.push(
      "Active club teams:\n" +
        teams
          .map(
            (t) =>
              `• ${t.name} (${t.sport}, ${t.ageGroup}) — Coach ${t.coach.name} (${t._count.members} members)`
          )
          .join("\n")
    );
  }

  if (/\b(announcement|news|notice|update)\b/.test(lower)) {
    sources.push("Announcements Board");
    parts.push(
      "Latest announcements:\n" +
        announcements
          .slice(0, 3)
          .map((a) => `• [${a.priority}] ${a.title}: ${a.content}`)
          .join("\n")
    );
  }

  // Match knowledge base policies
  const matchedPolicies = CLUB_KNOWLEDGE_BASE.filter((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );
  if (matchedPolicies.length > 0) {
    sources.push("Club Rules & Policies");
    parts.push(
      matchedPolicies.map((p) => `${p.topic}: ${p.answer}`).join("\n\n")
    );
  }

  if (parts.length === 0) {
    sources.push("Live Club Overview", "Club Rules & Policies");
    const nextEvent = upcomingEvents[0];
    const nextSession = upcomingSessions[0];
    parts.push(
      `Here is a quick snapshot of Apex Sports Club:\n` +
        (nextSession
          ? `• Next training: ${nextSession.title} on ${nextSession.groundName} at ${nextSession.startTime.toLocaleString()}\n`
          : "") +
        (nextEvent
          ? `• Next event: ${nextEvent.title} at ${nextEvent.location} on ${nextEvent.startTime.toLocaleString()}\n`
          : "") +
        `• Facilities open daily 6:00 AM – 9:30 PM. Ask me about upcoming matches, training times, teams, equipment rules, or RSVP policies!`
    );
  }

  return {
    answer: parts.join("\n\n"),
    sources: Array.from(new Set(sources)),
    mode: "deterministic-rag",
  };
}
