import type { AIInsight, ChatMessage, FanMood, InsightMode, TeamKey } from '@/types/fanpulse'

const positiveSignals = [
  'wow',
  'six',
  'fire',
  'great',
  'massive',
  'hype',
  'roaring',
  'flying',
  'love',
  'scenes',
  'boundary',
  'dominating',
  '🔥',
  '🎉',
]

const negativeSignals = ['collapse', 'bad', 'gone', 'frustrating', 'slow', 'terrible', 'out', '😡', 'trouble']

const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value))

const countHits = (text: string, dictionary: string[]) =>
  dictionary.reduce((total, token) => total + (text.includes(token) ? 1 : 0), 0)

const pickMood = (score: number, team: TeamKey, lead: TeamKey): FanMood => {
  if (score > 0.6) return 'Hyped 🔥'
  if (score > 0.35) return lead === team ? 'Confident 😎' : 'Celebrating 🎉'
  if (score > 0.05) return 'Confident 😎'
  if (score < -0.3) return lead !== team ? 'Frustrated 😤' : 'Nervous 😬'
  if (score < -0.1) return 'Tense 😰'
  return 'Confident 😎'
}

const pickMomentumLead = (t1Score: number, t2Score: number, team1: string, team2: string): string => {
  if (t1Score === t2Score) return 'Neutral'
  return t1Score > t2Score ? team1 : team2
}

const buildCommentary = (mode: InsightMode, sentiment: string, lead: TeamKey, messageCount: number) => {
  if (mode === 'Meme') {
    return `${lead === 'Neutral' ? 'The timeline' : `${lead} fans`} are posting like the match just dropped a plot twist. ${sentiment} energy across ${messageCount} live fan signals.`
  }

  if (mode === 'Broadcaster') {
    return `Audience energy is ${sentiment.toLowerCase()}, with ${lead === 'Neutral' ? 'balanced support across both teams' : `${lead} commanding the emotional edge`} from the latest ${messageCount} fan interactions.`
  }

  return `${lead === 'Neutral' ? 'Support is evenly split' : `${lead} hold the momentum edge`} as fan sentiment trends ${sentiment.toLowerCase()} across the latest ${messageCount} live messages.`
}

const extractHighlights = (messages: ChatMessage[]) =>
  messages
    .slice(0, 3)
    .map((message) => `${message.author}: ${message.text}`)

export const generateLocalInsight = (
  messages: ChatMessage[],
  mode: InsightMode,
  team1 = 'Team1',
  team2 = 'Team2',
): AIInsight => {
  const scoredMessages = messages.map((message) => {
    const normalized = message.text.toLowerCase()
    const positive = countHits(normalized, positiveSignals)
    const negative = countHits(normalized, negativeSignals)
    const excitement = positive - negative
    return { ...message, positive, negative, excitement }
  })

  const positiveTotal = scoredMessages.reduce((t, m) => t + m.positive, 0)
  const negativeTotal = scoredMessages.reduce((t, m) => t + m.negative, 0)
  const sentimentScore = clamp((positiveTotal - negativeTotal) / Math.max(messages.length, 1), -1, 1)

  const sentimentLabel =
    sentimentScore > 0.45 ? 'Explosive' : sentimentScore > 0.15 ? 'Excited' : sentimentScore < -0.2 ? 'Tense' : 'Balanced'

  // Score mentions dynamically for whichever two teams are playing
  const t1key = team1.toLowerCase()
  const t2key = team2.toLowerCase()

  const t1Mentions = scoredMessages.reduce(
    (t, m) => t + (m.team === team1 ? 2 : 0) + (m.text.toLowerCase().includes(t1key) ? 1 : 0),
    1,
  )
  const t2Mentions = scoredMessages.reduce(
    (t, m) => t + (m.team === team2 ? 2 : 0) + (m.text.toLowerCase().includes(t2key) ? 1 : 0),
    1,
  )

  const totalMomentum = t1Mentions + t2Mentions
  const momentum: Record<string, number> = {
    [team1]: Math.round((t1Mentions / totalMomentum) * 100),
    [team2]: Math.round((t2Mentions / totalMomentum) * 100),
  }
  const momentumLead = pickMomentumLead(momentum[team1], momentum[team2], team1, team2)

  const otherTeam = momentumLead === team1 ? team2 : team1

  return {
    commentary: buildCommentary(mode, sentimentLabel, momentumLead, messages.length),
    sentimentLabel,
    sentimentScore,
    momentum,
    momentumLead,
    highlights: extractHighlights(
      [...scoredMessages].sort((l, r) => r.excitement - l.excitement || l.id.localeCompare(r.id)),
    ),
    recommendedAction:
      momentumLead === 'Neutral'
        ? 'Show split-screen sentiment and push a neutral prediction card.'
        : `Trigger a ${momentumLead}-leaning highlight card and prep context-aware sponsor placement.`,
    engine: 'local-sim',
    fanbaseMood: pickMood(sentimentScore, momentumLead, momentumLead),
    personalMood: pickMood(sentimentScore + (Math.random() * 0.2 - 0.1), momentumLead, momentumLead),
    moodEmoji: sentimentScore > 0.3 ? '🔥' : sentimentScore < -0.2 ? '😤' : '😐',
    predictedWinner: momentumLead === 'Neutral' ? (Math.random() > 0.5 ? team1 : team2) : momentumLead,
    winProbability: { [team1]: momentum[team1], [team2]: momentum[team2] },
    memeText: `${momentumLead === 'Neutral' ? 'Both fanbases' : `${momentumLead} fans`} are typing at the speed of light right now 😂 The chat is more heated than the pitch.`,
    broadcastText: `Audience energy is ${sentimentLabel.toLowerCase()}, with ${momentumLead === 'Neutral' ? 'balanced support across both teams' : `${momentumLead} commanding the emotional edge`} from the latest ${messages.length} fan interactions.`,
    topKeywords: [...positiveSignals, ...negativeSignals]
      .filter((word) => messages.some((m) => m.text.toLowerCase().includes(word)))
      .slice(0, 6),
    energyLevel: clamp(Math.round(((sentimentScore + 1) / 2) * 100), 10, 100),
    // suppress unused var warning
    _otherTeam: otherTeam,
  } as AIInsight
}

const extractJsonObject = (rawText: string) => {
  const cleaned = rawText.replace(/```json|```/g, '').trim()
  const jsonStart = cleaned.indexOf('{')
  const jsonEnd = cleaned.lastIndexOf('}')

  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error('No JSON object returned by model')
  }

  return JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1)) as {
    commentary?: string
    sentimentLabel?: string
    sentimentScore?: number
    momentum?: { RCB?: number; DC?: number }
    momentumLead?: TeamKey
    highlights?: string[]
    recommendedAction?: string
  }
}

export const generateInsight = async (messages: ChatMessage[], mode: InsightMode) => {
  const localInsight = generateLocalInsight(messages, mode)
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY
  const model = import.meta.env.VITE_GEMINI_MODEL ?? 'gemini-2.0-flash'

  if (!apiKey) {
    return localInsight
  }

  const prompt = [
    'You are FanPulse AI, a sports audience intelligence assistant for a live IPL cricket match between RCB and DC.',
    `Mode: ${mode}`,
    'Return ONLY valid JSON with EXACTLY this shape (no markdown, no extra text):',
    '{"commentary":"string","sentimentLabel":"Excited","sentimentScore":0.4,"momentum":{"RCB":55,"DC":45},"momentumLead":"RCB","highlights":["string","string"],"recommendedAction":"string","fanbaseMood":"Hyped 🔥","personalMood":"Confident 😎","predictedWinner":"RCB","winProbability":{"RCB":60,"DC":40},"memeText":"funny one-liner about the fan war","broadcastText":"formal broadcast commentary sentence","topKeywords":["six","wicket","fire"],"energyLevel":75}',
    'fanbaseMood and personalMood must be one of: "Hyped 🔥","Confident 😎","Nervous 😬","Celebrating 🎉","Frustrated 😤","Trolling 😂","Tense 😰"',
    `Fan messages: ${messages.map((m) => `${m.author}(${m.team}): ${m.text}`).join(' | ')}`,
    `Local baseline: sentiment=${localInsight.sentimentLabel}, lead=${localInsight.momentumLead}`,
  ].join('\n')

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
        }),
      },
    )

    if (!response.ok) {
      throw new Error(`Gemini request failed with ${response.status}`)
    }

    const payload = await response.json()
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text

    if (!text || typeof text !== 'string') {
      throw new Error('Gemini did not return text content')
    }

    const parsed = extractJsonObject(text)

    return {
      commentary: parsed.commentary ?? localInsight.commentary,
      sentimentLabel: parsed.sentimentLabel ?? localInsight.sentimentLabel,
      sentimentScore:
        typeof parsed.sentimentScore === 'number' ? clamp(parsed.sentimentScore, -1, 1) : localInsight.sentimentScore,
      momentum: {
        RCB: clamp(parsed.momentum?.RCB ?? localInsight.momentum.RCB, 0, 100),
        DC: clamp(parsed.momentum?.DC ?? localInsight.momentum.DC, 0, 100),
      },
      momentumLead: parsed.momentumLead ?? localInsight.momentumLead,
      highlights: parsed.highlights?.length ? parsed.highlights.slice(0, 3) : localInsight.highlights,
      recommendedAction: parsed.recommendedAction ?? localInsight.recommendedAction,
      engine: 'gemini' as const,
      fanbaseMood: (parsed as any).fanbaseMood ?? localInsight.fanbaseMood,
      personalMood: (parsed as any).personalMood ?? localInsight.personalMood,
      moodEmoji: (parsed as any).moodEmoji ?? localInsight.moodEmoji,
      predictedWinner: (parsed as any).predictedWinner ?? localInsight.predictedWinner,
      winProbability: (parsed as any).winProbability ?? localInsight.winProbability,
      memeText: (parsed as any).memeText ?? localInsight.memeText,
      broadcastText: (parsed as any).broadcastText ?? localInsight.broadcastText,
      topKeywords: (parsed as any).topKeywords ?? localInsight.topKeywords,
      energyLevel: (parsed as any).energyLevel ?? localInsight.energyLevel,
    }
  } catch {
    return localInsight
  }
}
