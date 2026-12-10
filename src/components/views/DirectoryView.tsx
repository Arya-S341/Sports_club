"use client";

import React, { useMemo, useState } from "react";
import { Users, Search, Shield, Mail, Phone, UserPlus, X } from "lucide-react";
import { Role, TeamSummary, UserProfile } from "@/types/club";

interface DirectoryViewProps {
  user: UserProfile;
  members: UserProfile[];
  teams: TeamSummary[];
  onRefresh: () => Promise<void>;
}

export function DirectoryView({
  user,
  members,
  teams,
  onRefresh,
}: DirectoryViewProps) {
  const isAdmin = user.role === "ADMIN";
  const canManageRosters = user.role === "ADMIN" || user.role === "COACH";

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [sportFilter, setSportFilter] = useState<string>("ALL");
  const [teamFilter, setTeamFilter] = useState<string>("ALL");

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("ClubPass123!");
  const [newRole, setNewRole] = useState<Role>("MEMBER");
  const [newSport, setNewSport] = useState("Football");
  const [formError, setFormError] = useState<string | null>(null);

  const sports = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => m.sport && set.add(m.sport));
    return Array.from(set);
  }, [members]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
      if (sportFilter !== "ALL" && m.sport !== sportFilter) return false;
      if (teamFilter !== "ALL") {
        const inTeam =
          m.teamMemberships?.some((tm) => tm.team.id === teamFilter) ||
          m.coachedTeams?.some((ct) => ct.id === teamFilter);
        if (!inTeam) return false;
      }
      if (q) {
        const hit =
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          (m.sport || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [members, query, roleFilter, sportFilter, teamFilter]);

  async function handleRoleChange(memberId: string, role: Role) {
    const res = await fetch(`/api/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (res.ok) {
      await onRefresh();
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        sport: newSport,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormError(data.error || "Failed to add member");
      return;
    }
    setAddMemberOpen(false);
    setNewName("");
    setNewEmail("");
    await onRefresh();
  }

  async function handleAssignTeam(teamId: string, userId: string) {
    if (!teamId) return;
    await fetch(`/api/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-600" />
            Member & Squad Directory
          </h1>
          <p className="text-sm text-slate-500">
            Search players, coaches, and staff by team, sport, or role.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setAddMemberOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
          >
            <UserPlus className="w-4 h-4" /> Add Member
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, sport..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
        >
          <option value="ALL">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
        >
          <option value="ALL">All Sports</option>
          {sports.map((sp) => (
            <option key={sp} value={sp}>
              {sp}
            </option>
          ))}
        </select>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
        >
          <option value="ALL">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="COACH">Coach</option>
          <option value="MEMBER">Member</option>
        </select>
      </div>

      {/* Directory Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((m) => (
          <div
            key={m.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {m.name}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Mail className="w-3 h-3" /> {m.email}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                    m.role === "ADMIN"
                      ? "bg-purple-100 text-purple-800"
                      : m.role === "COACH"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {m.role}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.sport && (
                  <span className="text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                    {m.sport}
                  </span>
                )}
                {m.teamMemberships?.map((tm) => (
                  <span
                    key={tm.id}
                    className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-medium"
                  >
                    {tm.team.name}
                    {tm.position ? ` · ${tm.position}` : ""}
                  </span>
                ))}
                {m.coachedTeams?.map((ct) => (
                  <span
                    key={ct.id}
                    className="text-[11px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 font-medium"
                  >
                    Coaches {ct.name}
                  </span>
                ))}
              </div>

              {m.bio && (
                <p className="mt-2.5 text-xs text-slate-600 line-clamp-2">
                  {m.bio}
                </p>
              )}

              {m.phone && (
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {m.phone}
                </div>
              )}
            </div>

            {(isAdmin || canManageRosters) && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                {isAdmin && m.id !== user.id && (
                  <select
                    value={m.role}
                    onChange={(e) =>
                      handleRoleChange(m.id, e.target.value as Role)
                    }
                    className="text-[11px] px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold"
                    aria-label={`Change role for ${m.name}`}
                  >
                    <option value="MEMBER">Role: Member</option>
                    <option value="COACH">Role: Coach</option>
                    <option value="ADMIN">Role: Admin</option>
                  </select>
                )}

                {canManageRosters && m.role === "MEMBER" && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      handleAssignTeam(e.target.value, m.id);
                      e.target.value = "";
                    }}
                    className="text-[11px] px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-700"
                  >
                    <option value="" disabled>
                      + Assign to Team
                    </option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add Member Modal (Admin) */}
      {addMemberOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                Add Club Member / Staff
              </h3>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMember} className="p-5 space-y-3">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Temporary Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="MEMBER">Member</option>
                  <option value="COACH">Coach</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <input
                  type="text"
                  placeholder="Sport"
                  value={newSport}
                  onChange={(e) => setNewSport(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              {formError && (
                <div className="text-xs text-rose-600 font-medium">
                  {formError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Create Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
