export type Role = "ADMIN" | "COACH" | "MEMBER";
export type RecurrenceRule = "NONE" | "WEEKLY" | "BIWEEKLY";
export type SessionStatus = "SCHEDULED" | "CANCELLED" | "COMPLETED";
export type EventType = "MATCH" | "TOURNAMENT" | "CLUB_EVENT";
export type RSVPStatus = "GOING" | "MAYBE" | "NOT_GOING";
export type AnnouncementPriority = "NORMAL" | "IMPORTANT" | "URGENT";

export interface TeamSummary {
  id: string;
  name: string;
  sport: string;
  ageGroup: string;
  description?: string | null;
  coachId: string;
  coach?: {
    id: string;
    name: string;
    email: string;
    sport?: string | null;
  };
  members?: Array<{
    id: string;
    userId: string;
    position?: string | null;
    jerseyNumber?: number | null;
    user: {
      id: string;
      name: string;
      email: string;
      role: Role;
      sport?: string | null;
    };
  }>;
  _count?: {
    members: number;
    sessions: number;
    events: number;
  };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  sport?: string | null;
  phone?: string | null;
  bio?: string | null;
  emergencyContact?: string | null;
  avatarUrl?: string | null;
  teamMemberships?: Array<{
    id: string;
    position?: string | null;
    jerseyNumber?: number | null;
    team: { id: string; name: string; sport: string; ageGroup: string };
  }>;
  coachedTeams?: Array<{
    id: string;
    name: string;
    sport: string;
    ageGroup: string;
  }>;
}

export interface TrainingSessionItem {
  id: string;
  title: string;
  teamId: string;
  coachId: string;
  groundName: string;
  startTime: string;
  endTime: string;
  isRecurring: boolean;
  recurrenceRule: RecurrenceRule;
  recurrenceEndDate?: string | null;
  status: SessionStatus;
  notes?: string | null;
  reminderSentAt?: string | null;
  team: { id: string; name: string; sport: string; ageGroup?: string };
  coach: { id: string; name: string; email: string };
}

export interface EventItem {
  id: string;
  title: string;
  type: EventType;
  teamId?: string | null;
  organizerId: string;
  location: string;
  opponent?: string | null;
  startTime: string;
  endTime: string;
  description?: string | null;
  reminderSentAt?: string | null;
  team?: { id: string; name: string; sport: string } | null;
  organizer: { id: string; name: string; role: Role };
  headcount: {
    going: number;
    maybe: number;
    notGoing: number;
  };
  myRsvpStatus: RSVPStatus | null;
  rsvps: Array<{
    id: string;
    status: RSVPStatus;
    note?: string | null;
    user: { id: string; name: string; email: string; role: Role };
  }>;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  pinned: boolean;
  teamId?: string | null;
  createdAt: string;
  author: { id: string; name: string; role: Role };
  team?: { id: string; name: string } | null;
}

export interface ChatMessageItem {
  id: string;
  teamId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string; role: Role; avatarUrl?: string | null };
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
}
