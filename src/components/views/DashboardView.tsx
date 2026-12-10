"use client";

import React, { useState } from "react";
import {
  Calendar,
  Sparkles,
  Users,
  Trophy,
  Megaphone,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Send,
  BellRing,
} from "lucide-react";
import {
  AnnouncementItem,
  EventItem,
  TeamSummary,
  TrainingSessionItem,
  UserProfile,
} from "@/types/club";

interface DashboardViewProps {
  user: UserProfile;
  sessions: TrainingSessionItem[];
  events: EventItem[];
  teams: TeamSummary[];
  announcements: AnnouncementItem[];
  onRefresh: () => Promise<void>;
  onNavigate: (tab: "calendar" | "events" | "directory" | "comms") => void;
}

export function DashboardView({
  user,
  sessions,
  events,
  teams,
  announcements,
  onRefresh,
  onNavigate,
}: DashboardViewProps) {
  const [aiCommand, setAiCommand] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    ok: boolean;
    message: string;
    conflicts?: Array<{ detail: string }>;
  } | null>(null);
  const [cronResult, setCronResult] = useState<string | null>(null);
  const [cronLoading, setCronLoading] = useState(false);

  const canManage = user.role === "ADMIN" || user.role === "COACH";
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcomingSessions = sessions
    .filter((s) => s.status === "SCHEDULED" && new Date(s.startTime) >= now)
    .slice(0, 4);

  const upcomingEvents = events
    .filter((e) => new Date(e.startTime) >= now)
    .slice(0, 3);

  const within24hCount =
    sessions.filter(
      (s) =>
        s.status === "SCHEDULED" &&
        new Date(s.startTime) >= now &&
        new Date(s.startTime) <= next24h
    ).length +
    events.filter(
      (e) =>
        new Date(e.startTime) >= now && new Date(e.startTime) <= next24h
    ).length;

  async function handleSmartSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!aiCommand.trim() || aiLoading) return;
    setAiLoading(true);
    setAiFeedback(null);

    try {
      const res = await fetch("/api/ai/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: aiCommand }),
      });
      const data = await res.json();
      setAiFeedback({
        ok: res.ok && data.ok,
        message: data.message || data.error || "Command processed",
        conflicts: data.conflicts,
      });
      if (res.ok && data.ok) {
        setAiCommand("");
        await onRefresh();
      }
    } catch {
      setAiFeedback({
        ok: false,
        message: "Failed to reach Smart Scheduling Assistant.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function handleRunReminders() {
    setCronLoading(true);
    setCronResult(null);
    try {
      const res = await fetch("/api/cron/reminders", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setCronResult(
          `24h scan complete: ${data.sessionsFlagged} session(s), ${data.eventsFlagged} event(s) flagged; ${data.notificationsCreated} notification(s) sent.`
        );
        await onRefresh();
      } else {
        setCronResult(data.error || "Reminder check failed.");
      }
    } catch {
      setCronResult("Network error running reminder job.");
    } finally {
      setCronLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-500">
            Apex Sports Club operations overview &middot; Role:{" "}
            <span className="font-semibold text-emerald-700">{user.role}</span>
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunReminders}
              disabled={cronLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-700 shadow-sm transition"
            >
              <BellRing className="w-4 h-4 text-emerald-600" />
              {cronLoading ? "Scanning..." : "Run 24h Reminder Scan"}
            </button>
          </div>
        )}
      </div>

      {cronResult && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          {cronResult}
        </div>
      )}

      {/* Smart Scheduling Assistant (Coach / Admin only) */}
      {canManage && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-emerald-950 p-5 text-white shadow-lg">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold">
              AI Smart Scheduling Assistant
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Conflict-Protected
            </span>
          </div>
          <p className="text-xs text-slate-300 mb-3">
            Type a natural language command, e.g.{" "}
            <span className="text-emerald-300 font-medium">
              &ldquo;Move U-19 Football practice to Thursday at 5 PM&rdquo;
            </span>{" "}
            or{" "}
            <span className="text-emerald-300 font-medium">
              &ldquo;Schedule Senior Basketball on Main Court tomorrow at 6 PM&rdquo;
            </span>
          </p>
          <form onSubmit={handleSmartSchedule} className="flex gap-2">
            <input
              type="text"
              value={aiCommand}
              onChange={(e) => setAiCommand(e.target.value)}
              placeholder="Move U-19 football practice to Thursday at 5 PM..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiCommand.trim()}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {aiLoading ? "Applying..." : "Execute"}
            </button>
          </form>

          {aiFeedback && (
            <div
              className={`mt-3 p-3 rounded-xl text-xs border ${
                aiFeedback.ok
                  ? "bg-emerald-900/50 border-emerald-500/40 text-emerald-100"
                  : "bg-rose-900/50 border-rose-500/40 text-rose-100"
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                {aiFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                )}
                {aiFeedback.message}
              </div>
              {aiFeedback.conflicts && aiFeedback.conflicts.length > 0 && (
                <ul className="mt-1.5 list-disc list-inside space-y-0.5 text-rose-200">
                  {aiFeedback.conflicts.map((c, idx) => (
                    <li key={idx}>{c.detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("calendar")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-sm transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Scheduled Sessions</span>
            <Calendar className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {sessions.filter((s) => s.status === "SCHEDULED").length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Conflict-checked blocks
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("events")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-sm transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Upcoming Events</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {events.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Matches, tournaments & club
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("directory")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-sm transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Active Squads</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {teams.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Across club divisions
          </div>
        </button>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Next 24h Alerts</span>
            <Clock className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {within24hCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Sessions & events within 24h
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming Training */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              Next Training Sessions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Open Calendar &rarr;
            </button>
          </div>
          <div className="space-y-3">
            {upcomingSessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No upcoming training sessions scheduled.
              </p>
            ) : (
              upcomingSessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {s.title}
                      </span>
                      {s.isRecurring && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                          {s.recurrenceRule}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {s.team.name} &middot; {s.groundName} &middot; Coach{" "}
                      {s.coach.name}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shrink-0">
                    {new Date(s.startTime).toLocaleString([], {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Announcements & Events Preview */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-500" />
                Club Announcements
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("comms")}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                View All &rarr;
              </button>
            </div>
            <div className="space-y-2.5">
              {announcements.slice(0, 3).map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {a.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        a.priority === "URGENT"
                          ? "bg-rose-100 text-rose-700"
                          : a.priority === "IMPORTANT"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {a.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {a.content}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-600" />
                Next Events & RSVPs
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("events")}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                RSVP &rarr;
              </button>
            </div>
            <div className="space-y-2.5">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="text-xs font-bold text-slate-900">
                    {ev.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {new Date(ev.startTime).toLocaleDateString()} &middot;{" "}
                    {ev.location}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                      {ev.headcount.going} Going
                    </span>
                    {ev.myRsvpStatus && (
                      <span className="text-slate-600 font-medium">
                        You: {ev.myRsvpStatus.replace("_", " ")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
