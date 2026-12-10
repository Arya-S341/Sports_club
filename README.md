# Apex Sports Club — Centralized Management Platform

A full-stack **Sports Club Management Platform** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **MySQL 8**, and **Prisma ORM**.

## Features

1. **MySQL 8 + Prisma Schema**
   - Relational schema with foreign keys and cascading rules for `users`, `teams`, `team_members`, `training_sessions`, `events`, `rsvps`, `announcements`, `messages`, and `notifications`.
2. **Authentication & RBAC**
   - JWT HTTP-only cookie + Bearer authentication (`Admin`, `Coach`, `Member`).
   - Searchable member directory filtered by team, sport, or role, plus player/coach profile management.
3. **Training Schedules & Conflict Checking**
   - Interactive Weekly & Monthly calendar views.
   - Recurring session support (`WEEKLY`, `BIWEEKLY`).
   - Automatic backend conflict checking preventing double-booking of a **coach**, **ground/facility**, or **team** (`409 Conflict` with detailed conflict breakdown).
4. **Event Management & RSVPs**
   - Create matches, tournaments, and club-wide events.
   - Member RSVPs (`Going`, `Maybe`, `Not Going`) with live headcount tracking and attendee lists for organizers.
5. **Communication & 24h Reminders**
   - Club-wide pinned & prioritized Announcements board.
   - Team-specific chat channels with live polling.
   - Vercel Cron-compatible reminder route (`/api/cron/reminders`) that flags upcoming sessions/events within 24 hours and creates member notifications.
6. **AI-Powered Features**
   - **Smart Scheduling Assistant** (`/api/ai/schedule`): Coaches/Admins type natural language commands (e.g., *"Move U-19 football practice to Thursday at 5 PM"*), which parses intent and executes through the conflict-checking engine.
   - **Club FAQ Chatbot** (`/api/ai/faq`): RAG-grounded chat widget answering questions using live club schedules, matches, teams, announcements, and club policies. Works with `OPENAI_API_KEY` or the built-in deterministic NLP/RAG engine.

---

## Local Setup & Database Migration

### 1. Prerequisites
- **Node.js 20+**
- **MySQL 8.0+** running locally or via cloud provider (e.g., PlanetScale, Railway, AWS RDS, Aiven)

### 2. Install Dependencies & Configure Environment
```bash
npm install
cp .env.example .env
```

Update `.env` with your MySQL 8 connection string and secrets:
```env
DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/sports_club_db"
JWT_SECRET="your-32-char-random-secret"
NEXTAUTH_SECRET="your-32-char-random-secret"
NEXTAUTH_URL="http://localhost:3000"
CRON_SECRET="your-cron-secret"
```

### 3. Run Prisma Migrations & Seed Data
Create the MySQL database (`CREATE DATABASE sports_club_db;`), then run:
```bash
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

**Demo Accounts** (password: `ClubPass123!`):
- **Admin:** `admin@apexclub.io`
- **Coach:** `marcus.coach@apexclub.io`
- **Member:** `aria@apexclub.io`

---

## Testing & Verification

Run unit and API integration tests (Vitest):
```bash
npm test
```

Run TypeScript typecheck and production build:
```bash
npx tsc --noEmit
npm run build
```

---

## Vercel Deployment Commands

1. Provision a managed **MySQL 8** database and set its URL as `DATABASE_URL` in Vercel Project Environment Variables, along with `JWT_SECRET`, `NEXTAUTH_SECRET`, and `CRON_SECRET` (plus optional `OPENAI_API_KEY`).
2. Deploy via Vercel CLI:
```bash
npm i -g vercel
vercel login
vercel link
vercel env add DATABASE_URL production
vercel env add JWT_SECRET production
vercel env add CRON_SECRET production
npx prisma migrate deploy
vercel --prod
```
3. `vercel.json` automatically registers the daily Cron job on `/api/cron/reminders` (`0 8 * * *`, compatible with Vercel Hobby).
