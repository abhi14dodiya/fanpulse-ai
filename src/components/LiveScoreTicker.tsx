import { useEffect, useState } from 'react'
import type { BallEvent, LiveScore } from '@/types/fanpulse'
import type { MatchInfo } from '@/lib/cricketApi'

interface LiveScoreTickerProps {
  score: LiveScore
  fanCount: number
  latestBall: BallEvent | null
  ballCommentary: string
  usingLiveData?: boolean
  lastUpdated?: Date | null
  matchInfo?: MatchInfo
}

const BALL_COLORS: Record<string, string> = {
  '6': '#a3e635', '4': '#38bdf8', W: '#ef4444', wide: '#f59e0b', nb: '#f59e0b',
  dot: '#475569', '1': '#94a3b8', '2': '#94a3b8', '3': '#94a3b8',
}

function LiveScoreTicker({ score, fanCount, latestBall, ballCommentary, usingLiveData = false, lastUpdated, matchInfo }: LiveScoreTickerProps) {
  const [pulse, setPulse] = useState(false)
  const [showCommentary, setShowCommentary] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setPulse(p => !p), 1200)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (ballCommentary) {
      setShowCommentary(true)
      const t = setTimeout(() => setShowCommentary(false), 8000)
      return () => clearTimeout(t)
    }
  }, [ballCommentary])

  const pct = Math.min(100, Math.round(((score.target - score.required) / score.target) * 100))
  const ballColor = latestBall ? (BALL_COLORS[latestBall.outcome] ?? '#94a3b8') : '#94a3b8'

  return (
    <div className="score-ticker">
      <div className="score-ticker-top">
        <div className="live-badge">
          <span className={`live-dot ${pulse ? 'live-dot-pulse' : ''}`} />
          LIVE
        </div>
        <span className="score-phase">{score.matchPhase}</span>
        {latestBall && (
          <div className="last-ball-pill" style={{ background: `${ballColor}22`, border: `1px solid ${ballColor}55`, color: ballColor }}>
            {latestBall.outcome === 'W' ? '🎯 WICKET' : latestBall.outcome === '6' ? '🚀 SIX' : latestBall.outcome === '4' ? '💥 FOUR' : latestBall.outcome === 'dot' ? '● DOT' : `+${latestBall.runs}`}
          </div>
        )}
        <span className="score-fans">👥 {(fanCount / 1000).toFixed(1)}k watching</span>
        <span className={`data-source-pill ${usingLiveData ? 'data-live' : 'data-sim'}`}>
          {usingLiveData ? `✅ Live${lastUpdated ? ' · ' + lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}` : '⚡ Simulated'}
        </span>
      </div>

      <div className="score-teams">
        <div className="score-team score-team-bowling">
          <span className="score-team-name">{score.bowling.team}</span>
          <span className="score-runs">{score.bowling.runs}/{score.bowling.wickets}</span>
          <span className="score-overs">({score.bowling.overs} ov)</span>
        </div>
        <div className="score-vs">▶</div>
        <div className="score-team score-team-batting">
          <span className="score-team-name">{score.batting.team}</span>
          <span className="score-runs score-runs-live">{score.batting.runs}/{score.batting.wickets}</span>
          <span className="score-overs">({score.batting.overs} ov)</span>
          {score.batting.currentOver && (
            <span className="score-current-over">{score.batting.currentOver}</span>
          )}
        </div>
      </div>

      <div className="score-chase-bar">
        <div className="score-chase-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="score-stats">
        <div className="score-stat"><span>Need</span><strong>{score.required} off {score.requiredBalls} balls</strong></div>
        <div className="score-stat"><span>CRR</span><strong>{score.currentRunRate.toFixed(2)}</strong></div>
        <div className="score-stat">
          <span>RRR</span>
          <strong className={score.requiredRunRate < score.currentRunRate ? 'stat-green' : 'stat-amber'}>
            {score.requiredRunRate.toFixed(2)}
          </strong>
        </div>
        {latestBall && (
          <div className="score-stat score-stat-desc">
            <span>Last ball</span>
            <strong style={{ color: ballColor }}>{latestBall.description}</strong>
          </div>
        )}
      </div>

      {matchInfo && (matchInfo.currentBatsmen || matchInfo.currentBowler || matchInfo.matchSituation) && (
        <div className="score-match-details">
          {matchInfo.currentBatsmen && (
            <span className="score-detail-item">🏏 <strong>{matchInfo.currentBatsmen}</strong></span>
          )}
          {matchInfo.currentBowler && (
            <span className="score-detail-item">⚡ <strong>{matchInfo.currentBowler}</strong></span>
          )}
          {matchInfo.matchSituation && (
            <span className="score-detail-item score-situation">📊 {matchInfo.matchSituation}</span>
          )}
          {matchInfo.lastWicket && (
            <span className="score-detail-item score-wicket">🎯 Last: {matchInfo.lastWicket}</span>
          )}
        </div>
      )}

      {showCommentary && ballCommentary && (
        <div className="gemini-commentary-strip">
          <span className="gemini-badge-mini">🤖 Gemini</span>
          <span className="gemini-commentary-text">{ballCommentary}</span>
        </div>
      )}
    </div>
  )
}

export default LiveScoreTicker

