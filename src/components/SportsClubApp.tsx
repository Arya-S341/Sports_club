"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Calendar,
  Trophy,
  Users,
  MessageSquare,
  Bell,
  LogOut,
  UserCog,
  X,
} from "lucide-react";
import {
  AnnouncementItem,
  EventItem,
  NotificationItem,
  TeamSummary,
  TrainingSessionItem,
  UserProfile,
} from "@/types/club";
import { AuthGate } from "./AuthGate";
import { FaqChatbotWidget } from "./FaqChatbotWidget";
import { DashboardView } from "./views/DashboardView";
import { CalendarView } from "./views/CalendarView";
import { EventsView } from "./views/EventsView";
import { DirectoryView } from "./views/DirectoryView";
import { CommsView } from "./views/CommsView";

type TabId = "dashboard" | "calendar" | "events" | "directory" | "comms";

export function SportsClubApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");

  const [sessions, setSessions] = useState<TrainingSessionItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

  // Profile modal
  const [profileOpen, setProfileOpen] = useState(false);
  const [profName, setProfName] = useState("");
  const [profSport, setProfSport] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profBio, setProfBio] = useState("");
  const [profEmergency, setProfEmergency] = useState("");

  const loadAllData = useCallback(async () => {
    try {
      const [sessRes, evRes, teamRes, memRes, annRes, notifRes] =
        await Promise.all([
          fetch("/api/sessions?includeCancelled=true"),
          fetch("/api/events"),
          fetch("/api/teams"),
          fetch("/api/members"),
          fetch("/api/announcements"),
          fetch("/api/notifications"),
        ]);

      if (sessRes.ok) {
        const d = await sessRes.json();
        setSessions(d.sessions || []);
      }
      if (evRes.ok) {
        const d = await evRes.json();
        setEvents(d.events || []);
      }
      if (teamRes.ok) {
        const d = await teamRes.json();
        setTeams(d.teams || []);
      }
      if (memRes.ok) {
        const d = await memRes.json();
        setMembers(d.members || []);
      }
      if (annRes.ok) {
        const d = await annRes.json();
        setAnnouncements(d.announcements || []);
      }
      if (notifRes.ok) {
        const d = await notifRes.json();
        setNotifications(d.notifications || []);
        setUnreadCount(d.unreadCount || 0);
      }
    } catch (err) {
      console.error("Failed loading club data:", err);
    }
  }, []);

  useEffect(() => {
    async function initAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          await loadAllData();
        }
      } finally {
        setCheckingAuth(false);
      }
    }
    initAuth();
  }, [loadAllData]);

  async function handleAuthenticated(loggedInUser: UserProfile) {
    setUser(loggedInUser);
    // Refresh full profile with memberships
    const meRes = await fetch("/api/auth/me");
    if (meRes.ok) {
      const d = await meRes.json();
      setUser(d.user);
    }
    await loadAllData();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  async function handleMarkAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    await loadAllData();
  }

  function openProfileModal() {
    if (!user) return;
    setProfName(user.name);
    setProfSport(user.sport || "");
    setProfPhone(user.phone || "");
    setProfBio(user.bio || "");
    setProfEmergency(user.emergencyContact || "");
    setProfileOpen(true);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: profName,
        sport: profSport || null,
        phone: profPhone || null,
        bio: profBio || null,
        emergencyContact: profEmergency || null,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setUser((prev) => (prev ? { ...prev, ...d.user } : d.user));
      setProfileOpen(false);
      await loadAllData();
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white text-sm font-medium">
        Loading Apex Sports Club...
      </div>
    );
  }

  if (!user) {
    return <AuthGate onAuthenticated={handleAuthenticated} />;
  }

  const coaches = members
    .filter((m) => m.role === "COACH" || m.role === "ADMIN")
    .map((m) => ({ id: m.id, name: m.name, email: m.email }));

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "events", label: "Events & RSVPs", icon: Trophy },
    { id: "directory", label: "Directory", icon: Users },
    { id: "comms", label: "Chat & Notices", icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-slate-900 text-white flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 flex items-center gap-3 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight">
                Apex Sports Club
              </div>
              <div className="text-[11px] text-emerald-400 font-medium">
                {user.role} Workspace
              </div>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                    active
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-800 space-y-2">
          <button
            type="button"
            onClick={openProfileModal}
            className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-left transition"
          >
            <UserCog className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{user.name}</div>
              <div className="text-[10px] text-slate-400 truncate">
                Edit Profile & Emergency Info
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
          <div className="text-xs font-semibold text-slate-500">
            Season 2026 &middot; {teams.length} Teams &middot; {members.length}{" "}
            Members
          </div>

          <div className="flex items-center gap-3 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openProfileModal}
              className="lg:hidden text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-900 text-white"
            >
              Sign Out
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 z-40 overflow-hidden">
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                  <span className="text-xs font-bold">
                    Reminders & Alerts ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-emerald-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500">
                      No reminder notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 text-xs ${
                          n.read ? "bg-white" : "bg-emerald-50/60"
                        }`}
                      >
                        <div className="font-bold text-slate-900">{n.title}</div>
                        <div className="text-slate-600 mt-0.5">{n.body}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-5 md:p-7 max-w-7xl w-full mx-auto pb-24">
          {activeTab === "dashboard" && (
            <DashboardView
              user={user}
              sessions={sessions}
              events={events}
              teams={teams}
              announcements={announcements}
              onRefresh={loadAllData}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === "calendar" && (
            <CalendarView
              user={user}
              sessions={sessions}
              teams={teams}
              coaches={coaches}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === "events" && (
            <EventsView
              user={user}
              events={events}
              teams={teams}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === "directory" && (
            <DirectoryView
              user={user}
              members={members}
              teams={teams}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === "comms" && (
            <CommsView
              user={user}
              teams={teams}
              announcements={announcements}
              onRefresh={loadAllData}
            />
          )}
        </main>
      </div>

      {/* Club FAQ Chatbot Widget */}
      <FaqChatbotWidget />

      {/* Edit Profile Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">My Member Profile</h3>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Sport
                  </label>
                  <input
                    type="text"
                    value={profSport}
                    onChange={(e) => setProfSport(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={profEmergency}
                  onChange={(e) => setProfEmergency(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bio / Player Notes
                </label>
                <textarea
                  rows={2}
                  value={profBio}
                  onChange={(e) => setProfBio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
