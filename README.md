# RoadWatch India

RoadWatch is a web app for spotting and reporting broken roads across India, including potholes, cracks, waterlogging, debris, and sunken manholes. Instead of waiting for someone to stop on the road and upload a photo, you can pick a city and let the app scan zoomed-in satellite views of real roads first.

- **Live Demo:** https://ais-pre-c7ln7c5vvueqnfrfkk4edg-604369374722.asia-northeast1.run.app
- **Event:** VIBE-A-THON 2026 (Sipna College of Engineering & Technology, Amravati)
- **Problem Statement:** PS 04: Road Surface Damage & Hazard Reporter
- **Domain:** Smart Governance & Public Services

## Target User

We built this mainly for:
1. **Daily two-wheeler riders and commuters** who want to know about bad potholes, flooded stretches, and open manholes on the roads they use every day.
2. **Local ward and PWD road engineers** (starting with cities like Amravati) who need quick visual proof in Street View and a simple CSV export before sending out a repair team.

## Signature Feature

**Satellite Road Auto-Scan with Backup AI Models**

Most road-reporting apps stay empty until people take photos and file complaints. In RoadWatch:
- Pick any Indian city or town and click **Auto-Scan Area**.
- The backend checks zoomed-in (zoom 19) satellite frames using Gemini.
- It skips empty plots, farms, and construction sites, keeping only markings on actual daily-use roads.
- Damaged road stretches are drawn directly on the map as **red** (heavy damage) or **yellow** (smaller damage) lines.
- If the main free-tier Gemini model hits a 429 rate limit, the server automatically switches to a backup model (`gemini-helium` -> `gemini-3.5-flash-lite` -> `gemini-4-hydrogen`) and puts the hit model on cooldown instead of breaking the scan.

## What Else You Can Do

- **First-time guided tour:** When someone opens the site for the first time, a quick 2-step guide points to the city picker and then **Auto-Scan Area**. It remembers the device and account so it does not keep popping up until someone signs in with a different Google account.
- **Street View check:** Click a red or yellow road line to open Street View and check the spot at ground level.
- **Manual pin & trace tools:** Drop a pin or trace a damaged road stretch yourself (Google Sign-In is only needed to save or post reports; browsing and scanning work without logging in).
- **Reports list & CSV export:** Filter hazards by type, severity, source, or status and export the list as CSV.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Backend:** Express (`server.ts`)
- **Database & Auth:** Firebase Authentication and Cloud Firestore
- **Maps:** Google Maps JavaScript API (`@vis.gl/react-google-maps`), Places Autocomplete, Routes, Street View, and Static Maps
- **AI:** `@google/genai` SDK (called from the server so API keys stay out of the browser)

## Vibe Log

A quick log of the real bugs and changes we worked through while building:

1. **Fixed Gemini 429 free-tier errors:** During testing, `gemini-helium` hit its daily free limit (20 requests/day) and broke scans. We added a 3-model fallback chain, cooldown timers, and partial result saving so finished spots are still returned. We also separated Gemini errors from Google Maps quota alerts so the wrong banner stopped showing up.
2. **Fixed Google Maps loading error:** The map initially showed "This page can't load Google Maps correctly" because `VITE_GOOGLE_MAPS_API_KEY` was missing. After setting up the Maps key properly, satellite tiles, Places search, Routes snapping, and Street View all loaded cleanly.
3. **Built the first-time tutorial:** First-time visitors were not always sure what to tap first, so we added a 2-step spotlight tutorial (pick a city, then click **Auto-Scan Area**). While typing in the city search box, the dark overlay clears so the dropdown stays easy to click. Once finished or skipped, it stays hidden until a different account logs in.
4. **Simplified the navigation:** We removed the extra **Android Studio** and **Pitch Deck** links from the header and mobile bar so the app stays focused on **Map**, **Reports**, and **Report Hazard**.

## Run Locally

1. Install packages:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your keys (do not commit `.env`):
   - `GEMINI_API_KEY`
   - `APP_URL`
   - `VITE_GOOGLE_MAPS_API_KEY`
3. Start the app:
   ```bash
   npm run dev
   ```
4. Check types or build:
   ```bash
   npm run lint
   npm run build
   ```

## License

Built by Team RoadWatch (Ankit Dongre) for VIBE-A-THON 2026.
