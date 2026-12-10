"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, MessageSquare, Send, Pin, Plus } from "lucide-react";
import {
  AnnouncementItem,
  AnnouncementPriority,
  ChatMessageItem,
  TeamSummary,
  UserProfile,
} from "@/types/club";

interface CommsViewProps {
  user: UserProfile;
  teams: TeamSummary[];
  announcements: AnnouncementItem[];
  onRefresh: () => Promise<void>;
}

export function CommsView({
  user,
  teams,
  announcements,
  onRefresh,
}: CommsViewProps) {
  const canPostAnnouncement = user.role === "ADMIN" || user.role === "COACH";

  // Accessible teams for chat
  const accessibleTeams =
    user.role === "ADMIN" || user.role === "COACH"
      ? teams
      : teams.filter((t) =>
          user.teamMemberships?.some((tm) => tm.team.id === t.id)
        );

  const [activeTeamId, setActiveTeamId] = useState<string>(
    accessibleTeams[0]?.id || ""
  );
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);

  // Announcement composer
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [annPriority, setAnnPriority] =
    useState<AnnouncementPriority>("NORMAL");
  const [annPinned, setAnnPinned] = useState(false);

  async function loadMessages(teamId: string) {
    if (!teamId) return;
    try {
      const res = await fetch(`/api/messages?teamId=${encodeURIComponent(teamId)}`);
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages || []);
        setChatError(null);
      } else {
        setMessages([]);
        setChatError(data.error || "Unable to load channel");
      }
    } catch {
      setChatError("Network error loading messages");
    }
  }

  useEffect(() => {
    if (!activeTeamId) return;
    loadMessages(activeTeamId);
    const interval = setInterval(() => loadMessages(activeTeamId), 4000);
    return () => clearInterval(interval);
  }, [activeTeamId]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim() || !activeTeamId) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: activeTeamId, content: chatInput }),
    });
    if (res.ok) {
      setChatInput("");
      await loadMessages(activeTeamId);
    }
  }

  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: annTitle,
        content: annContent,
        priority: annPriority,
        pinned: annPinned,
      }),
    });
    if (res.ok) {
      setAnnTitle("");
      setAnnContent("");
      setAnnPinned(false);
      setShowAnnouncementForm(false);
      await onRefresh();
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Announcements Board */}
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amber-500" />
            Announcements Board
          </h2>
          {canPostAnnouncement && (
            <button
              type="button"
              onClick={() => setShowAnnouncementForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Post
            </button>
          )}
        </div>

        {showAnnouncementForm && (
          <form
            onSubmit={handlePostAnnouncement}
            className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm space-y-3"
          >
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <textarea
              rows={3}
              required
              value={annContent}
              onChange={(e) => setAnnContent(e.target.value)}
              placeholder="Write club-wide update..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={annPriority}
                onChange={(e) =>
                  setAnnPriority(e.target.value as AnnouncementPriority)
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="NORMAL">Normal</option>
                <option value="IMPORTANT">Important</option>
                <option value="URGENT">Urgent</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                />
                Pin
              </label>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                Publish
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {a.pinned && <Pin className="w-3.5 h-3.5 text-emerald-600" />}
                  <h3 className="text-sm font-bold text-slate-900">
                    {a.title}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    a.priority === "URGENT"
                      ? "bg-rose-100 text-rose-700"
                      : a.priority === "IMPORTANT"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {a.priority}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {a.content}
              </p>
              <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                <span>
                  By {a.author.name} ({a.author.role})
                </span>
                <span>{new Date(a.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Team Chat Channels */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[580px] overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold">Team Chat Channels</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {accessibleTeams.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTeamId(t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  activeTeamId === t.id
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                # {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {!activeTeamId ? (
            <div className="text-xs text-slate-600 bg-white p-4 rounded-xl border border-slate-200 text-center my-8">
              You are not assigned to any team channel yet. Ask an Admin or Coach
              to assign you to a squad in the Directory.
            </div>
          ) : chatError ? (
            <div className="text-xs text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200">
              {chatError}
            </div>
          ) : messages.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-10">
              No messages in this team channel yet. Say hello!
            </div>
          ) : (
            messages.map((msg) => {
              const mine = msg.senderId === user.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    mine ? "items-end" : "items-start"
                  }`}
                >
                  <div className="text-[11px] text-slate-500 mb-0.5 px-1">
                    {msg.sender.name}{" "}
                    <span className="text-[10px] text-emerald-700 font-semibold">
                      ({msg.sender.role})
                    </span>
                  </div>
                  <div
                    className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      mine
                        ? "bg-emerald-600 text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleSendMessage}
          className="p-3 bg-white border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Message your squad..."
            disabled={!activeTeamId || Boolean(chatError)}
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || !activeTeamId}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
