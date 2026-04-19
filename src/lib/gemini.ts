import type { ChatMessage, FanMood, TeamKey } from '@/types/fanpulse'

const getKey = () => import.meta.env.VITE_GEMINI_API_KEY ?? ''
const getModel = () => import.meta.env.VITE_GEMINI_MODEL ?? 'gemini-2.0-flash'

// ── Instant local sentiment — no API needed ────────────────────────────────
const MOOD_KEYWORDS: Array<{ mood: FanMood; keys: string[]; intensity: number }> = [
  { mood: 'Celebrating 🎉', keys: ['six', '6!', 'four', '4!', 'boundary', 'maximum', 'winner', 'won', 'yes!', '🎉', '🥳', 'century', 'brilliant'], intensity: 88 },
  { mood: 'Hyped 🔥',       keys: ['fire', '🔥', 'unstoppable', 'beast', 'legend', 'smash', 'power', 'flying', 'electric', 'incredible', '!!!'], intensity: 82 },
  { mood: 'Confident 😎',   keys: ['easy', 'win', 'dominate', 'sorted', 'cruise', 'comfortable', 'no worries', 'lock it', 'relax'], intensity: 65 },
  { mood: 'Nervous 😬',     keys: ['hope', 'please', 'close', 'nervous', 'pray', 'tight', 'cant watch', "can't watch", 'fingers crossed'], intensity: 72 },
  { mood: 'Tense 😰',       keys: ['required', 'need', 'balls left', 'run rate', 'pressure', 'panic', 'rrr', 'rpo', 'must'], intensity: 78 },
  { mood: 'Frustrated 😤',  keys: ['dropped', 'missed', 'why', 'ugh', 'terrible', 'waste', 'disaster', 'gone', 'rubbish', 'bad call', '😤'], intensity: 80 },
  { mood: 'Trolling 😂',    keys: ['😂', 'lol', 'haha', 'lmao', 'boo', 'trash', 'cope', 'imagine', 'dead', 'nah bro', 'crying'], intensity: 55 },
]
const MOOD_REPLIES: Record<FanMood, string> = {
  'Celebrating 🎉': "Class is permanent! 🏏✨",
  'Hyped 🔥':       "Stadium is on FIRE right now! ⚡🔥",
  'Confident 😎':   "That's the mindset of champions! 💪",
  'Nervous 😬':     "One ball at a time — we got this! 🙏",
  'Tense 😰':       "Breathe... the game's not over! 🎯",
  'Frustrated 😤':  "Keep the faith, momentum shifts fast! 💥",
  'Trolling 😂':    "Talk is cheap — watch the scoreboard 😂",
}

export function getLocalMood(text: string): MessageAnalysis {
  const t = text.toLowerCase()
  let best: FanMood = 'Hyped 🔥'
  let bestIntensity = 55
  for (const { mood, keys, intensity } of MOOD_KEYWORDS) {
    if (keys.some(k => t.includes(k))) { best = mood; bestIntensity = intensity; break }
  }
  // Extra intensity for exclamation marks
  const excl = (text.match(/!/g) ?? []).length
  return {
    mood: best,
    suggestedReply: MOOD_REPLIES[best],
    intensity: Math.min(99, bestIntensity + excl * 4),
  }
}

async function callGemini(prompt: string): Promise<string> {
  const key = getKey()
  if (!key) return ''
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${getModel()}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.9, maxOutputTokens: 300 },
        }),
      }
    )
    if (!res.ok) return ''
    const data = await res.json()
    return (data.candidates?.[0]?.content?.parts?.[0]?.text ?? '').trim()
  } catch {
    return ''
  }
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    const clean = raw.replace(/```json\n?|```\n?/g, '').trim()
    const s = clean.indexOf('{')
    const e = clean.lastIndexOf('}')
    if (s === -1 || e === -1) return fallback
    return JSON.parse(clean.slice(s, e + 1)) as T
  } catch {
    return fallback
  }
}

export interface MessageAnalysis {
  mood: FanMood
  suggestedReply: string
  intensity: number
}

export interface MatchPrediction {
  winProbT1: number    // team1 win %
  winProbT2: number    // team2 win %
  predictedWinner: TeamKey
  predictionText: string
  nextOverRuns: number
  wicketRisk: string
  keyFactor: string
}

export interface FanWarResult {
  warWinner: TeamKey
  warScore: string
  team1Mood: FanMood   // batting team mood
  team2Mood: FanMood   // bowling team mood
  crowdVerdict: string
  vibeScore: number
}

/** Called on every fan message sent — shows inline mood badge.
 *  Returns local result instantly; Gemini refines it asynchronously. */
export async function analyzeMessage(
  text: string,
  team: TeamKey,
  context: string
): Promise<MessageAnalysis> {
  const local = getLocalMood(text)
  const raw = await callGemini(
    `Live IPL fan sentiment. Fan supports: ${team}.\nMessage: "${text}"\nContext: ${context}\n` +
    `Return ONLY JSON: {"mood":"Hyped 🔥","suggestedReply":"witty cricket reply under 12 words","intensity":80}\n` +
    `mood must be one of: "Hyped 🔥" "Confident 😎" "Nervous 😬" "Celebrating 🎉" "Frustrated 😤" "Trolling 😂" "Tense 😰"`
  )
  return safeJson(raw, local)
}

export interface FanRoomContext {
  team1: string
  team2: string
  topT1Message: string   // hottest message from team1 fans
  topT2Message: string   // hottest message from team2 fans
  reactionCount: number  // total reactions fired in last 30s
  phase: string          // e.g. 'Death overs · 2 overs left'
}

/** Called on every SIX, WICKET, or over completion — combines real ball + fan room energy */
export async function generateBallCommentary(
  outcome: string,
  over: string,
  score: string,
  fanCtx: FanRoomContext
): Promise<string> {
  const prompt = [
    `You are an electric IPL cricket commentator fusing real match action with live fan room energy.`,
    `Ball: ${outcome} | Over: ${over} | Score: ${score} | Phase: ${fanCtx.phase}`,
    `${fanCtx.team1} fans screaming: "${fanCtx.topT1Message}"`,
    `${fanCtx.team2} fans responding: "${fanCtx.topT2Message}"`,
    `Fan room just fired ${fanCtx.reactionCount} reactions in 30 seconds!`,
    `Write ONE punchy commentary sentence (max 18 words) that weaves BOTH the actual ball AND the fan crowd energy together.`,
    `Present tense, broadcast style, can include fan emotion. Return ONLY the sentence, no quotes.`,
  ].join('\n')
  const text = await callGemini(prompt)
  // Local fallback — still weaves fan energy in
  if (!text) {
    const energyWord = fanCtx.reactionCount > 30 ? 'ELECTRIC' : fanCtx.reactionCount > 15 ? 'buzzing' : 'alive'
    return `${outcome} — the stadium is ${energyWord} and ${fanCtx.team1} fans are losing their minds!`
  }
  return text
}

/** Called after each over — shown in Analytics tab as win prediction */
export async function predictMatchOutcome(
  score: string,
  required: number,
  ballsLeft: number,
  recentMessages: string[],
  team1 = 'Team1',
  team2 = 'Team2',
): Promise<MatchPrediction> {
  const raw = await callGemini(
    `Cricket match prediction AI for live IPL.\n` +
    `${score} | Need: ${required} off ${ballsLeft} balls | Teams: ${team1} vs ${team2}\n` +
    `Fan chat pulse: ${recentMessages.slice(0, 4).join(' / ')}\n` +
    `Return ONLY JSON: {"winProbT1":40,"winProbT2":60,"predictedWinner":"${team2}","predictionText":"prediction under 15 words","nextOverRuns":9,"wicketRisk":"low","keyFactor":"brief factor"}`
  )
  return safeJson(raw, {
    winProbT1: 42,
    winProbT2: 58,
    predictedWinner: team2 as TeamKey,
    predictionText: `${team2} cruising — required rate well in control`,
    nextOverRuns: 8,
    wicketRisk: 'low',
    keyFactor: 'Required rate under control',
  })
}

/** Called every 40s — shown in Meme tab as fan war analysis */
export async function analyzeFanWar(messages: ChatMessage[], team1 = 'Team1', team2 = 'Team2'): Promise<FanWarResult> {
  const t1 = messages.filter(m => m.team === team1).slice(0, 5).map(m => m.text).join(' | ')
  const t2 = messages.filter(m => m.team === team2).slice(0, 5).map(m => m.text).join(' | ')
  const raw = await callGemini(
    `Analyze live cricket fan battle in chat.\n${team1} fans: "${t1}"\n${team2} fans: "${t2}"\n` +
    `Return ONLY JSON: {"warWinner":"${team2}","warScore":"${team1} 40% vs ${team2} 60%","team1Mood":"Hyped 🔥","team2Mood":"Confident 😎","crowdVerdict":"one vivid sentence","vibeScore":72}`
  )
  return safeJson(raw, {
    warWinner: team2 as TeamKey,
    warScore: `${team1} 45% vs ${team2} 55%`,
    team1Mood: 'Hyped 🔥' as FanMood,
    team2Mood: 'Confident 😎' as FanMood,
    crowdVerdict: 'Both fanbases going all out tonight',
    vibeScore: 70,
  })
}

/** Improve user's message draft — AI enhance button */
export async function enhanceMessage(
  draft: string,
  team: TeamKey,
  recentMessages: string[]
): Promise<string> {
  const text = await callGemini(
    `${team} fan in live IPL cricket chat. Make this message punchier and funnier.\n` +
    `Original: "${draft}"\nRecent chat: ${recentMessages.join(' | ')}\n` +
    `Return ONLY the improved message, max 20 words, no quotes, cricket fan energy.`
  )
  return text || draft
}

/** Generate meme caption for big moments — Meme tab */
export async function generateMemeCaption(event: string, score: string): Promise<string> {
  const text = await callGemini(
    `Funny cricket meme caption max 20 words.\nEvent: "${event}" | Score: ${score}\n` +
    `Cricket fan internet humor, emoji welcome. Return ONLY the caption.`
  )
  return text || `When ${event} hits different 😂🏏`
}

/** Gemini-powered full insight — triggered by "Analyze Now" button */
export async function generateGeminiInsight(
  messages: ChatMessage[],
  score: string,
  userTeam: TeamKey,
  team1 = 'Team1',
  team2 = 'Team2',
): Promise<string> {
  const raw = await callGemini(
    `FanPulse AI: deep analysis of a live IPL cricket fan room.\n` +
    `Match: ${team1} vs ${team2} | ${score} | User is a ${userTeam} fan\n` +
    `Messages: ${messages.slice(0, 10).map(m => `${m.author}(${m.team}): ${m.text}`).join(' | ')}\n` +
    `Return ONLY JSON: {` +
    `"commentary":"string","sentimentLabel":"Excited","sentimentScore":0.4,` +
    `"momentum":{"${team1}":45,"${team2}":55},"momentumLead":"${team2}","highlights":["s1","s2","s3"],` +
    `"recommendedAction":"string","fanbaseMood":"Hyped 🔥","personalMood":"Confident 😎",` +
    `"moodEmoji":"🔥","predictedWinner":"${team2}","winProbability":{"${team1}":42,"${team2}":58},` +
    `"memeText":"funny fan war caption","broadcastText":"formal commentary sentence",` +
    `"topKeywords":["six","wicket","chase"],"energyLevel":78}`
  )
  return raw
}

// ── Per-over fan mood analysis (runs at the end of each over) ─────────────
export interface OverMoodResult {
  dominantMood: FanMood
  team1Mood: FanMood
  team2Mood: FanMood
  energyLevel: number
  hypeSpike: boolean
  geminiSummary: string
}

export async function analyzeOverMood(
  messages: ChatMessage[],
  overNumber: number,
  scoreCtx: string,
  team1: string,
  team2: string,
): Promise<OverMoodResult> {
  const recentMsgs = messages.slice(0, 12)
  const t1 = recentMsgs.filter(m => m.team === team1).slice(0, 4).map(m => m.text).join(' | ')
  const t2 = recentMsgs.filter(m => m.team === team2).slice(0, 4).map(m => m.text).join(' | ')
  const allText = recentMsgs.map(m => m.text).join(' ')
  // Get local baseline first (instant, no API)
  const localDominant = getLocalMood(allText).mood
  const raw = await callGemini(
    `End of over ${overNumber} in IPL match. Score: ${scoreCtx}\n` +
    `${team1} fan messages this over: "${t1 || 'quiet'}"\n` +
    `${team2} fan messages this over: "${t2 || 'quiet'}"\n` +
    `Analyze the emotional state of BOTH fanbases at the END of over ${overNumber}.\n` +
    `Return ONLY JSON: {"dominantMood":"Hyped 🔥","team1Mood":"Nervous 😬","team2Mood":"Confident 😎","energyLevel":78,"hypeSpike":false,"geminiSummary":"one vivid sentence about the fan room this over"}\n` +
    `mood options: "Hyped 🔥" "Confident 😎" "Nervous 😬" "Celebrating 🎉" "Frustrated 😤" "Trolling 😂" "Tense 😰"`
  )
  return safeJson<OverMoodResult>(raw, {
    dominantMood: localDominant,
    team1Mood: 'Nervous 😬' as FanMood,
    team2Mood: 'Confident 😎' as FanMood,
    energyLevel: 65,
    hypeSpike: false,
    geminiSummary: `Over ${overNumber} complete — fans are watching every ball.`,
  })
}

// ── Gemini proactively asks a fan question ────────────────────────────────
export async function geminiAskFans(
  scoreCtx: string,
  team1: string,
  team2: string,
  recentMessages: string[],
): Promise<string> {
  const raw = await callGemini(
    `You are an AI cricket host inside a live IPL fan chat room. ${team1} vs ${team2}.\n` +
    `Current match: ${scoreCtx}\n` +
    `Recent fan chat: ${recentMessages.slice(0, 4).join(' | ')}\n` +
    `Ask the fans ONE short, punchy, engaging question (max 15 words) that sparks debate.\n` +
    `It should be about THIS match's situation. Can be cheeky or dramatic.\n` +
    `Return ONLY the question text, no quotes, no context.`
  )
  const fallbacks = [
    `Who's winning the fan war tonight — ${team1} or ${team2}? 🔥`,
    `Can ${team1} pull off a miracle or is this over? 🏏`,
    `Which fan base is louder right now — vote with your reactions!`,
    `Is this chase realistic or are we just living in hope? 😅`,
    `Name one player who can change this game right now 👇`,
  ]
  return raw || fallbacks[Math.floor(Math.random() * fallbacks.length)]
}

// ── Gemini responds directly to a fan's message ──────────────────────────
export async function geminiRespondToFan(
  fanMessage: string,
  fanTeam: string,
  scoreCtx: string,
  team1: string,
  team2: string,
): Promise<string> {
  const raw = await callGemini(
    `You are an electric, opinionated AI cricket commentator in a live IPL fan room.\n` +
    `A ${fanTeam} fan just said: "${fanMessage}"\n` +
    `Current match: ${scoreCtx} (${team1} vs ${team2})\n` +
    `Respond directly to this fan in ONE sentence (max 18 words). Be witty, punchy, and cricket-smart.\n` +
    `You can agree, disagree, or add a surprising take. Include match context.\n` +
    `Return ONLY your response sentence, no quotes, no "AI says".`
  )
  if (!raw) {
    const takes = [
      `Bold take! Let's see if the scoreboard agrees with you 🏏`,
      `Your ${fanTeam} loyalty is showing — but the data tells a different story! 📊`,
      `That's the kind of energy that wins fan wars! Keep it coming 🔥`,
    ]
    return takes[Math.floor(Math.random() * takes.length)]
  }
  return raw
}
