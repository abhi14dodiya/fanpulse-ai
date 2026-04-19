import { Component, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import FanAnalyticsPanel from '@/components/FanAnalyticsPanel'
import InsightPanel from '@/components/InsightPanel'
import LiveRoom from '@/components/LiveRoom'
import LiveScoreTicker from '@/components/LiveScoreTicker'
import StrategyBoard from '@/components/StrategyBoard'
import TeamSelectScreen from '@/components/TeamSelectScreen'
import { collaborationCards, discussionThreads, initialMessages, initialReactionTotals, reactionOptions } from '@/data/mock'
import { analyzeMessage, analyzeFanWar, analyzeOverMood, enhanceMessage, generateBallCommentary, generateGeminiInsight, geminiAskFans, geminiRespondToFan, getLocalMood, predictMatchOutcome } from '@/lib/gemini'
import type { FanWarResult, FanRoomContext, MatchPrediction, MessageAnalysis } from '@/lib/gemini'
import type { WinProbSnap } from '@/components/InsightPanel'
import { generateLocalInsight } from '@/lib/insights'
import { getTeamEmoji, getShoutouts, getBoos } from '@/lib/teamConfig'
import { useLiveCricket } from '@/hooks/useLiveCricket'
import { useLiveMatch } from '@/hooks/useLiveMatch'
import type { AIInsight, ChatMessage, OverMoodSnapshot, ReactionKey, TeamKey } from '@/types/fanpulse'

class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null }
  static getDerivedStateFromError(e: Error) { return { error: e.message } }
  render() {
    if (this.state.error) return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#07111f', color: '#f8fafc', gap: 16, padding: 24, fontFamily: 'sans-serif' }}>
        <div style={{ fontSize: '2rem' }}>⚠️</div>
        <strong>Something crashed — click below to fix</strong>
        <code style={{ fontSize: '0.8rem', color: '#94a3b8', maxWidth: 500, textAlign: 'center' }}>{this.state.error}</code>
        <button onClick={() => { localStorage.clear(); location.reload() }} style={{ padding: '10px 24px', borderRadius: 999, background: '#2563eb', color: '#fff', border: 0, cursor: 'pointer', fontSize: '1rem' }}>Clear &amp; Reload</button>
      </div>
    )
    return this.props.children
  }
}

const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`

function App() {
  // ── Live match data from API (auto-detects current IPL match) ────────────
  const { matchInfo, score: apiScore, usingLiveData, lastUpdated } = useLiveCricket()
  const team1 = matchInfo.team1Short   // e.g. 'RCB'
  const team2 = matchInfo.team2Short   // e.g. 'DC'
  const VALID_TEAMS: TeamKey[] = useMemo(() => [team1, team2, 'Neutral'], [team1, team2])

  const [userTeam, setUserTeam] = useState<TeamKey | null>(() => {
    const s = localStorage.getItem('fp_team') as TeamKey | null
    // Validate stored team against current match — clear stale value
    return s && [team1, team2, 'Neutral'].includes(s) ? s : null
  })
  const [fanName, setFanName] = useState(() => localStorage.getItem('fp_name') ?? '')
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [draft, setDraft] = useState('')
  const [reactionTotals, setReactionTotals] = useState<Record<ReactionKey, number>>(initialReactionTotals)
  const [fanCount, setFanCount] = useState(2347)
  const [insight, setInsight] = useState<AIInsight>(() => generateLocalInsight(initialMessages, 'Analyst', team1, team2))
  const [isGenerating, setIsGenerating] = useState(false)
  const [isEnhancing, setIsEnhancing] = useState(false)
  const [ballCommentary, setBallCommentary] = useState('')
  const [prediction, setPrediction] = useState<MatchPrediction | null>(null)
  const [fanWar, setFanWar] = useState<FanWarResult | null>(null)
  const [messageAnalyses, setMessageAnalyses] = useState<Record<string, MessageAnalysis>>({})
  const [winProbHistory, setWinProbHistory] = useState<WinProbSnap[]>([])
  const [overMoodHistory, setOverMoodHistory] = useState<OverMoodSnapshot[]>([])
  const [geminiAsking, setGeminiAsking] = useState(false)
  const reactionCountRef = useRef(0)
  const lastGeminiAskRef = useRef(0)
  const overMoodRef = useRef<OverMoodSnapshot[]>([])
  overMoodRef.current = overMoodHistory

  // Simulation seeded from live API score; resyncs every 30 s
  const { score: liveScore, latestBall } = useLiveMatch(apiScore)
  const shoutoutRef = useRef(0)
  const booRef = useRef(0)
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const liveScoreRef = useRef(liveScore)
  liveScoreRef.current = liveScore
  // Always use real API score for context — never drifted simulation
  const apiScoreRef = useRef(apiScore)
  apiScoreRef.current = apiScore

  const handleTeamSelect = (team: TeamKey, name: string) => {
    localStorage.setItem('fp_team', team)
    localStorage.setItem('fp_name', name)
    setUserTeam(team)
    setFanName(name)
  }

  // ── Ball-by-ball injection + Gemini commentary ───────────────
  useEffect(() => {
    if (!latestBall) return
    const isHighlight = latestBall.outcome === '6' || latestBall.outcome === 'W'
    const isOverEnd = latestBall.ballInOver === 6
    // A wicket benefits the bowling team; a boundary benefits the batting team
    const msgTeam = latestBall.outcome === 'W' ? liveScoreRef.current.bowling.team : liveScoreRef.current.batting.team

    setMessages(prev => [{
      id: `ball-${Date.now()}`,
      author: '🏏 Match Feed',
      team: msgTeam,
      text: `${latestBall.over}.${latestBall.ballInOver} | ${latestBall.description}`,
      timestampLabel: 'Live',
    }, ...prev.slice(0, 28)])

    setFanCount(c => c + Math.floor(Math.random() * 60 - 20))
    setReactionTotals(prev => ({
      ...prev,
      '🔥': prev['🔥'] + (isHighlight ? Math.floor(Math.random() * 25 + 10) : Math.floor(Math.random() * 4 + 1)),
    }))

    // Gemini: commentary on highlights + over ends
    if (isHighlight || isOverEnd) {
      const sc = apiScoreRef.current  // always use real API score, not simulated
      const scoreCtx = sc.target
        ? `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) chasing ${sc.target}, need ${sc.required} off ${sc.requiredBalls} balls`
        : `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) — 1st innings`
      const allMsgs = messagesRef.current.filter(m => m.author !== '🏏 Match Feed')
      const t1Msgs = allMsgs.filter(m => m.team === team1)
      const t2Msgs = allMsgs.filter(m => m.team === team2)
      const fanCtx: FanRoomContext = {
        team1, team2,
        topT1Message: t1Msgs[0]?.text ?? `Come on ${team1}! 🔥`,
        topT2Message: t2Msgs[0]?.text ?? `Let's go ${team2}! 💪`,
        reactionCount: reactionCountRef.current,
        phase: sc.matchPhase,
      }
      reactionCountRef.current = 0  // reset window
      generateBallCommentary(latestBall.description, `${latestBall.over}.${latestBall.ballInOver}`, scoreCtx, fanCtx)
        .then(c => { if (c) setBallCommentary(c) })
    }

    // Gemini: predict after each over
    if (isOverEnd) {
      const sc = apiScoreRef.current  // real score
      const scoreCtx = sc.target
        ? `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) chasing ${sc.target}, need ${sc.required} off ${sc.requiredBalls} balls`
        : `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) — 1st innings`
      predictMatchOutcome(scoreCtx, sc.required, sc.requiredBalls, messagesRef.current.slice(0, 5).map(m => m.text), team1, team2)
        .then(p => {
          if (p) {
            setPrediction(p)
            setWinProbHistory(prev => [...prev.slice(-30), { label: `${sc.batting.overs}`, t1: p.winProbT1, t2: p.winProbT2 }])
          }
        })

      // Capture per-over fan mood snapshot
      const overNum = latestBall.over + 1
      const overMsgs = messagesRef.current.slice(0, 15)
      const moodCounts: Record<string, number> = {}
      overMsgs.forEach(m => {
        const mood = getLocalMood(m.text).mood
        moodCounts[mood] = (moodCounts[mood] ?? 0) + 1
      })
      const topMsg = overMsgs.filter(m => m.author !== '🏏 Match Feed')[0]?.text ?? ''
      const scoreStr = `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov)`

      analyzeOverMood(overMsgs, overNum, scoreCtx, team1, team2).then(result => {
        const snapshot: OverMoodSnapshot = {
          over: overNum,
          timestamp: Date.now(),
          score: scoreStr,
          dominantMood: result.dominantMood,
          team1Mood: result.team1Mood,
          team2Mood: result.team2Mood,
          energyLevel: result.energyLevel,
          t1MsgCount: overMsgs.filter(m => m.team === team1).length,
          t2MsgCount: overMsgs.filter(m => m.team === team2).length,
          topMessage: topMsg,
          hypeSpike: result.hypeSpike || isHighlight,
          geminiSummary: result.geminiSummary,
          moodCounts: moodCounts as OverMoodSnapshot['moodCounts'],
        }
        setOverMoodHistory(prev => [...prev, snapshot])
      })

      // Gemini proactively asks fans a question every ~2 overs
      const now = Date.now()
      if (now - lastGeminiAskRef.current > 120_000) {
        lastGeminiAskRef.current = now
        setGeminiAsking(true)
        geminiAskFans(scoreCtx, team1, team2, messagesRef.current.slice(0, 4).map(m => m.text))
          .then(q => {
            setGeminiAsking(false)
            setMessages(prev => [{
              id: `gemini-q-${Date.now()}`,
              author: '🤖 Gemini AI',
              team: 'Neutral',
              text: q,
              timestampLabel: 'Just now',
            }, ...prev.slice(0, 28)])
          })
      }
    }
  }, [latestBall])

  // ── Update local insight on each new message ─────────────────
  useEffect(() => {
    setInsight(generateLocalInsight(messages, 'Analyst', team1, team2))
  }, [messages, team1, team2])

  // ── Fan war analysis every 45s ────────────────────────────────
  useEffect(() => {
    const timer = setInterval(() => {
      if (messagesRef.current.length >= 5) {
        analyzeFanWar(messagesRef.current, team1, team2).then(w => { if (w) setFanWar(w) })
      }
    }, 45000)
    return () => clearInterval(timer)
  }, [])

  const totalReactions = useMemo(
    () => (Object.values(reactionTotals) as number[]).reduce((t, c) => t + c, 0),
    [reactionTotals]
  )

  // ── Handlers ──────────────────────────────────────────────────
  const handleSend = () => {
    if (!draft.trim() || !userTeam) return
    const id = makeId()
    const text = draft.trim()
    setMessages(prev => [{ id, author: fanName || 'You', team: userTeam, text, timestampLabel: 'Just now' }, ...prev.slice(0, 28)])
    setDraft('')
    // Instant local analysis — shows immediately without API
    const localA = getLocalMood(text)
    setMessageAnalyses(prev => ({ ...prev, [id]: localA }))
    // Refine with Gemini async
    const ctx = messages.slice(0, 3).map(m => `${m.author}: ${m.text}`).join('; ')
    analyzeMessage(text, userTeam, ctx).then(a => setMessageAnalyses(prev => ({ ...prev, [id]: a })))

    // If fan mentions @gemini or asks a question, Gemini responds directly
    const lower = text.toLowerCase()
    const mentionsGemini = lower.includes('@gemini') || lower.includes('gemini') || lower.includes('ai thinks') || lower.includes('what do you think')
    const isQuestion = text.endsWith('?') || lower.startsWith('who') || lower.startsWith('will') || lower.startsWith('can') || lower.startsWith('should')
    if (mentionsGemini || isQuestion) {
      const sc = apiScoreRef.current
      const scoreCtx = sc.target
        ? `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) chasing ${sc.target}, need ${sc.required} off ${sc.requiredBalls} balls`
        : `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) — 1st innings`
      geminiRespondToFan(text, userTeam, scoreCtx, team1, team2).then(reply => {
        if (reply) {
          setMessages(prev => [{
            id: `gemini-r-${Date.now()}`,
            author: '🤖 Gemini AI',
            team: 'Neutral',
            text: reply,
            timestampLabel: 'Just now',
          }, ...prev.slice(0, 28)])
        }
      })
    }
  }

  const handleEnhanceDraft = async () => {
    if (!draft.trim() || !userTeam) return
    setIsEnhancing(true)
    const enhanced = await enhanceMessage(draft, userTeam, messages.slice(0, 3).map(m => m.text))
    if (enhanced) setDraft(enhanced)
    setIsEnhancing(false)
  }

  const handleShoutout = () => {
    if (!userTeam || userTeam === 'Neutral') return
    const list = getShoutouts(userTeam)
    const text = list[shoutoutRef.current++ % list.length]
    const id = makeId()
    setMessages(prev => [{ id, author: fanName || 'You', team: userTeam, text, timestampLabel: 'Just now' }, ...prev.slice(0, 28)])
    const localA = getLocalMood(text)
    setMessageAnalyses(prev => ({ ...prev, [id]: localA }))
    analyzeMessage(text, userTeam, '').then(a => setMessageAnalyses(prev => ({ ...prev, [id]: a })))
  }

  const handleBoo = () => {
    if (!userTeam || userTeam === 'Neutral') return
    const other = VALID_TEAMS.find(t => t !== userTeam && t !== 'Neutral') ?? team2
    const list = getBoos(other)
    const text = list[booRef.current++ % list.length]
    setMessages(prev => [{ id: makeId(), author: `${userTeam} Fan 😏`, team: other, text, timestampLabel: 'Just now' }, ...prev.slice(0, 28)])
  }

  const handleReaction = (reaction: ReactionKey) => {
    reactionCountRef.current += 1
    setReactionTotals(prev => ({ ...prev, [reaction]: prev[reaction] + 1 }))
  }

  const handleReactToMessage = () => {
    setReactionTotals(prev => ({ ...prev, '🔥': prev['🔥'] + 1 }))
  }

  const handleGenerateInsight = async () => {
    setIsGenerating(true)
    try {
      const sc = apiScoreRef.current
      const scoreCtx = sc.target
        ? `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) chasing ${sc.target}, need ${sc.required} off ${sc.requiredBalls} balls`
        : `${sc.batting.team} ${sc.batting.runs}/${sc.batting.wickets} (${sc.batting.overs} ov) — 1st innings`
      const raw = await generateGeminiInsight(messages, scoreCtx, userTeam ?? 'Neutral', team1, team2)
      if (raw) {
        try {
          const clean = raw.replace(/```json\n?|```\n?/g, '').trim()
          const s = clean.indexOf('{'), e = clean.lastIndexOf('}')
          const parsed = JSON.parse(clean.slice(s, e + 1))
          setInsight({ ...generateLocalInsight(messages, 'Analyst', team1, team2), ...parsed, engine: 'gemini' as const })
        } catch {
          setInsight(prev => ({ ...prev, engine: 'gemini' as const }))
        }
      }
    } finally {
      setIsGenerating(false)
    }
  }

  if (!userTeam) return <TeamSelectScreen matchInfo={matchInfo} onSelect={handleTeamSelect} />

  return (
    <div className="app-shell">
      <div className="topbar">
        <div>
          <span className="eyebrow">⚡ Google Hackathon · FanPulse AI · Powered by Gemini</span>
          <p className={`topbar-title topbar-title-${userTeam.toLowerCase()}`}>
            {getTeamEmoji(userTeam)} {fanName} · {userTeam} Fan
          </p>
        </div>
        <div className="topbar-stats">
          <div className="topbar-stat"><strong>{messages.length}</strong><span>Live signals</span></div>
          <div className="topbar-stat"><strong>{totalReactions}</strong><span>Reactions</span></div>
          <div className="topbar-stat"><strong>{fanCount.toLocaleString()}</strong><span>Fans online</span></div>
          <button type="button" className="switch-team-btn" onClick={() => { localStorage.clear(); setUserTeam(null) }}>Switch Team</button>
        </div>
      </div>

      <LiveScoreTicker score={apiScore} fanCount={fanCount} latestBall={latestBall} ballCommentary={ballCommentary} usingLiveData={usingLiveData} lastUpdated={lastUpdated} matchInfo={matchInfo} />

      <main className="layout">
        <LiveRoom
          draft={draft}
          messages={messages}
          userTeam={userTeam}
          fanName={fanName}
          matchInfo={matchInfo}
          reactionOptions={reactionOptions}
          reactionTotals={reactionTotals}
          messageAnalyses={messageAnalyses}
          isEnhancing={isEnhancing}
          onDraftChange={setDraft}
          onReact={handleReaction}
          onSend={handleSend}
          onShoutout={handleShoutout}
          onBoo={handleBoo}
          onReactToMessage={handleReactToMessage}
          onEnhanceDraft={handleEnhanceDraft}
        />
        <InsightPanel
          insight={insight}
          isGenerating={isGenerating}
          userTeam={userTeam}
          team1={team1}
          team2={team2}
          prediction={prediction}
          fanWar={fanWar}
          ballCommentary={ballCommentary}
          winProbHistory={winProbHistory}
          messageAnalyses={messageAnalyses}
          onGenerate={handleGenerateInsight}
        />
        <FanAnalyticsPanel
          overHistory={overMoodHistory}
          team1={team1}
          team2={team2}
          userTeam={userTeam}
          totalMessages={messages.length}
          totalReactions={totalReactions}
          fanCount={fanCount}
        />
        <StrategyBoard collaborationCards={collaborationCards} discussionThreads={discussionThreads} />
      </main>
    </div>
  )
}

function AppRoot() { return <ErrorBoundary><App /></ErrorBoundary> }
export default AppRoot

