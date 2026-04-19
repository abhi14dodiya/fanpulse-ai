// ─── IPL Team Configuration ───────────────────────────────────────────────────
// Single source of truth for all team metadata.
// Add new teams here — the rest of the app reads from this map.

export interface TeamConfig {
  fullName: string
  primary: string      // main brand colour (hex)
  secondary: string    // accent / glow colour (hex)
  bg: string           // translucent card background
  emoji: string
  players: string[]    // key players shown on team-select card
  tagline: string
}

export const TEAM_CONFIGS: Record<string, TeamConfig> = {
  RCB: {
    fullName: 'Royal Challengers Bengaluru',
    primary: '#ef4444',
    secondary: '#fca5a5',
    bg: 'rgba(239,68,68,0.12)',
    emoji: '🔴',
    players: ['Virat Kohli', 'Phil Salt', 'Hazlewood'],
    tagline: 'Play Bold. Always.',
  },
  DC: {
    fullName: 'Delhi Capitals',
    primary: '#3b82f6',
    secondary: '#93c5fd',
    bg: 'rgba(59,130,246,0.12)',
    emoji: '🔵',
    players: ['KL Rahul', 'Axar Patel', 'David Miller'],
    tagline: 'Dil Dilli! 💙',
  },
  MI: {
    fullName: 'Mumbai Indians',
    primary: '#1d4ed8',
    secondary: '#60a5fa',
    bg: 'rgba(29,78,216,0.12)',
    emoji: '💙',
    players: ['Rohit Sharma', 'Hardik Pandya', 'Jasprit Bumrah'],
    tagline: 'Duniya Hila Denge! 💙',
  },
  CSK: {
    fullName: 'Chennai Super Kings',
    primary: '#fbbf24',
    secondary: '#fde68a',
    bg: 'rgba(251,191,36,0.12)',
    emoji: '💛',
    players: ['MS Dhoni', 'Ruturaj Gaikwad', 'Jadeja'],
    tagline: 'Whistle Podu! 🦁',
  },
  KKR: {
    fullName: 'Kolkata Knight Riders',
    primary: '#7c3aed',
    secondary: '#c4b5fd',
    bg: 'rgba(124,58,237,0.12)',
    emoji: '💜',
    players: ['Shreyas Iyer', 'Andre Russell', 'Sunil Narine'],
    tagline: 'Korbo Lorbo Jeetbo! 💜',
  },
  SRH: {
    fullName: 'Sunrisers Hyderabad',
    primary: '#f97316',
    secondary: '#fdba74',
    bg: 'rgba(249,115,22,0.12)',
    emoji: '🧡',
    players: ['Pat Cummins', 'Heinrich Klaasen', 'Travis Head'],
    tagline: 'Orange Army Rise! 🔥',
  },
  PBKS: {
    fullName: 'Punjab Kings',
    primary: '#dc2626',
    secondary: '#fca5a5',
    bg: 'rgba(220,38,38,0.12)',
    emoji: '❤️',
    players: ['Shikhar Dhawan', 'Sam Curran', 'Arshdeep Singh'],
    tagline: 'Sadda Punjab! ❤️',
  },
  RR: {
    fullName: 'Rajasthan Royals',
    primary: '#ec4899',
    secondary: '#f9a8d4',
    bg: 'rgba(236,72,153,0.12)',
    emoji: '💗',
    players: ['Sanju Samson', 'Jos Buttler', 'Yuzvendra Chahal'],
    tagline: 'Halla Bol! 💗',
  },
  GT: {
    fullName: 'Gujarat Titans',
    primary: '#0ea5e9',
    secondary: '#7dd3fc',
    bg: 'rgba(14,165,233,0.12)',
    emoji: '🩵',
    players: ['Shubman Gill', 'Hardik Pandya', 'Mohammed Shami'],
    tagline: 'Aava De! 🩵',
  },
  LSG: {
    fullName: 'Lucknow Super Giants',
    primary: '#10b981',
    secondary: '#6ee7b7',
    bg: 'rgba(16,185,129,0.12)',
    emoji: '💚',
    players: ['KL Rahul', 'Marcus Stoinis', 'Ravi Bishnoi'],
    tagline: 'Lucknow Ki Shaan! 💚',
  },
}

// Fallback for unknown teams
const FALLBACK: TeamConfig = {
  fullName: 'Unknown Team',
  primary: '#94a3b8',
  secondary: '#cbd5e1',
  bg: 'rgba(148,163,184,0.12)',
  emoji: '⚪',
  players: [],
  tagline: 'Play Hard!',
}

export function getTeamConfig(team: string): TeamConfig {
  return TEAM_CONFIGS[team?.toUpperCase()] ?? FALLBACK
}

export function getTeamColor(team: string): string {
  return getTeamConfig(team).primary
}

export function getTeamEmoji(team: string): string {
  return getTeamConfig(team).emoji
}

export function getTeamFullName(team: string): string {
  return getTeamConfig(team).fullName
}

// Generate shoutout lines for any team dynamically
export function getShoutouts(team: string): string[] {
  const cfg = getTeamConfig(team)
  return [
    `${cfg.emoji} ${team} are absolutely DOMINATING right now! ${cfg.tagline} 🔥`,
    `💪 ${cfg.players[0] ?? team} is in beast mode tonight! Nothing stopping us!`,
    `${cfg.emoji} ${cfg.fullName} — this is OUR match! Chat is going WILD! ⚡`,
    `🏏 ${team} fans stand UP! Best team in the IPL and we KNOW it! 🎉`,
  ]
}

// Generate boo lines targeting the opposition
export function getBoos(targetTeam: string): string[] {
  const cfg = getTeamConfig(targetTeam)
  return [
    `😂 ${cfg.emoji} ${targetTeam} fans watching their team bottle it again 💀`,
    `👋 Bye bye ${targetTeam} — you're getting outclassed tonight! See you next season! 😂`,
    `😬 ${targetTeam} playing like it's a practice match... classic ${targetTeam} 💀`,
    `🫡 ${cfg.players[0] ?? 'Their captain'} looking clueless out there. Tragic honestly 😂`,
  ]
}
