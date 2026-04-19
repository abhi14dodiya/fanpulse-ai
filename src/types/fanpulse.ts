// TeamKey is a plain string so the app works for any IPL team without code changes.
// Valid values at runtime come from the live match API (e.g. 'RCB', 'DC', 'MI', etc.).
export type TeamKey = string

export type InsightMode = 'Analyst' | 'Meme' | 'Broadcaster'

export type ReactionKey = '🔥' | '🎉' | '😡'

export interface ChatMessage {
  id: string
  author: string
  team: TeamKey
  text: string
  timestampLabel: string
}

export interface ReactionOption {
  emoji: ReactionKey
  label: string
}

// Dynamic record so InsightPanel works for any two teams (MI vs CSK, SRH vs KKR, etc.)
export type MomentumSplit = Record<string, number>

export type FanMood = 'Hyped 🔥' | 'Confident 😎' | 'Nervous 😬' | 'Celebrating 🎉' | 'Frustrated 😤' | 'Trolling 😂' | 'Tense 😰'

export type BallOutcomeKey = 'dot' | '1' | '2' | '3' | '4' | '6' | 'W' | 'wide' | 'nb'

export interface BallEvent {
  over: number
  ballInOver: number
  outcome: BallOutcomeKey
  runs: number // -1 for wicket
  description: string
  timestamp: number
  geminiCommentary?: string
}


export interface AIInsight {
  commentary: string
  sentimentLabel: string
  sentimentScore: number
  momentum: MomentumSplit
  momentumLead: TeamKey
  highlights: string[]
  recommendedAction: string
  engine: 'local-sim' | 'gemini'
  // Extended mood fields
  fanbaseMood: FanMood
  personalMood: FanMood
  moodEmoji: string
  predictedWinner: TeamKey
  winProbability: MomentumSplit
  // Tab-specific content
  memeText: string
  broadcastText: string
  topKeywords: string[]
  energyLevel: number // 0-100
}

export interface DiscussionThread {
  id: string
  title: string
  activity: string
  snippet: string
}

export interface CollaborationCard {
  id: string
  title: string
  owner: string
  goal: string
  status: 'Ready' | 'In Progress' | 'Blocked'
}

export interface MatchSnapshot {
  title: string
  competition: string
  venue: string
  matchClock: string
  audienceLabel: string
}

export interface BattingInnings {
  team: string
  runs: number
  wickets: number
  overs: string
  currentOver?: string
}

export interface LiveScore {
  batting: BattingInnings
  bowling: BattingInnings
  target: number
  required: number
  requiredBalls: number
  currentRunRate: number
  requiredRunRate: number
  status: 'live' | 'break' | 'ended'
  matchPhase: string
}

// ── Per-over fan mood snapshot (stored every over) ─────────────────────────
export interface OverMoodSnapshot {
  over: number                        // over number 1-20
  timestamp: number                   // unix ms
  score: string                       // e.g. "DC 87/2 (10.0)"
  dominantMood: FanMood
  team1Mood: FanMood
  team2Mood: FanMood
  energyLevel: number                 // 0-100
  t1MsgCount: number
  t2MsgCount: number
  topMessage: string                  // most intense message this over
  hypeSpike: boolean                  // true if energy > 80 or a 6/W occurred
  geminiSummary: string               // Gemini's one-line take on this over
  moodCounts: Record<FanMood, number> // how many messages per mood
}
