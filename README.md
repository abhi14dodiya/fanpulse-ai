# FanPulse AI

FanPulse AI is a lightweight Vite + React + TypeScript MVP for real-time audience intelligence during live sports.

## What is included

- Live fan room layout with seeded match conversation
- Reaction controls and fast in-memory message simulation
- AI insight panel with commentary mode, sentiment, highlights, and momentum bars
- Starter discussion threads and collaboration cards for product direction
- Clean structure ready for Firebase and Gemini integration

## Scripts

- `npm install`
- `npm run dev`
- `npm run build`
- `npm run check`
- `npm run preview`

## Environment

Copy `.env.example` to `.env` if you want to test Gemini directly in the frontend for a demo.

- `VITE_GEMINI_API_KEY` enables optional direct Gemini requests
- `VITE_GEMINI_MODEL` defaults to `gemini-2.0-flash`

For production or team demos, move AI calls behind a server or cloud function instead of exposing API keys in the browser.

## Suggested next integrations

- Firebase Firestore for live room messages and reactions
- API or cloud function for Gemini insight generation
- Match event ingestion for scorecards and automated triggers
- Auth and team-specific rooms for broadcaster or fan segments
