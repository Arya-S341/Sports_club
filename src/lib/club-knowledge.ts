export interface KnowledgeEntry {
  topic: string;
  keywords: string[];
  answer: string;
}

export const CLUB_FACILITIES = [
  "Pitch A",
  "Pitch B",
  "Main Court",
  "Training Court 2",
  "Clay Court 1",
  "Clay Court 2",
  "Fitness & Recovery Lab",
];

export const CLUB_KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    topic: "Club Hours & Access",
    keywords: ["hours", "open", "close", "timing", "access", "when", "facility"],
    answer:
      "Apex Sports Club facilities are open Monday through Sunday from 6:00 AM to 9:30 PM. Pitch A LED floodlights support evening sessions until 9:30 PM.",
  },
  {
    topic: "Equipment & Dress Code",
    keywords: [
      "equipment",
      "dress",
      "shoes",
      "boots",
      "shin",
      "guard",
      "kit",
      "uniform",
      "rules",
      "gear",
    ],
    answer:
      "Shin guards and appropriate turf or firm-ground boots are mandatory for all Football sessions on Pitch A and Pitch B. Indoor non-marking court shoes are required on Main Court. Tennis players must wear flat-sole court shoes on Clay Courts.",
  },
  {
    topic: "RSVP & Attendance Policy",
    keywords: [
      "rsvp",
      "cancel",
      "attendance",
      "absent",
      "miss",
      "late",
      "match",
      "policy",
      "rule",
    ],
    answer:
      "Members must update their RSVP (Going, Maybe, Not Going) at least 12 hours before any scheduled match or club event. For competitive matches, players should arrive 60 minutes before kickoff or tip-off for warmups.",
  },
  {
    topic: "Safety & Medical",
    keywords: [
      "safety",
      "injury",
      "medical",
      "emergency",
      "first aid",
      "concussion",
      "physio",
    ],
    answer:
      "Certified athletic trainers are stationed at the Clubhouse First Aid room during all evening training blocks and matchdays. Every member must keep an updated Emergency Contact in their profile.",
  },
  {
    topic: "Booking & Conflict Rules",
    keywords: [
      "book",
      "booking",
      "conflict",
      "double",
      "ground",
      "coach",
      "reschedule",
      "schedule",
    ],
    answer:
      "Only Coaches and Admins can create, reschedule, or cancel training sessions. The platform automatically prevents double-booking any coach, ground/facility, or team slot.",
  },
];
