"use client";

import React, { useState } from "react";
import {
  Trophy,
  Plus,
  MapPin,
  Calendar,
  Users,
  Check,
  HelpCircle,
  X,
} from "lucide-react";
import {
  EventItem,
  EventType,
  RSVPStatus,
  TeamSummary,
  UserProfile,
} from "@/types/club";

interface EventsViewProps {
  user: UserProfile;
  events: EventItem[];
  teams: TeamSummary[];
  onRefresh: () => Promise<void>;
}

export function EventsView({
  user,
  events,
  teams,
  onRefresh,
}: EventsViewProps) {
  const canManage = user.role === "ADMIN" || user.role === "COACH";
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEventForAttendees, setSelectedEventForAttendees] =
    useState<EventItem | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [type, setType] = useState<EventType>("MATCH");
  const [teamId, setTeamId] = useState<string>("");
  const [location, setLocation] = useState("");
  const [opponent, setOpponent] = useState("");
  const [dateStr, setDateStr] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [startHour, setStartHour] = useState("15:00");
  const [endHour, setEndHour] = useState("17:00");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = events.filter(
    (e) => typeFilter === "ALL" || e.type === typeFilter
  );

  async function handleRsvp(eventId: string, status: RSVPStatus) {
    const res = await fetch(`/api/events/${eventId}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await onRefresh();
    }
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const startTime = new Date(`${dateStr}T${startHour}:00`).toISOString();
      const endTime = new Date(`${dateStr}T${endHour}:00`).toISOString();

      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          teamId: teamId || null,
          location,
          opponent: opponent || null,
          startTime,
          endTime,
          description: description || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create event");
        return;
      }
      setCreateOpen(false);
      setTitle("");
      setLocation("");
      setOpponent("");
      setDescription("");
      await onRefresh();
    } catch {
      setError("Network error creating event.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-6 h-6 text-emerald-600" />
            Matches, Tournaments & Club Events
          </h1>
          <p className="text-sm text-slate-500">
            RSVP to upcoming fixtures and track live squad headcounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Types</option>
            <option value="MATCH">Matches</option>
            <option value="TOURNAMENT">Tournaments</option>
            <option value="CLUB_EVENT">Club Events</option>
          </select>

          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Create Event
            </button>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((ev) => {
          const totalResponses =
            ev.headcount.going + ev.headcount.maybe + ev.headcount.notGoing;
          const goingPct =
            totalResponses > 0
              ? Math.round((ev.headcount.going / totalResponses) * 100)
              : 0;

          return (
            <div
              key={ev.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      ev.type === "MATCH"
                        ? "bg-emerald-100 text-emerald-800"
                        : ev.type === "TOURNAMENT"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {ev.type.replace("_", " ")}
                  </span>
                  {ev.team && (
                    <span className="text-xs font-semibold text-slate-600">
                      {ev.team.name}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900">
                  {ev.title}
                </h3>

                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {new Date(ev.startTime).toLocaleString([], {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {ev.location}
                    {ev.opponent ? ` · vs ${ev.opponent}` : ""}
                  </div>
                </div>

                {ev.description && (
                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                    {ev.description}
                  </p>
                )}
              </div>

              {/* Live Headcount */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-emerald-600" />
                      Live Headcount: {ev.headcount.going} Going &middot;{" "}
                      {ev.headcount.maybe} Maybe &middot;{" "}
                      {ev.headcount.notGoing} Out
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setSelectedEventForAttendees(ev)}
                        className="text-emerald-600 hover:underline font-semibold"
                      >
                        Roster ({ev.rsvps.length})
                      </button>
                    )}
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${goingPct}%` }}
                    />
                  </div>
                </div>

                {/* RSVP Controls */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id, "GOING")}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 border transition ${
                      ev.myRsvpStatus === "GOING"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-slate-200 hover:border-emerald-400 text-slate-700"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" /> Going
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id, "MAYBE")}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 border transition ${
                      ev.myRsvpStatus === "MAYBE"
                        ? "bg-amber-500 border-amber-500 text-white"
                        : "bg-white border-slate-200 hover:border-amber-400 text-slate-700"
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" /> Maybe
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRsvp(ev.id, "NOT_GOING")}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 border transition ${
                      ev.myRsvpStatus === "NOT_GOING"
                        ? "bg-rose-600 border-rose-600 text-white"
                        : "bg-white border-slate-200 hover:border-rose-400 text-slate-700"
                    }`}
                  >
                    <X className="w-3.5 h-3.5" /> Not Going
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Event Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Create Club Event / Match</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Regional Cup Semifinal"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as EventType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="MATCH">Match</option>
                    <option value="TOURNAMENT">Tournament</option>
                    <option value="CLUB_EVENT">Club Event</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Team (Optional)
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Club-Wide</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Apex Stadium - Pitch A"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Opponent (Optional)
                  </label>
                  <input
                    type="text"
                    value={opponent}
                    onChange={(e) => setOpponent(e.target.value)}
                    placeholder="Westside United"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Start
                  </label>
                  <input
                    type="time"
                    required
                    value={startHour}
                    onChange={(e) => setStartHour(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    End
                  </label>
                  <input
                    type="time"
                    required
                    value={endHour}
                    onChange={(e) => setEndHour(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  {saving ? "Publishing..." : "Publish Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendees Modal */}
      {selectedEventForAttendees && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm truncate pr-4">
                RSVPs: {selectedEventForAttendees.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedEventForAttendees(null)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[380px] overflow-y-auto space-y-2">
              {selectedEventForAttendees.rsvps.length === 0 ? (
                <p className="text-xs text-slate-500">No RSVPs recorded yet.</p>
              ) : (
                selectedEventForAttendees.rsvps.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {r.user.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.user.email}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        r.status === "GOING"
                          ? "bg-emerald-100 text-emerald-700"
                          : r.status === "MAYBE"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {r.status.replace("_", " ")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
