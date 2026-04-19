// --- Live Cricket via Gemini + Google Search Grounding ---
// Uses the Gemini API with Google Search tool enabled.
// Gemini searches the web in real-time and returns structured live match data.
// No extra API key needed - just your existing VITE_GEMINI_API_KEY.

import type { LiveScore } from '@/types/fanpulse'

const FULL_NAME_MAP: Record<string, string> = {
  'Royal Challengers Bengaluru': 'RCB',
  'Royal Challengers Bangalore': 'RCB',
  'Delhi Capitals': 'DC',
  'Mumbai Indians': 'MI',
  'Chennai Super Kings': 'CSK',
  'Kolkata Knight Riders': 'KKR',
  'Sunrisers Hyderabad': 'SRH',
  'Punjab Kings': 'PBKS',
  'Rajasthan Royals': 'RR',
  'Gujarat Titans': 'GT',
  'Lucknow Super Giants': 'LSG',
}

function toShort(name: string): string {
  return FULL_NAME_MAP[name?.trim()] ??
    name?.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 4) ??
    'TBD'
}

export interface MatchInfo {
  id: string
  title: string
  team1Short: string
  team2Short: string
  team1Full: string
  team2Full: string
  battingTeam: string
  bowlingTeam: string
  venue: string
  status: string
  isLive: boolean
  competition: string
  currentBatsmen: string
  currentBowler: string
  matchSituation: string
  lastWicket: string
}

export interface LiveMatchData {
  info: MatchInfo
  score: LiveScore
}

interface GeminiMatchJSON {
  team1_full?: string
  team2_full?: string
  batting_team_full?: string
  bowling_team_full?: string
  batting_runs?: number
  batting_wickets?: number
  batting_overs?: number
  bowling_runs?: number
  bowling_wickets?: number
  bowling_overs?: number
  target?: number
  venue?: string
  match_title?: string
  competition?: string
  status?: string
  is_live?: boolean
  current_batsmen?: string
  current_bowler?: string
  last_wicket?: string
  match_situation?: string
}

function buildPrompt(): string {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  return `Today is ${today}. Use Google Search to find the LIVE or most recent IPL 2026 cricket match score happening RIGHT NOW or today.

Search for: "IPL 2026 live score today ${today}"

I need the exact current match state. Return ONLY a raw JSON object (no markdown, no explanation, no code fences):
{
  "match_title": "Team A vs Team B - IPL 2026 - Match N",
  "competition": "Indian Premier League 2026",
  "venue": "Stadium Name, City",
  "team1_full": "Full team name (batting first / team that batted 1st innings)",
  "team2_full": "Full team name (bowling first / team that bowled 1st innings)",
  "batting_team_full": "Full name of team currently batting (2nd innings if chase in progress)",
  "bowling_team_full": "Full name of team currently bowling",
  "batting_runs": 123,
  "batting_wickets": 3,
  "batting_overs": 14.2,
  "bowling_runs": 185,
  "bowling_wickets": 8,
  "bowling_overs": 20.0,
  "target": 186,
  "status": "live",
  "is_live": true,
  "current_batsmen": "Batsman A (45*), Batsman B (22*)",
  "current_bowler": "Bowler X (2/28)",
  "last_wicket": "Player dismissed and how",
  "match_situation": "One sentence summary of current match situation"
}

CRITICAL RULES:
- batting_overs format must be decimal like 14.2 (14 overs 2 balls). Ball digit is 1-6, NEVER 7-9.
- If team is currently chasing: batting_team is the chasing team, bowling_team is the team that batted first
- target = 1st innings total + 1. If no target yet (1st innings), set target to 0
- required = target - batting_runs (only meaningful in 2nd innings)
- If no live match today but a match happened today, still return it with is_live: false
- If absolutely no IPL match today at all, return {"is_live": false, "team1_full": "", "team2_full": ""}`
}

export async function fetchLiveIPLMatch(): Promise<LiveMatchData | null> {
  const key = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? ''
  const model = (import.meta.env.VITE_GEMINI_MODEL as string | undefined) ?? 'gemini-2.0-flash'
  if (!key) return null

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildPrompt() }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 512 },
        }),
      }
    )

    if (!res.ok) return null
    const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
    if (!raw) return null

    const cleaned = raw.replace(/```json|```/g, '').trim()
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start === -1 || end === -1) return null

    const json = JSON.parse(cleaned.slice(start, end + 1)) as GeminiMatchJSON
    if (!json.team1_full || !json.team2_full) return null

    const team1Short = toShort(json.team1_full)
    const team2Short = toShort(json.team2_full)
    const battingShort = toShort(json.batting_team_full ?? json.team2_full)
    const bowlingShort = toShort(json.bowling_team_full ?? json.team1_full)

    const overs = json.batting_overs ?? 0
    const over = Math.floor(overs)
    const ball = Math.round((overs - over) * 10)
    const runs = json.batting_runs ?? 0
    const target = json.target ?? 0
    const required = target ? Math.max(0, target - runs) : 0
    const ballsDone = over * 6 + ball
    const requiredBalls = target ? Math.max(0, 120 - ballsDone) : 0
    const crr = overs > 0 ? parseFloat((runs / overs).toFixed(2)) : 0
    const rrr = requiredBalls > 0 ? parseFloat(((required / requiredBalls) * 6).toFixed(2)) : 0

    const score: LiveScore = {
      batting: {
        team: battingShort,
        runs,
        wickets: json.batting_wickets ?? 0,
        overs: `${over}.${ball}`,
        currentOver: '',
      },
      bowling: {
        team: bowlingShort,
        runs: json.bowling_runs ?? 0,
        wickets: json.bowling_wickets ?? 0,
        overs: String(json.bowling_overs ?? '20.0'),
      },
      target,
      required,
      requiredBalls,
      currentRunRate: crr,
      requiredRunRate: rrr,
      status: json.is_live === false ? 'ended' : 'live',
      matchPhase: target
        ? `Live - ${battingShort} chasing ${target} - ${json.venue ?? ''}`
        : `Live - ${battingShort} batting - ${json.venue ?? ''}`,
    }

    const info: MatchInfo = {
      id: `gemini-${Date.now()}`,
      title: json.match_title ?? `${team1Short} vs ${team2Short}`,
      team1Short,
      team2Short,
      team1Full: json.team1_full,
      team2Full: json.team2_full,
      battingTeam: battingShort,
      bowlingTeam: bowlingShort,
      venue: json.venue ?? '',
      status: json.status ?? 'live',
      isLive: json.is_live !== false,
      competition: json.competition ?? 'IPL 2026',
      currentBatsmen: json.current_batsmen ?? '',
      currentBowler: json.current_bowler ?? '',
      matchSituation: json.match_situation ?? '',
      lastWicket: json.last_wicket ?? '',
    }

    return { info, score }
  } catch (err) {
    console.warn('[CricketAPI/Gemini] fetch failed:', err)
    return null
  }
}
