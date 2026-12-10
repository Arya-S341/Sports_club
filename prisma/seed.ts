import {
  AnnouncementPriority,
  EventType,
  PrismaClient,
  RecurrenceRule,
  Role,
  RSVPStatus,
  SessionStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function addDays(base: Date, days: number, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  console.log("Seeding Apex Sports Club database...");

  // Clean existing records in reverse dependency order
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.rSVP.deleteMany();
  await prisma.event.deleteMany();
  await prisma.trainingSession.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("ClubPass123!", 10);

  // 1. Users (1 Admin, 3 Coaches, 6 Members)
  const admin = await prisma.user.create({
    data: {
      name: "Jordan Vance",
      email: "admin@apexclub.io",
      passwordHash,
      role: Role.ADMIN,
      sport: "Club Operations",
      phone: "+1-555-0100",
      bio: "Director of Athletics & Operations at Apex Sports Club.",
      emergencyContact: "Club Front Desk (+1-555-0199)",
    },
  });

  const coachMarcus = await prisma.user.create({
    data: {
      name: "Marcus Silva",
      email: "marcus.coach@apexclub.io",
      passwordHash,
      role: Role.COACH,
      sport: "Football",
      phone: "+1-555-0101",
      bio: "UEFA A-Licensed Football Coach specializing in U-19 tactical development.",
      emergencyContact: "Sofia Silva (+1-555-0181)",
    },
  });

  const coachElena = await prisma.user.create({
    data: {
      name: "Elena Rostova",
      email: "elena.coach@apexclub.io",
      passwordHash,
      role: Role.COACH,
      sport: "Basketball",
      phone: "+1-555-0102",
      bio: "Former EuroLeague point guard leading Senior Basketball programs.",
      emergencyContact: "Viktor Rostov (+1-555-0182)",
    },
  });

  const coachLiam = await prisma.user.create({
    data: {
      name: "Liam O'Connor",
      email: "liam.coach@apexclub.io",
      passwordHash,
      role: Role.COACH,
      sport: "Tennis",
      phone: "+1-555-0103",
      bio: "High-performance tennis coach focused on footwork and serve biomechanics.",
      emergencyContact: "Claire O'Connor (+1-555-0183)",
    },
  });

  const memberUsers = await Promise.all([
    prisma.user.create({
      data: {
        name: "Aria Patel",
        email: "aria@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Football",
        phone: "+1-555-0201",
        bio: "Box-to-box central midfielder for U-19 Football.",
        emergencyContact: "Raj Patel (+1-555-0291)",
      },
    }),
    prisma.user.create({
      data: {
        name: "Devon Brooks",
        email: "devon@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Football",
        phone: "+1-555-0202",
        bio: "Striker and set-piece specialist.",
        emergencyContact: "Tanya Brooks (+1-555-0292)",
      },
    }),
    prisma.user.create({
      data: {
        name: "Maya Lin",
        email: "maya@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Basketball",
        phone: "+1-555-0203",
        bio: "Shooting guard on Senior Basketball.",
        emergencyContact: "Ken Lin (+1-555-0293)",
      },
    }),
    prisma.user.create({
      data: {
        name: "Noah Kim",
        email: "noah@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Basketball",
        phone: "+1-555-0204",
        bio: "Power forward and defensive anchor.",
        emergencyContact: "Grace Kim (+1-555-0294)",
      },
    }),
    prisma.user.create({
      data: {
        name: "Sofia Alvarez",
        email: "sofia@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Tennis",
        phone: "+1-555-0205",
        bio: "U-16 Tennis singles finalist.",
        emergencyContact: "Carlos Alvarez (+1-555-0295)",
      },
    }),
    prisma.user.create({
      data: {
        name: "Ethan Wright",
        email: "ethan@apexclub.io",
        passwordHash,
        role: Role.MEMBER,
        sport: "Football",
        phone: "+1-555-0206",
        bio: "Goalkeeper for U-19 Football.",
        emergencyContact: "Laura Wright (+1-555-0296)",
      },
    }),
  ]);

  // 2. Teams
  const u19Football = await prisma.team.create({
    data: {
      name: "U-19 Football",
      sport: "Football",
      ageGroup: "Under 19",
      description: "Competitive youth academy squad competing in the Regional Premier League.",
      coachId: coachMarcus.id,
    },
  });

  const seniorBasketball = await prisma.team.create({
    data: {
      name: "Senior Basketball",
      sport: "Basketball",
      ageGroup: "Senior",
      description: "First-team basketball squad competing in the Metro Division.",
      coachId: coachElena.id,
    },
  });

  const u16Tennis = await prisma.team.create({
    data: {
      name: "U-16 Tennis",
      sport: "Tennis",
      ageGroup: "Under 16",
      description: "Junior performance tennis academy training on clay and hard courts.",
      coachId: coachLiam.id,
    },
  });

  // 3. Team Members
  await prisma.teamMember.createMany({
    data: [
      { teamId: u19Football.id, userId: memberUsers[0].id, position: "Midfielder", jerseyNumber: 8 },
      { teamId: u19Football.id, userId: memberUsers[1].id, position: "Striker", jerseyNumber: 9 },
      { teamId: u19Football.id, userId: memberUsers[5].id, position: "Goalkeeper", jerseyNumber: 1 },
      { teamId: seniorBasketball.id, userId: memberUsers[2].id, position: "Shooting Guard", jerseyNumber: 23 },
      { teamId: seniorBasketball.id, userId: memberUsers[3].id, position: "Power Forward", jerseyNumber: 34 },
      { teamId: u16Tennis.id, userId: memberUsers[4].id, position: "Singles #1", jerseyNumber: null },
    ],
  });

  // 4. Training Sessions (including a recurring series and a session within next 24h for reminder testing)
  const now = new Date();
  const recurringGroup = "rec_u19_tactical";

  await prisma.trainingSession.createMany({
    data: [
      // Tomorrow (within 24 hours if run around midday, or let's put one 10 hours from now)
      {
        title: "U-19 Football Tactical Pressing",
        teamId: u19Football.id,
        coachId: coachMarcus.id,
        groundName: "Pitch A",
        startTime: new Date(now.getTime() + 10 * 60 * 60 * 1000),
        endTime: new Date(now.getTime() + 11.5 * 60 * 60 * 1000),
        isRecurring: true,
        recurrenceRule: RecurrenceRule.WEEKLY,
        recurrenceEndDate: addDays(now, 28, 18, 0),
        recurrenceGroupId: recurringGroup,
        status: SessionStatus.SCHEDULED,
        notes: "Bring turf boots and heart-rate straps.",
      },
      {
        title: "U-19 Football Tactical Pressing",
        teamId: u19Football.id,
        coachId: coachMarcus.id,
        groundName: "Pitch A",
        startTime: addDays(now, 7, 17, 0),
        endTime: addDays(now, 7, 18, 30),
        isRecurring: true,
        recurrenceRule: RecurrenceRule.WEEKLY,
        recurrenceEndDate: addDays(now, 28, 18, 0),
        recurrenceGroupId: recurringGroup,
        status: SessionStatus.SCHEDULED,
        notes: "Weekly tactical progression.",
      },
      {
        title: "Senior Basketball Half-Court Offense",
        teamId: seniorBasketball.id,
        coachId: coachElena.id,
        groundName: "Main Court",
        startTime: addDays(now, 2, 18, 30),
        endTime: addDays(now, 2, 20, 0),
        isRecurring: false,
        recurrenceRule: RecurrenceRule.NONE,
        status: SessionStatus.SCHEDULED,
        notes: "Film review 15 mins prior in Locker Room B.",
      },
      {
        title: "U-16 Tennis Serve & Return Clinic",
        teamId: u16Tennis.id,
        coachId: coachLiam.id,
        groundName: "Clay Court 1",
        startTime: addDays(now, 3, 16, 0),
        endTime: addDays(now, 3, 17, 30),
        isRecurring: false,
        recurrenceRule: RecurrenceRule.NONE,
        status: SessionStatus.SCHEDULED,
        notes: "Hydration break every 20 minutes.",
      },
      {
        title: "U-19 Football Conditioning & Set Pieces",
        teamId: u19Football.id,
        coachId: coachMarcus.id,
        groundName: "Pitch B",
        startTime: addDays(now, 4, 17, 0),
        endTime: addDays(now, 4, 18, 30),
        isRecurring: false,
        recurrenceRule: RecurrenceRule.NONE,
        status: SessionStatus.SCHEDULED,
        notes: "Corner kick rotations.",
      },
    ],
  });

  // 5. Events & RSVPs
  const matchEvent = await prisma.event.create({
    data: {
      title: "Regional Cup Quarterfinal: Apex U-19 vs Northside FC",
      type: EventType.MATCH,
      teamId: u19Football.id,
      organizerId: coachMarcus.id,
      location: "Apex Stadium - Pitch A",
      opponent: "Northside FC",
      startTime: addDays(now, 5, 15, 0),
      endTime: addDays(now, 5, 17, 0),
      description: "Arrive 60 minutes prior to kickoff for warmups and kit inspection.",
    },
  });

  const tournamentEvent = await prisma.event.create({
    data: {
      title: "Metro Winter Basketball Invitational",
      type: EventType.TOURNAMENT,
      teamId: seniorBasketball.id,
      organizerId: coachElena.id,
      location: "Main Court Arena",
      opponent: "Metro All-Stars",
      startTime: new Date(now.getTime() + 18 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 21 * 60 * 60 * 1000),
      description: "Opening round tip-off. Spectators and families welcome.",
    },
  });

  const clubGala = await prisma.event.create({
    data: {
      title: "Annual Apex Sports Club Townhall & Awards Night",
      type: EventType.CLUB_EVENT,
      teamId: null,
      organizerId: admin.id,
      location: "Clubhouse Main Hall",
      startTime: addDays(now, 10, 19, 0),
      endTime: addDays(now, 10, 21, 30),
      description: "Season awards, 2027 facility expansion reveal, and dinner.",
    },
  });

  await prisma.rSVP.createMany({
    data: [
      { eventId: matchEvent.id, userId: memberUsers[0].id, status: RSVPStatus.GOING, note: "Ready!" },
      { eventId: matchEvent.id, userId: memberUsers[1].id, status: RSVPStatus.GOING },
      { eventId: matchEvent.id, userId: memberUsers[5].id, status: RSVPStatus.MAYBE, note: "Checking ankle physio" },
      { eventId: tournamentEvent.id, userId: memberUsers[2].id, status: RSVPStatus.GOING },
      { eventId: tournamentEvent.id, userId: memberUsers[3].id, status: RSVPStatus.GOING },
      { eventId: clubGala.id, userId: memberUsers[0].id, status: RSVPStatus.GOING },
      { eventId: clubGala.id, userId: memberUsers[2].id, status: RSVPStatus.MAYBE },
      { eventId: clubGala.id, userId: memberUsers[4].id, status: RSVPStatus.NOT_GOING, note: "Out of town" },
    ],
  });

  // 6. Announcements
  await prisma.announcement.createMany({
    data: [
      {
        title: "Pitch A Floodlight Maintenance Completed",
        content:
          "All LED floodlights on Pitch A have been upgraded. Evening training sessions can now run up to 9:30 PM with full visibility.",
        priority: AnnouncementPriority.IMPORTANT,
        pinned: true,
        authorId: admin.id,
        teamId: null,
      },
      {
        title: "Club Safety & Equipment Rules Reminder",
        content:
          "Shin guards are mandatory for all football sessions. Indoor non-marking court shoes are required on Main Court. Please cancel RSVPs at least 12 hours ahead when unable to attend.",
        priority: AnnouncementPriority.NORMAL,
        pinned: true,
        authorId: admin.id,
        teamId: null,
      },
      {
        title: "U-19 Matchday Squad Selection",
        content:
          "Starting XI and substitutes for the Northside FC Quarterfinal will be posted after Thursday's session.",
        priority: AnnouncementPriority.URGENT,
        pinned: false,
        authorId: coachMarcus.id,
        teamId: u19Football.id,
      },
    ],
  });

  // 7. Team Chat Messages
  await prisma.message.createMany({
    data: [
      {
        teamId: u19Football.id,
        senderId: coachMarcus.id,
        content: "Welcome to the U-19 channel! Remember we focus on high pressing this week.",
      },
      {
        teamId: u19Football.id,
        senderId: memberUsers[0].id,
        content: "Got it Coach! Should we bring both firm-ground and turf boots?",
      },
      {
        teamId: u19Football.id,
        senderId: coachMarcus.id,
        content: "Yes, Pitch A turf is damp after rain so bring both.",
      },
      {
        teamId: seniorBasketball.id,
        senderId: coachElena.id,
        content: "Invitational bracket is live! Film session starts 15 minutes before court time.",
      },
      {
        teamId: u16Tennis.id,
        senderId: coachLiam.id,
        content: "Clay Court 1 has fresh lines rolled for Thursday's serve clinic.",
      },
    ],
  });

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password: ClubPass123!):");
  console.log("  Admin : admin@apexclub.io");
  console.log("  Coach : marcus.coach@apexclub.io");
  console.log("  Member: aria@apexclub.io");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
