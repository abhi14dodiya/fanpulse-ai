import type {
  ChatMessage,
  CollaborationCard,
  DiscussionThread,
  LiveScore,
  MatchSnapshot,
  ReactionKey,
  ReactionOption,
} from '@/types/fanpulse'

export const matchSnapshot: MatchSnapshot = {
  title: 'RCB vs DC · IPL 2026 Live',
  competition: '26th Match · Indian Premier League 2026',
  venue: 'M. Chinnaswamy Stadium, Bengaluru',
  matchClock: 'DC batting · 1.0 over',
  audienceLabel: '2.8M live viewers',
}

export const liveScore: LiveScore = {
  batting: { team: 'DC', runs: 2, wickets: 1, overs: '1.0', currentOver: '1 · W · 0 · 0 · 0 · 1' },
  bowling: { team: 'RCB', runs: 175, wickets: 8, overs: '20.0' },
  target: 176,
  required: 174,
  requiredBalls: 114,
  currentRunRate: 2.0,
  requiredRunRate: 9.16,
  status: 'live',
  matchPhase: '⚡ DC chasing 176 · KL Rahul & Karun Nair at crease',
}

export const reactionOptions: ReactionOption[] = [
  { emoji: '🔥', label: 'Hype' },
  { emoji: '🎉', label: 'Celebrate' },
  { emoji: '😡', label: 'Frustrated' },
]

export const initialReactionTotals: Record<ReactionKey, number> = {
  '🔥': 128,
  '🎉': 74,
  '😡': 22,
}

export const initialMessages: ChatMessage[] = [
  { id: 'm1', author: 'Priya_RCB', team: 'RCB', text: 'Bhuvneshwar with a WICKET first over! RCB defence is on!! 🔴🔥', timestampLabel: 'Just now' },
  { id: 'm2', author: 'DC_Rahul_Fan', team: 'DC', text: 'KL Rahul will take DC home. Calm and composed at the crease 💪', timestampLabel: '1m ago' },
  { id: 'm3', author: 'CricketNerd99', team: 'Neutral', text: 'RRR 9.16 — tricky but very chaseable at Chinnaswamy. Big pitch for batting.', timestampLabel: '2m ago' },
  { id: 'm4', author: 'Virat_Forever', team: 'RCB', text: 'Phil Salt gave us 63 off 38! 175 on this pitch is very defendable 🔴', timestampLabel: '3m ago' },
  { id: 'm5', author: 'DC_BluePower', team: 'DC', text: 'Axar & Kuldeep got 2 wickets each bowling RCB out. DC bowlers are 🔥', timestampLabel: '4m ago' },
  { id: 'm6', author: 'IPL_Stats', team: 'Neutral', text: 'Chinnaswamy average 2nd innings score: 168. DC need 176 — above average chase!', timestampLabel: '5m ago' },
]

export const discussionThreads: DiscussionThread[] = [
  {
    id: 't1',
    title: 'Big moment tracker',
    activity: '126 replies',
    snippet: 'Which event should auto-trigger the next insight generation?',
  },
  {
    id: 't2',
    title: 'Ad placement ideas',
    activity: '18 replies',
    snippet: 'Best sponsor moments when audience excitement spikes above the threshold.',
  },
  {
    id: 't3',
    title: 'Commentary tone presets',
    activity: '42 replies',
    snippet: 'Analyst, Meme, and Broadcaster outputs from the same fan pulse.',
  },
]

export const collaborationCards: CollaborationCard[] = [
  {
    id: 'c1',
    title: 'Auto highlight detection',
    owner: 'Product',
    goal: 'Detect the top 3 fan spikes from chat and reactions.',
    status: 'Ready',
  },
  {
    id: 'c2',
    title: 'Fan DNA labels',
    owner: 'AI',
    goal: 'Classify hype, analytical, and reactive fan personas.',
    status: 'In Progress',
  },
  {
    id: 'c3',
    title: 'Firebase live sync',
    owner: 'Platform',
    goal: 'Replace in-memory messages with Firestore snapshots.',
    status: 'Blocked',
  },
]

// ── shoutouts & boos are generated dynamically per team via src/lib/teamConfig.ts ──
// (getShoutouts(team) / getBoos(targetTeam)) — no hardcoded team names needed here.

export const quickFanPrompts = [
  'The batting team are absolutely flying after that over',
  'The bowling team needs a wicket right now',
  'This should trigger an instant momentum swing',
]

// Generic simulated moments — team slots filled from live match data at runtime
export const simulatedMoments: Array<{ text: string; team: 'batting' | 'bowling' | 'Neutral' }> = [
  { text: 'Batsman hits a FOUR through covers! Cracking shot 💥', team: 'batting' },
  { text: 'WICKET! Bowler removes the opener — bowling side fans going crazy! 🔥', team: 'bowling' },
  { text: 'SIX! Cleared the long-on boundary easily! Chase is on! ⚡', team: 'batting' },
  { text: 'Dot ball, dot ball, DOT! Bowler tightening the screws', team: 'bowling' },
  { text: 'New batsman walks in — crowd finds their voice! Contest is alive!', team: 'Neutral' },
  { text: 'FOUR! Slapped through point, this is a real contest! Required rate falling', team: 'batting' },
  { text: 'WICKET! Another one gone for batting team — bowling side right on top! 🎯', team: 'bowling' },
  { text: 'Chase pressure building — hush over the stadium. This is tense!', team: 'Neutral' },
  { text: 'SIX off the last ball of the over! Chase alive! Last 3 overs, 30 needed', team: 'batting' },
  { text: 'LAST OVER! Stadium absolutely electric right now! 🏟️', team: 'Neutral' },
]
