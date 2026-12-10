"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  Plus,
  AlertTriangle,
  X,
  Clock,
  MapPin,
  Repeat,
  Ban,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  RecurrenceRule,
  TeamSummary,
  TrainingSessionItem,
  UserProfile,
} from "@/types/club";

interface CalendarViewProps {
  user: UserProfile;
  sessions: TrainingSessionItem[];
  teams: TeamSummary[];
  coaches: Array<{ id: string; name: string; email: string }>;
  onRefresh: () => Promise<void>;
}

const GROUNDS = [
  "Pitch A",
  "Pitch B",
  "Main Court",
  "Training Court 2",
  "Clay Court 1",
  "Clay Court 2",
];

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday start
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function CalendarView({
  user,
  sessions,
  teams,
  coaches,
  onRefresh,
}: CalendarViewProps) {
  const canManage = user.role === "ADMIN" || user.role === "COACH";
  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [teamFilter, setTeamFilter] = useState<string>("ALL");
  const [groundFilter, setGroundFilter] = useState<string>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] =
    useState<TrainingSessionItem | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [teamId, setTeamId] = useState(teams[0]?.id || "");
  const [coachId, setCoachId] = useState(coaches[0]?.id || user.id);
  const [groundName, setGroundName] = useState("Pitch A");
  const [dateStr, setDateStr] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [startHour, setStartHour] = useState("17:00");
  const [endHour, setEndHour] = useState("18:30");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>("WEEKLY");
  const [recurrenceEndDate, setRecurrenceEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [conflictErrors, setConflictErrors] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (teamFilter !== "ALL" && s.teamId !== teamFilter) return false;
      if (groundFilter !== "ALL" && s.groundName !== groundFilter) return false;
      return true;
    });
  }, [sessions, teamFilter, groundFilter]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  function openCreateModal() {
    setEditingSession(null);
    setTitle("");
    setTeamId(teams[0]?.id || "");
    setCoachId(teams[0]?.coachId || coaches[0]?.id || user.id);
    setGroundName("Pitch A");
    setDateStr(new Date().toISOString().slice(0, 10));
    setStartHour("17:00");
    setEndHour("18:30");
    setIsRecurring(false);
    setRecurrenceRule("WEEKLY");
    setRecurrenceEndDate("");
    setNotes("");
    setConflictErrors([]);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(session: TrainingSessionItem) {
    setEditingSession(session);
    setTitle(session.title);
    setTeamId(session.teamId);
    setCoachId(session.coachId);
    setGroundName(session.groundName);
    const st = new Date(session.startTime);
    const en = new Date(session.endTime);
    setDateStr(st.toISOString().slice(0, 10));
    setStartHour(st.toTimeString().slice(0, 5));
    setEndHour(en.toTimeString().slice(0, 5));
    setIsRecurring(session.isRecurring);
    setRecurrenceRule(session.recurrenceRule);
    setNotes(session.notes || "");
    setConflictErrors([]);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setConflictErrors([]);
    setFormError(null);

    const startTime = new Date(`${dateStr}T${startHour}:00`).toISOString();
    const endTime = new Date(`${dateStr}T${endHour}:00`).toISOString();

    try {
      const url = editingSession
        ? `/api/sessions/${editingSession.id}`
        : "/api/sessions";
      const method = editingSession ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        title,
        teamId,
        coachId,
        groundName,
        startTime,
        endTime,
        notes: notes || null,
      };

      if (!editingSession) {
        payload.isRecurring = isRecurring;
        payload.recurrenceRule = isRecurring ? recurrenceRule : "NONE";
        if (isRecurring && recurrenceEndDate) {
          payload.recurrenceEndDate = new Date(
            `${recurrenceEndDate}T23:59:59`
          ).toISOString();
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Unable to save training session");
        if (Array.isArray(data.conflicts)) {
          setConflictErrors(
            data.conflicts.map((c: { detail: string }) => c.detail)
          );
        }
        return;
      }

      setModalOpen(false);
      await onRefresh();
    } catch {
      setFormError("Network error saving session.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelSession(sessionId: string) {
    const res = await fetch(`/api/sessions/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      setModalOpen(false);
      await onRefresh();
    }
  }

  function shiftCursor(direction: -1 | 1) {
    const next = new Date(cursorDate);
    if (viewMode === "week") {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setMonth(next.getMonth() + direction);
    }
    setCursorDate(next);
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-emerald-600" />
            Training Calendar
          </h1>
          <p className="text-sm text-slate-500">
            Weekly & monthly facility schedules with automated coach and ground
            conflict prevention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={groundFilter}
            onChange={(e) => setGroundFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Grounds</option>
            {GROUNDS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === "week"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === "month"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Month
            </button>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" /> Schedule Session
            </button>
          )}
        </div>
      </div>

      {/* Navigation Header */}
      <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => shiftCursor(-1)}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-sm font-bold text-slate-900">
          {viewMode === "week"
            ? `Week of ${weekDays[0].toLocaleDateString([], {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}`
            : cursorDate.toLocaleDateString([], {
                month: "long",
                year: "numeric",
              })}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftCursor(1)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      {viewMode === "week" ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const key = day.toDateString();
            const daySessions = filteredSessions.filter(
              (s) => new Date(s.startTime).toDateString() === key
            );
            const isToday = key === new Date().toDateString();

            return (
              <div
                key={key}
                className={`rounded-2xl border p-3 min-h-[220px] flex flex-col ${
                  isToday
                    ? "bg-emerald-50/40 border-emerald-300"
                    : "bg-white border-slate-200"
                }`}
              >
                <div className="pb-2 mb-2 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase">
                    {day.toLocaleDateString([], { weekday: "short" })}
                  </span>
                  <span
                    className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                      isToday
                        ? "bg-emerald-600 text-white"
                        : "text-slate-800"
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>

                <div className="space-y-2 flex-1">
                  {daySessions.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic py-2">
                      No sessions
                    </div>
                  ) : (
                    daySessions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => canManage && openEditModal(s)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                          s.status === "CANCELLED"
                            ? "bg-slate-100 border-slate-200 opacity-60 line-through"
                            : "bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-200"
                        }`}
                      >
                        <div className="font-bold text-slate-900 truncate">
                          {s.title}
                        </div>
                        <div className="text-[11px] text-emerald-800 font-medium mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(s.startTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {s.groundName}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                          {s.team.name} &middot; {s.coach.name}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div
                key={d}
                className="py-2 text-center text-xs font-bold text-slate-600"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((day, idx) => {
              const key = day.toDateString();
              const daySessions = filteredSessions.filter(
                (s) => new Date(s.startTime).toDateString() === key
              );
              const inMonth = day.getMonth() === cursorDate.getMonth();

              return (
                <div
                  key={idx}
                  className={`min-h-[100px] p-2 border-b border-r border-slate-100 ${
                    inMonth ? "bg-white" : "bg-slate-50/70 text-slate-400"
                  }`}
                >
                  <div className="text-xs font-bold mb-1">{day.getDate()}</div>
                  <div className="space-y-1">
                    {daySessions.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => canManage && openEditModal(s)}
                        className="w-full text-left px-1.5 py-1 rounded bg-emerald-100/80 hover:bg-emerald-200 text-[10px] font-semibold text-emerald-950 truncate block"
                      >
                        {new Date(s.startTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        {s.team.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal for Create / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingSession
                  ? "Edit Training Session"
                  : "Schedule Training Session"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSession} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Session Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="U-19 Tactical Pressing"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Team
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Coach
                  </label>
                  <select
                    value={coachId}
                    onChange={(e) => setCoachId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {coaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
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
                  Ground / Facility
                </label>
                <select
                  value={groundName}
                  onChange={(e) => setGroundName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {GROUNDS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              {!editingSession && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    <Repeat className="w-3.5 h-3.5 text-emerald-600" />
                    Recurring training series
                  </label>
                  {isRecurring && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <select
                        value={recurrenceRule}
                        onChange={(e) =>
                          setRecurrenceRule(e.target.value as RecurrenceRule)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        <option value="WEEKLY">Weekly</option>
                        <option value="BIWEEKLY">Biweekly</option>
                      </select>
                      <input
                        type="date"
                        value={recurrenceEndDate}
                        onChange={(e) => setRecurrenceEndDate(e.target.value)}
                        placeholder="End date"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Equipment, drills, arrival instructions..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {(formError || conflictErrors.length > 0) && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    {formError}
                  </div>
                  {conflictErrors.map((err, i) => (
                    <div key={i} className="pl-5">
                      &bull; {err}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                {editingSession && editingSession.status !== "CANCELLED" ? (
                  <button
                    type="button"
                    onClick={() => handleCancelSession(editingSession.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                  >
                    <Ban className="w-3.5 h-3.5" /> Cancel Session
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {submitting ? "Checking conflicts..." : "Save Session"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
