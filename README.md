# Crafty

**Crafty** is a full-stack React, Express, and MongoDB application for exploring India's **One District One Product (ODOP)** handicrafts, checking **Geographical Indication (GI)** records, comparing uploaded craft photos against verified benchmarks, and browsing GI-authorized artisan guilds.

## Live Demo

Visit Crafty: https://vercel-stage-bice.vercel.app

> Visual and price checks provide educational authenticity indicators and are not a substitute for laboratory material testing or official IP India GI Registry certification.

## Features

- **Blue-Green Left-Sidebar Workspace & Crafty Logo:** Persistent left navigation (`Verify Craft`, `Craft Library`, `Artisan Directory`, `Saved & History`, `Verify Certificate`, `Expert & Admin`).
- **83 ODOP Crafts & Paintings Across All 36 States & UTs:** Seeded from `src/data/crafts.json` with unique local reference photos (`public/crafts/`) and GI registration details.
- **Multi-Angle Craft Check:** Upload primary, close-up weave, and GI tag photos, run automatic craft matching, check regional price ranges, and generate printable `CRFT-...` verification certificates.
- **Artisan Directory & Review Queue:** Browse verified cooperatives, submit guild applications, escalate verification records for specialist review, and manage approvals.
- **Database Persistence:** Supports **MongoDB Atlas** (`server/models.js`) as well as PostgreSQL (`server/schema.sql`) and local SQLite fallback.

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` with `MONGODB_URI` and `JWT_SECRET`.
3. Terminal 1 — Start backend server:
   ```bash
   npm run server
   ```
4. Terminal 2 — Start React frontend:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173`.
