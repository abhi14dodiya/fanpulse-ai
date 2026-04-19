import { useState } from 'react'
import type { AIInsight, TeamKey } from '@/types/fanpulse'
import type { FanWarResult, MatchPrediction, MessageAnalysis } from '@/lib/gemini'
import { getTeamConfig } from '@/lib/teamConfig'

export interface WinProbSnap { label: string; t1: number; t2: number }
export interface ClusterPoint {
  id: string; x: number; y: number; team: string
  text: string; author: string; mood: string; similarity: number
}

interface InsightPanelProps {
  insight: AIInsight
  isGenerating: boolean
  userTeam: TeamKey
  team1: string
  team2: string
  prediction: MatchPrediction | null
  fanWar: FanWarResult | null
  ballCommentary: string
  winProbHistory: WinProbSnap[]
  messageAnalyses: Record<string, MessageAnalysis>
  onGenerate: () => void
}

type Tab = 'analytics' | 'broadcast' | 'meme'
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'analytics', label: 'Analytics', icon: '📊' },
  { key: 'broadcast', label: 'Broadcast', icon: '📡' },
  { key: 'meme', label: 'Meme', icon: '😂' },
]
const MOOD_COLORS: Record<string, string> = {
  'Hyped 🔥': '#f97316', 'Confident 😎': '#22c55e', 'Nervous 😬': '#facc15',
  'Celebrating 🎉': '#a78bfa', 'Frustrated 😤': '#ef4444', 'Trolling 😂': '#38bdf8', 'Tense 😰': '#f43f5e',
}

function MoodBadge({ mood }: { mood: string }) {
  const color = MOOD_COLORS[mood] ?? '#94a3b8'
  return <span className="mood-badge" style={{ background: `${color}22`, border: `1px solid ${color}55`, color }}>{mood}</span>
}
function EnergyBar({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="energy-bar-wrap">
      <div className="energy-bar-top"><span className="energy-label">{label}</span><strong style={{ color }}>{value}%</strong></div>
      <div className="energy-track"><div className="energy-fill" style={{ width: `${value}%`, background: color }} /></div>
    </div>
  )
}
function WinProbBar({ t1Label, t2Label, t1Pct, t2Pct }: { t1Label: string; t2Label: string; t1Pct: number; t2Pct: number }) {
  return (
    <div className="win-prob-bar-wrap">
      <div className="win-prob-row-labels">
        <span style={{ color: '#f87171' }}>{t1Label} {t1Pct}%</span>
        <span style={{ color: '#60a5fa' }}>{t2Label} {t2Pct}%</span>
      </div>
      <div className="win-prob-bar">
        <div className="win-prob-rcb" style={{ width: `${t1Pct}%` }} />
        <div className="win-prob-DC" style={{ width: `${t2Pct}%` }} />
      </div>
    </div>
  )
}

// ── 🕷️ Spider / Radar Chart ─────────────────────────────────────────────
interface RadarDatum { label: string; t1: number; t2: number }
function RadarChart({ data, t1Color, t2Color, t1Label, t2Label }: {
  data: RadarDatum[]; t1Color: string; t2Color: string; t1Label: string; t2Label: string
}) {
  const cx = 110, cy = 100, r = 76, n = data.length
  const angles = data.map((_, i) => (i * 2 * Math.PI / n) - Math.PI / 2)
  const toXY = (a: number, v: number) => ({ x: cx + (v / 100) * r * Math.cos(a), y: cy + (v / 100) * r * Math.sin(a) })
  const t1pts = data.map((d, i) => toXY(angles[i], d.t1))
  const t2pts = data.map((d, i) => toXY(angles[i], d.t2))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>🕷️ Fan Pulse Radar</span>
      <svg viewBox="0 0 220 210" style={{ width: '100%' }}>
        {[0.25, 0.5, 0.75, 1.0].map((lvl, gi) => (
          <polygon key={gi} points={angles.map(a => `${cx + lvl * r * Math.cos(a)},${cy + lvl * r * Math.sin(a)}`).join(' ')}
            fill="none" stroke="#1e3a5f" strokeWidth={0.8} />
        ))}
        {angles.map((a, i) => <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy + r * Math.sin(a)} stroke="#1e3a5f" strokeWidth={0.8} />)}
        <polygon points={t1pts.map(p => `${p.x},${p.y}`).join(' ')} fill={`${t1Color}2a`} stroke={t1Color} strokeWidth={2} />
        <polygon points={t2pts.map(p => `${p.x},${p.y}`).join(' ')} fill={`${t2Color}2a`} stroke={t2Color} strokeWidth={2} />
        {t1pts.map((p, i) => <circle key={`t1-${i}`} cx={p.x} cy={p.y} r={3.5} fill={t1Color} />)}
        {t2pts.map((p, i) => <circle key={`t2-${i}`} cx={p.x} cy={p.y} r={3.5} fill={t2Color} />)}
        {data.map((d, i) => {
          const a = angles[i], lx = cx + (r + 20) * Math.cos(a), ly = cy + (r + 20) * Math.sin(a)
          return <text key={i} x={lx} y={ly} textAnchor="middle" dominantBaseline="central" style={{ fontSize: 8, fill: '#94a3b8', fontFamily: 'system-ui' }}>{d.label}</text>
        })}
      </svg>
      <div style={{ display: 'flex', gap: 14, fontSize: '0.68rem' }}>
        <span style={{ color: t1Color }}>● {t1Label}</span>
        <span style={{ color: t2Color }}>● {t2Label}</span>
      </div>
    </div>
  )
}

// ── 🌌 Fan Vibe Cluster ──────────────────────────────────────────────────
function ClusterChart({ points, t1Color, t2Color, t1Label, t2Label, userTeam }: {
  points: ClusterPoint[]; t1Color: string; t2Color: string; t1Label: string; t2Label: string; userTeam: string
}) {
  const [hovered, setHovered] = useState<ClusterPoint | null>(null)
  const W = 280, H = 200, PX = 28, PY = 16
  const sx = (v: number) => PX + (v / 100) * (W - PX * 2)
  const sy = (v: number) => H - PY - (v / 100) * (H - PY * 2)
  const col = (t: string) => t === t1Label ? t1Color : t === t2Label ? t2Color : '#64748b'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>
        🌌 Fan Vibe Cluster — tap a dot to see vibe match %
      </span>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: 'rgba(10,20,40,0.6)', borderRadius: 12, border: '1px solid #1e3a5f' }}>
          {[25, 50, 75].map(v => (
            <line key={v} x1={sx(v)} y1={PY} x2={sx(v)} y2={H - PY} stroke="#1e3a5f" strokeWidth={0.5} strokeDasharray="3,3" />
          ))}
          {userTeam === t1Label && <rect x={PX} y={PY} width={(W - PX * 2) * 0.45} height={H - PY * 2} fill={`${t1Color}09`} rx={4} />}
          {userTeam === t2Label && <rect x={sx(55)} y={PY} width={(W - PX * 2) * 0.45} height={H - PY * 2} fill={`${t2Color}09`} rx={4} />}
          <text x={PX + 4} y={H - 6} style={{ fontSize: 7.5, fill: t1Color, fontFamily: 'system-ui', fontWeight: 700 }}>{t1Label}</text>
          <text x={W - PX - 4} y={H - 6} textAnchor="end" style={{ fontSize: 7.5, fill: t2Color, fontFamily: 'system-ui', fontWeight: 700 }}>{t2Label}</text>
          {points.map(p => {
            const isHov = hovered?.id === p.id
            const dotR = 4 + (p.y / 100) * 5
            const c = col(p.team)
            return (
              <g key={p.id} onMouseEnter={() => setHovered(p)} onMouseLeave={() => setHovered(null)}
                onTouchStart={() => setHovered(p === hovered ? null : p)} style={{ cursor: 'pointer' }}>
                <circle cx={sx(p.x)} cy={sy(p.y)} r={isHov ? dotR + 3 : dotR}
                  fill={c} fillOpacity={isHov ? 0.95 : 0.7} stroke={isHov ? '#fff' : c} strokeWidth={isHov ? 1.5 : 0.4} />
                {isHov && <circle cx={sx(p.x)} cy={sy(p.y)} r={dotR + 9} fill="none" stroke={c} strokeWidth={0.7} strokeDasharray="2,2" />}
              </g>
            )
          })}
        </svg>
        {hovered && (
          <div style={{
            position: 'absolute', top: 4, left: 4, right: 4,
            background: 'rgba(7,17,31,0.97)', border: `1px solid ${col(hovered.team)}55`,
            borderRadius: 10, padding: '8px 12px', pointerEvents: 'none', zIndex: 10,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ color: col(hovered.team), fontWeight: 700, fontSize: '0.73rem' }}>{hovered.team} · {hovered.mood}</span>
              <span style={{
                background: hovered.similarity > 70 ? '#22c55e22' : hovered.similarity > 40 ? '#facc1522' : '#ef444422',
                color: hovered.similarity > 70 ? '#22c55e' : hovered.similarity > 40 ? '#facc15' : '#ef4444',
                border: `1px solid ${hovered.similarity > 70 ? '#22c55e' : hovered.similarity > 40 ? '#facc15' : '#ef4444'}44`,
                borderRadius: 99, padding: '1px 8px', fontSize: '0.68rem', fontWeight: 700,
              }}>{hovered.similarity}% vibe match</span>
            </div>
            <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.71rem' }}>AI says: "{hovered.text}"</p>
            <div style={{ marginTop: 3, color: '#475569', fontSize: '0.64rem' }}>Intensity {hovered.y}%</div>
          </div>
        )}
      </div>
      <div style={{ fontSize: '0.65rem', color: '#475569' }}>● Bigger = higher intensity &nbsp;|&nbsp; Shaded zone = your team's cluster</div>
    </div>
  )
}

// ── 📈 Win Probability Timeline ──────────────────────────────────────────
function WinProbTimeline({ history, t1Color, t2Color, t1Label, t2Label }: {
  history: WinProbSnap[]; t1Color: string; t2Color: string; t1Label: string; t2Label: string
}) {
  const W = 280, H = 110, PX = 30, PY = 14
  const data = history.slice(-24)
  if (data.length < 2) return (
    <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155', fontSize: '0.72rem' }}>
      📈 Win probability flow builds as balls are bowled…
    </div>
  )
  const iW = W - PX * 2, iH = H - PY * 2
  const px = (i: number) => PX + (i / (data.length - 1)) * iW
  const py = (v: number) => PY + ((100 - v) / 100) * iH
  const line = (key: 't1' | 't2') => data.map((d, i) => `${i === 0 ? 'M' : 'L'}${px(i)},${py(d[key])}`).join(' ')
  const area = (key: 't1' | 't2') => `${line(key)} L${px(data.length - 1)},${PY + iH} L${PX},${PY + iH} Z`
  const lat = data[data.length - 1]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>📈 Win Probability Flow</span>
        <div style={{ display: 'flex', gap: 10, fontSize: '0.68rem' }}>
          <span style={{ color: t1Color }}>● {t1Label} {lat.t1}%</span>
          <span style={{ color: t2Color }}>● {t2Label} {lat.t2}%</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: 'rgba(10,20,40,0.5)', borderRadius: 10, border: '1px solid #1e3a5f' }}>
        {[25, 50, 75].map(v => <line key={v} x1={PX} y1={py(v)} x2={W - PX} y2={py(v)} stroke="#1e3a5f" strokeWidth={0.5} strokeDasharray="3,3" />)}
        <line x1={PX} y1={py(50)} x2={W - PX} y2={py(50)} stroke="#334155" strokeWidth={0.8} />
        <path d={area('t1')} fill={`${t1Color}16`} />
        <path d={area('t2')} fill={`${t2Color}16`} />
        <path d={line('t1')} fill="none" stroke={t1Color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <path d={line('t2')} fill="none" stroke={t2Color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={px(data.length - 1)} cy={py(lat.t1)} r={4} fill={t1Color} />
        <circle cx={px(data.length - 1)} cy={py(lat.t2)} r={4} fill={t2Color} />
        {[25, 50, 75].map(v => <text key={v} x={PX - 3} y={py(v)} textAnchor="end" dominantBaseline="central" style={{ fontSize: 6.5, fill: '#475569', fontFamily: 'system-ui' }}>{v}%</text>)}
        {data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 5)) === 0).map((d) => {
          const idx = data.indexOf(d)
          return <text key={idx} x={px(idx)} y={H - 2} textAnchor="middle" style={{ fontSize: 6.5, fill: '#475569', fontFamily: 'system-ui' }}>{d.label}</text>
        })}
      </svg>
    </div>
  )
}

// ── ⚡ Momentum Burst ────────────────────────────────────────────────────
function MomentumBurst({ t1Val, t2Val, t1Label, t2Label, t1Color, t2Color }: {
  t1Val: number; t2Val: number; t1Label: string; t2Label: string; t1Color: string; t2Color: string
}) {
  const tot = (t1Val + t2Val) || 100
  const p1 = Math.round((t1Val / tot) * 100), p2 = 100 - p1
  const arc = (radius: number, pct: number, color: string) => {
    const cx = 70, cy = 65, sa = -Math.PI / 2, sw = (pct / 100) * Math.PI * 1.8
    const ea = sa + sw
    const x1 = cx + radius * Math.cos(sa), y1 = cy + radius * Math.sin(sa)
    const x2 = cx + radius * Math.cos(ea), y2 = cy + radius * Math.sin(ea)
    return <path d={`M${x1},${y1} A${radius},${radius} 0 ${sw > Math.PI ? 1 : 0},1 ${x2},${y2}`}
      fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" opacity={0.85} />
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
      <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>⚡ Momentum Burst</span>
      <svg viewBox="0 0 140 85" style={{ width: '100%', maxWidth: 180 }}>
        <path d="M24,65 A46,46 0 0,1 116,65" fill="none" stroke="#1e3a5f" strokeWidth={9} />
        <path d="M32,65 A38,38 0 0,1 108,65" fill="none" stroke="#1e3a5f" strokeWidth={9} />
        {arc(46, p1, t1Color)}
        {arc(38, p2, t2Color)}
        <text x="70" y="58" textAnchor="middle" style={{ fontSize: 11, fill: '#e2e8f0', fontWeight: 700, fontFamily: 'system-ui' }}>
          {p1 > p2 ? t1Label : t2Label}
        </text>
        <text x="70" y="72" textAnchor="middle" style={{ fontSize: 7, fill: '#64748b', fontFamily: 'system-ui' }}>momentum lead</text>
      </svg>
      <div style={{ display: 'flex', gap: 14, fontSize: '0.68rem' }}>
        <span style={{ color: t1Color }}>● {t1Label} {p1}%</span>
        <span style={{ color: t2Color }}>● {t2Label} {p2}%</span>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────
function InsightPanel({
  insight, isGenerating, userTeam, team1, team2,
  prediction, fanWar, ballCommentary,
  winProbHistory, messageAnalyses, onGenerate,
}: InsightPanelProps) {
  const [tab, setTab] = useState<Tab>('analytics')
  const t1cfg = getTeamConfig(team1), t2cfg = getTeamConfig(team2), userCfg = getTeamConfig(userTeam)
  const t1Mom = insight.momentum[team1] ?? 50, t2Mom = insight.momentum[team2] ?? 50
  const t1Win = insight.winProbability[team1] ?? 50, t2Win = insight.winProbability[team2] ?? 50

  const radarData: RadarDatum[] = [
    { label: 'Hype',       t1: Math.min(99, t1Mom + 5),  t2: Math.min(99, t2Mom + 8) },
    { label: 'Confidence', t1: t1Win,                     t2: t2Win },
    { label: 'Energy',     t1: Math.round(insight.energyLevel * 0.92), t2: Math.round(insight.energyLevel * 0.82) },
    { label: 'Engagement', t1: Math.min(99, t1Mom + 12), t2: Math.min(99, t2Mom + 16) },
    { label: 'Tension',    t1: Math.round(100 - t1Win * 0.6), t2: Math.round(100 - t2Win * 0.6) },
    { label: 'Fan War',    t1: fanWar ? 65 : 50,           t2: fanWar ? 70 : 50 },
  ]

  const analyses = Object.entries(messageAnalyses)
  const clusterPoints: ClusterPoint[] = analyses.slice(-40).map(([id, a], i) => {
    const isT1 = i % 3 !== 2
    const baseX = isT1 ? 8 + Math.round(Math.random() * 38) : 55 + Math.round(Math.random() * 38)
    const sim = userTeam === team1
      ? Math.max(10, Math.min(98, 100 - Math.abs(baseX - 22) * 1.8))
      : Math.max(10, Math.min(98, 100 - Math.abs(baseX - 72) * 1.8))
    return { id, x: baseX, y: a.intensity, team: isT1 ? team1 : team2, text: a.suggestedReply, author: 'Fan', mood: a.mood, similarity: sim }
  })

  return (
    <section className="insight-panel-new">
      <div className="insight-panel-header">
        <div>
          <span className="eyebrow">🤖 Gemini AI · {insight.engine === 'gemini' ? '✅ Live' : '⚡ Simulation'}</span>
          <h2>Fan Intelligence</h2>
          <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '4px 0 0' }}>Every message · every ball · every reaction analyzed</p>
        </div>
        <button type="button" className="generate-btn"
          style={{ background: `linear-gradient(135deg, ${userCfg.primary}, ${userCfg.primary}88)`, color: '#fff' }}
          onClick={onGenerate} disabled={isGenerating}>
          {isGenerating ? '⏳ Analyzing...' : '✨ Deep Analyze'}
        </button>
      </div>

      <div className="mood-bar">
        <div className="mood-item"><span className="mood-item-label">Your Mood</span><MoodBadge mood={insight.personalMood} /></div>
        <div className="mood-divider" />
        <div className="mood-item"><span className="mood-item-label">{userTeam} Fanbase</span><MoodBadge mood={insight.fanbaseMood} /></div>
        <div className="mood-divider" />
        <div className="mood-item"><span className="mood-item-label">Energy</span><span className="energy-number">{insight.energyLevel}<span className="energy-unit">/100</span></span></div>
      </div>

      {ballCommentary && (
        <div className="live-commentary-pill">
          <span className="gemini-badge-mini">🤖 Gemini Live</span>
          <span>{ballCommentary}</span>
        </div>
      )}

      <div className="tab-row">
        {TABS.map(t => (
          <button key={t.key} type="button" className={`tab-btn ${tab === t.key ? 'tab-btn-active' : ''}`} onClick={() => setTab(t.key)}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="tab-content">
        {tab === 'analytics' && (
          <div className="analytics-tab">
            <div className="analytics-grid">
              <div className="analytics-card">
                <span className="analytics-card-label">Gemini Sentiment</span>
                <strong className="analytics-big">{insight.sentimentLabel}</strong>
                <div className="energy-track" style={{ marginTop: 10 }}>
                  <div className="energy-fill" style={{ width: `${Math.round(((insight.sentimentScore + 1) / 2) * 100)}%`, background: 'linear-gradient(90deg,#f97316,#22c55e)' }} />
                </div>
              </div>
              <div className="analytics-card">
                <span className="analytics-card-label">Predicted Winner</span>
                <strong className="analytics-big" style={{ color: insight.predictedWinner === team1 ? t1cfg.primary : t2cfg.primary }}>
                  {insight.predictedWinner === team1 ? t1cfg.emoji : t2cfg.emoji} {insight.predictedWinner}
                </strong>
                <WinProbBar t1Label={`${t1cfg.emoji} ${team1}`} t2Label={`${t2cfg.emoji} ${team2}`} t1Pct={t1Win} t2Pct={t2Win} />
              </div>
            </div>

            <div className="analytics-chart-card">
              <WinProbTimeline history={winProbHistory} t1Color={t1cfg.primary} t2Color={t2cfg.primary} t1Label={team1} t2Label={team2} />
            </div>

            {prediction && (
              <div className="prediction-card">
                <span className="analytics-card-label">🤖 Gemini Match Prediction</span>
                <p className="prediction-text">{prediction.predictionText}</p>
                <WinProbBar t1Label={`${t1cfg.emoji} ${team1}`} t2Label={`${t2cfg.emoji} ${team2}`} t1Pct={prediction.winProbT1} t2Pct={prediction.winProbT2} />
                <div className="prediction-stats">
                  <div className="pred-stat"><span>Next over</span><strong>~{prediction.nextOverRuns} runs</strong></div>
                  <div className="pred-stat"><span>Wicket risk</span>
                    <strong className={prediction.wicketRisk === 'high' ? 'text-rcb' : prediction.wicketRisk === 'low' ? 'stat-green' : 'stat-amber'}>{prediction.wicketRisk}</strong>
                  </div>
                  <div className="pred-stat"><span>Key factor</span><strong>{prediction.keyFactor}</strong></div>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="analytics-chart-card">
                <RadarChart data={radarData} t1Color={t1cfg.primary} t2Color={t2cfg.primary} t1Label={team1} t2Label={team2} />
              </div>
              <div className="analytics-chart-card">
                <MomentumBurst t1Val={t1Mom} t2Val={t2Mom} t1Label={team1} t2Label={team2} t1Color={t1cfg.primary} t2Color={t2cfg.primary} />
              </div>
            </div>

            {clusterPoints.length > 0 && (
              <div className="analytics-chart-card">
                <ClusterChart points={clusterPoints} t1Color={t1cfg.primary} t2Color={t2cfg.primary} t1Label={team1} t2Label={team2} userTeam={userTeam} />
              </div>
            )}

            <EnergyBar value={t1Mom} label={`${t1cfg.emoji} ${team1} Momentum`} color={t1cfg.primary} />
            <EnergyBar value={t2Mom} label={`${t2cfg.emoji} ${team2} Momentum`} color={t2cfg.primary} />
            <EnergyBar value={insight.energyLevel} label="⚡ Fan Energy Level" color="#38bdf8" />

            <div className="keywords-row">
              <span className="analytics-card-label">🤖 Top Signals</span>
              <div className="keywords-chips">{insight.topKeywords.map(kw => <span key={kw} className="keyword-chip">{kw}</span>)}</div>
            </div>
            <div className="highlights-list">
              <span className="analytics-card-label">🔥 Top Moments</span>
              {insight.highlights.map(h => <div key={h} className="highlight-item">→ {h}</div>)}
            </div>
          </div>
        )}

        {tab === 'broadcast' && (
          <div className="broadcast-tab">
            <div className="broadcast-badge">📡 Gemini AI Live Commentary</div>
            {ballCommentary && (
              <div className="broadcast-latest">
                <span className="analytics-card-label">🎙️ Latest Gemini call</span>
                <p className="broadcast-text" style={{ color: '#a3e635', fontStyle: 'normal', fontWeight: 600 }}>{ballCommentary}</p>
              </div>
            )}
            <div style={{ marginTop: 8 }}>
              <span className="analytics-card-label">Full Analysis</span>
              <p className="broadcast-text">{insight.broadcastText || insight.commentary}</p>
            </div>
            <div className="broadcast-action">
              <span className="analytics-card-label">Recommended Action</span>
              <p>{insight.recommendedAction}</p>
            </div>
            <div className="broadcast-momentum">
              <span className="analytics-card-label">Momentum Lead</span>
              <span className="lead-pill-big" style={{
                background: insight.momentumLead === team1 ? `${t1cfg.primary}22` : insight.momentumLead === team2 ? `${t2cfg.primary}22` : 'rgba(148,163,184,0.1)',
                color: insight.momentumLead === team1 ? t1cfg.primary : insight.momentumLead === team2 ? t2cfg.primary : '#94a3b8',
                border: `1px solid ${insight.momentumLead === team1 ? t1cfg.primary : insight.momentumLead === team2 ? t2cfg.primary : '#475569'}55`,
              }}>
                {insight.momentumLead === team1 ? t1cfg.emoji : insight.momentumLead === team2 ? t2cfg.emoji : '⚪'} {insight.momentumLead}
              </span>
            </div>
          </div>
        )}

        {tab === 'meme' && (
          <div className="meme-tab">
            <div className="meme-card">
              <div className="meme-top">😂 Gemini Meme Take</div>
              <p className="meme-text">{insight.memeText || insight.commentary}</p>
            </div>
            {fanWar ? (
              <div className="fan-war-card">
                <span className="analytics-card-label">⚔️ Fan War Analysis</span>
                <div className="fan-war-score">{fanWar.warScore}</div>
                <p className="fan-war-verdict">"{fanWar.crowdVerdict}"</p>
                <div className="meme-mood-grid">
                  <div className="meme-mood-card"><span>{t1cfg.emoji} {team1}</span><MoodBadge mood={fanWar.team1Mood} /></div>
                  <div className="meme-mood-card"><span>{t2cfg.emoji} {team2}</span><MoodBadge mood={fanWar.team2Mood} /></div>
                </div>
                <div className="vibe-score-row">
                  <span className="analytics-card-label">Vibe Score</span>
                  <div className="energy-track" style={{ marginTop: 6 }}>
                    <div className="energy-fill" style={{ width: `${fanWar.vibeScore}%`, background: 'linear-gradient(90deg,#a78bfa,#38bdf8)' }} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="meme-mood-grid">
                <div className="meme-mood-card"><span>{t1cfg.emoji} {team1}</span><strong>{t1Mom > t2Mom ? '🥳 Winning chat!' : '😤 Coping mode'}</strong></div>
                <div className="meme-mood-card"><span>{t2cfg.emoji} {team2}</span><strong>{t2Mom > t1Mom ? '🥳 Winning chat!' : '😤 Coping mode'}</strong></div>
              </div>
            )}
            <div className="meme-energy-label">Fan war intensity: {'🌶️'.repeat(Math.ceil(insight.energyLevel / 20))}</div>
          </div>
        )}
      </div>
    </section>
  )
}

export default InsightPanel

