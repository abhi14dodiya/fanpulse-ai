/**
 * FanAnalyticsPanel — Per-over fan mood history + live analytics
 * Shows: over-by-over mood timeline, mood breakdown, hype spikes, participation stats
 */
import { useState } from 'react'
import type { OverMoodSnapshot, FanMood } from '@/types/fanpulse'
import { getTeamConfig } from '@/lib/teamConfig'

interface Props {
  overHistory: OverMoodSnapshot[]
  team1: string
  team2: string
  userTeam: string
  totalMessages: number
  totalReactions: number
  fanCount: number
}

const MOOD_COLOR: Record<FanMood, string> = {
  'Hyped 🔥':        '#f97316',
  'Celebrating 🎉':  '#a78bfa',
  'Confident 😎':    '#22c55e',
  'Nervous 😬':      '#facc15',
  'Tense 😰':        '#f43f5e',
  'Frustrated 😤':   '#ef4444',
  'Trolling 😂':     '#38bdf8',
}
const MOOD_EMOJI: Record<FanMood, string> = {
  'Hyped 🔥': '🔥', 'Celebrating 🎉': '🎉', 'Confident 😎': '😎',
  'Nervous 😬': '😬', 'Tense 😰': '😰', 'Frustrated 😤': '😤', 'Trolling 😂': '😂',
}
const ALL_MOODS: FanMood[] = ['Hyped 🔥', 'Celebrating 🎉', 'Confident 😎', 'Nervous 😬', 'Tense 😰', 'Frustrated 😤', 'Trolling 😂']

// ── Energy Timeline SVG chart ─────────────────────────────────────────────
function EnergyTimeline({ history, t1Color, t2Color, team1, team2 }: {
  history: OverMoodSnapshot[]
  t1Color: string; t2Color: string; team1: string; team2: string
}) {
  const [tooltip, setTooltip] = useState<OverMoodSnapshot | null>(null)
  const W = 320, H = 110, PX = 28, PY = 12
  const data = history
  if (data.length < 2) return (
    <div style={{ height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155', fontSize: '0.72rem', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: '1.5rem' }}>📊</span>
      Fan mood history builds over-by-over as the match progresses…
    </div>
  )
  const iW = W - PX * 2, iH = H - PY * 2
  const px = (i: number) => PX + (i / (data.length - 1)) * iW
  const py = (v: number) => PY + ((100 - v) / 100) * iH

  const energyPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${px(i)},${py(d.energyLevel)}`).join(' ')
  const energyArea = `${energyPath} L${px(data.length - 1)},${PY + iH} L${PX},${PY + iH} Z`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="fa-section-label">⚡ Fan Energy Timeline (by over)</span>
        <span style={{ fontSize: '0.65rem', color: '#475569' }}>{data.length} overs tracked</span>
      </div>
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: 'rgba(10,20,40,0.55)', borderRadius: 12, border: '1px solid #1e3a5f' }}>
          {/* Grid */}
          {[25, 50, 75].map(v => (
            <line key={v} x1={PX} y1={py(v)} x2={W - PX} y2={py(v)} stroke="#1e3a5f" strokeWidth={0.5} strokeDasharray="3,3" />
          ))}
          {/* Hype spike shading */}
          {data.map((d, i) => d.hypeSpike && (
            <rect key={i} x={px(i) - 6} y={PY} width={12} height={iH} fill="rgba(249,115,22,0.12)" rx={2} />
          ))}
          {/* Energy area */}
          <path d={energyArea} fill="rgba(249,115,22,0.12)" />
          <path d={energyPath} fill="none" stroke="#f97316" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {/* Dots — bigger for hype spikes */}
          {data.map((d, i) => (
            <circle key={i} cx={px(i)} cy={py(d.energyLevel)} r={d.hypeSpike ? 5 : 3}
              fill={d.hypeSpike ? '#f97316' : '#f9731688'}
              stroke={d.hypeSpike ? '#fff' : 'none'} strokeWidth={1}
              onMouseEnter={() => setTooltip(d)} onMouseLeave={() => setTooltip(null)}
              onTouchStart={() => setTooltip(prev => prev?.over === d.over ? null : d)}
              style={{ cursor: 'pointer' }} />
          ))}
          {/* Mood dots on bottom row */}
          {data.map((d, i) => (
            <text key={`m-${i}`} x={px(i)} y={H - 2} textAnchor="middle" style={{ fontSize: 8, fontFamily: 'system-ui' }}>
              {MOOD_EMOJI[d.dominantMood]}
            </text>
          ))}
          {/* Over labels */}
          {data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 6)) === 0).map(d => {
            const idx = data.indexOf(d)
            return <text key={idx} x={px(idx)} y={H - 10} textAnchor="middle" style={{ fontSize: 6.5, fill: '#475569', fontFamily: 'system-ui' }}>Ov{d.over}</text>
          })}
          {/* Y labels */}
          {[25, 50, 75].map(v => (
            <text key={v} x={PX - 3} y={py(v)} textAnchor="end" dominantBaseline="central" style={{ fontSize: 6.5, fill: '#475569', fontFamily: 'system-ui' }}>{v}</text>
          ))}
        </svg>
        {/* Tooltip */}
        {tooltip && (
          <div style={{
            position: 'absolute', top: 4, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(7,17,31,0.97)', border: `1px solid ${MOOD_COLOR[tooltip.dominantMood]}55`,
            borderRadius: 10, padding: '8px 14px', pointerEvents: 'none', zIndex: 10,
            minWidth: 200, maxWidth: 260,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong style={{ color: '#e2e8f0', fontSize: '0.75rem' }}>Over {tooltip.over}</strong>
              <span style={{ color: MOOD_COLOR[tooltip.dominantMood], fontSize: '0.72rem' }}>{tooltip.dominantMood}</span>
            </div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginBottom: 4 }}>{tooltip.score}</div>
            <div style={{ display: 'flex', gap: 10, fontSize: '0.68rem', marginBottom: 4 }}>
              <span style={{ color: t1Color }}>{team1}: {tooltip.team1Mood}</span>
              <span style={{ color: t2Color }}>{team2}: {tooltip.team2Mood}</span>
            </div>
            {tooltip.geminiSummary && (
              <p style={{ margin: 0, fontSize: '0.69rem', color: '#e2e8f0', fontStyle: 'italic' }}>
                🤖 "{tooltip.geminiSummary}"
              </p>
            )}
            {tooltip.topMessage && (
              <p style={{ margin: '4px 0 0', fontSize: '0.67rem', color: '#64748b' }}>
                Top: "{tooltip.topMessage.slice(0, 50)}…"
              </p>
            )}
            {tooltip.hypeSpike && (
              <div style={{ marginTop: 4, color: '#f97316', fontSize: '0.68rem', fontWeight: 700 }}>⚡ HYPE SPIKE this over!</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Mood Donut Chart ──────────────────────────────────────────────────────
function MoodDonut({ history }: { history: OverMoodSnapshot[] }) {
  const [hoveredMood, setHoveredMood] = useState<FanMood | null>(null)
  if (history.length === 0) return (
    <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155', fontSize: '0.72rem' }}>
      Mood distribution shows here
    </div>
  )

  // Count dominant moods across all overs
  const counts: Record<FanMood, number> = {} as Record<FanMood, number>
  ALL_MOODS.forEach(m => { counts[m] = 0 })
  history.forEach(s => { counts[s.dominantMood] = (counts[s.dominantMood] ?? 0) + 1 })

  const total = history.length
  const segments: Array<{ mood: FanMood; count: number; pct: number; startAngle: number; endAngle: number }> = []
  let cumAngle = -Math.PI / 2
  for (const mood of ALL_MOODS) {
    const count = counts[mood]
    if (count === 0) continue
    const pct = count / total
    const sweep = pct * 2 * Math.PI
    segments.push({ mood, count, pct, startAngle: cumAngle, endAngle: cumAngle + sweep })
    cumAngle += sweep
  }

  const cx = 60, cy = 60, R = 50, r = 30
  const arcPath = (sa: number, ea: number, outer: number, inner: number) => {
    const x1 = cx + outer * Math.cos(sa), y1 = cy + outer * Math.sin(sa)
    const x2 = cx + outer * Math.cos(ea), y2 = cy + outer * Math.sin(ea)
    const x3 = cx + inner * Math.cos(ea), y3 = cy + inner * Math.sin(ea)
    const x4 = cx + inner * Math.cos(sa), y4 = cy + inner * Math.sin(sa)
    const large = ea - sa > Math.PI ? 1 : 0
    return `M${x1},${y1} A${outer},${outer} 0 ${large},1 ${x2},${y2} L${x3},${y3} A${inner},${inner} 0 ${large},0 ${x4},${y4} Z`
  }

  const topMood = segments.sort((a, b) => b.count - a.count)[0]?.mood ?? 'Hyped 🔥'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span className="fa-section-label">🎭 Mood Distribution</span>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <svg viewBox="0 0 120 120" style={{ width: 120, flexShrink: 0 }}>
          {segments.map(seg => (
            <path key={seg.mood}
              d={arcPath(seg.startAngle, seg.endAngle, hoveredMood === seg.mood ? R + 4 : R, r)}
              fill={MOOD_COLOR[seg.mood]}
              fillOpacity={hoveredMood && hoveredMood !== seg.mood ? 0.35 : 0.9}
              onMouseEnter={() => setHoveredMood(seg.mood)}
              onMouseLeave={() => setHoveredMood(null)}
              style={{ cursor: 'pointer', transition: 'all 0.15s' }} />
          ))}
          <text x={cx} y={cy - 6} textAnchor="middle" style={{ fontSize: 18, fontFamily: 'system-ui' }}>{MOOD_EMOJI[hoveredMood ?? topMood]}</text>
          <text x={cx} y={cy + 12} textAnchor="middle" style={{ fontSize: 8, fill: '#94a3b8', fontFamily: 'system-ui' }}>dominant</text>
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {segments.map(seg => (
            <div key={seg.mood} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
              onMouseEnter={() => setHoveredMood(seg.mood)} onMouseLeave={() => setHoveredMood(null)}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: MOOD_COLOR[seg.mood], flexShrink: 0 }} />
              <span style={{ fontSize: '0.65rem', color: hoveredMood === seg.mood ? '#e2e8f0' : '#64748b', flex: 1 }}>{seg.mood}</span>
              <span style={{ fontSize: '0.65rem', color: MOOD_COLOR[seg.mood], fontWeight: 700 }}>{Math.round(seg.pct * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Hype Spike Timeline ───────────────────────────────────────────────────
function HypeSpikeList({ history }: { history: OverMoodSnapshot[] }) {
  const spikes = history.filter(s => s.hypeSpike)
  if (spikes.length === 0) return (
    <div style={{ color: '#334155', fontSize: '0.72rem', padding: '8px 0' }}>No hype spikes yet — they trigger on big balls (6s, wickets)</div>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span className="fa-section-label">⚡ Hype Spikes</span>
      {spikes.slice(-6).reverse().map(s => (
        <div key={s.over} style={{
          background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.2)',
          borderRadius: 10, padding: '8px 12px', display: 'flex', gap: 10, alignItems: 'flex-start',
        }}>
          <div style={{ background: '#f97316', color: '#fff', borderRadius: 6, padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700, flexShrink: 0 }}>
            Ov {s.over}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 2 }}>
              <span style={{ color: MOOD_COLOR[s.dominantMood], fontSize: '0.7rem', fontWeight: 700 }}>{s.dominantMood}</span>
              <span style={{ color: '#f97316', fontSize: '0.68rem' }}>Energy {s.energyLevel}%</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic' }}>
              {s.geminiSummary || s.topMessage || '🔥 Wild over for the fans!'}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Per-Over Mood Table ───────────────────────────────────────────────────
function OverMoodTable({ history, team1, team2, t1Color, t2Color }: {
  history: OverMoodSnapshot[]
  team1: string; team2: string; t1Color: string; t2Color: string
}) {
  if (history.length === 0) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="fa-section-label">📋 Over-by-Over Mood Log</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
        {[...history].reverse().map(s => (
          <div key={s.over} style={{
            display: 'grid', gridTemplateColumns: '40px 1fr 1fr 1fr 40px', gap: 8, alignItems: 'center',
            background: s.hypeSpike ? 'rgba(249,115,22,0.07)' : 'rgba(15,23,42,0.6)',
            borderRadius: 8, padding: '6px 10px', border: s.hypeSpike ? '1px solid rgba(249,115,22,0.25)' : '1px solid transparent',
          }}>
            <span style={{ color: '#475569', fontSize: '0.68rem', fontWeight: 700 }}>Ov{s.over}</span>
            <div>
              <div style={{ fontSize: '0.6rem', color: '#475569' }}>{team1}</div>
              <div style={{ fontSize: '0.68rem', color: t1Color }}>{s.team1Mood}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.6rem', color: '#475569' }}>{team2}</div>
              <div style={{ fontSize: '0.68rem', color: t2Color }}>{s.team2Mood}</div>
            </div>
            <div style={{ fontSize: '0.65rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.score}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#f97316', textAlign: 'center' }}>
              {s.hypeSpike ? '⚡' : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Participation Stats ───────────────────────────────────────────────────
function ParticipationStats({ history, totalMessages, totalReactions, fanCount, team1, team2, t1Color, t2Color }: {
  history: OverMoodSnapshot[]
  totalMessages: number; totalReactions: number; fanCount: number
  team1: string; team2: string; t1Color: string; t2Color: string
}) {
  const t1Msgs = history.reduce((a, s) => a + s.t1MsgCount, 0)
  const t2Msgs = history.reduce((a, s) => a + s.t2MsgCount, 0)
  const avgEnergy = history.length > 0 ? Math.round(history.reduce((a, s) => a + s.energyLevel, 0) / history.length) : 0
  const peakOver = history.length > 0 ? history.reduce((a, b) => a.energyLevel > b.energyLevel ? a : b) : null

  return (
    <div className="fa-stats-grid">
      <div className="fa-stat-card">
        <span className="fa-stat-val" style={{ color: '#38bdf8' }}>{totalMessages}</span>
        <span className="fa-stat-label">Total messages</span>
      </div>
      <div className="fa-stat-card">
        <span className="fa-stat-val" style={{ color: '#f97316' }}>{totalReactions}</span>
        <span className="fa-stat-label">Reactions fired</span>
      </div>
      <div className="fa-stat-card">
        <span className="fa-stat-val" style={{ color: '#a78bfa' }}>{fanCount.toLocaleString()}</span>
        <span className="fa-stat-label">Fans online</span>
      </div>
      <div className="fa-stat-card">
        <span className="fa-stat-val" style={{ color: '#22c55e' }}>{avgEnergy}%</span>
        <span className="fa-stat-label">Avg energy</span>
      </div>
      <div className="fa-stat-card" style={{ gridColumn: '1 / -1' }}>
        <div style={{ display: 'flex', gap: 0, height: 8, borderRadius: 999, overflow: 'hidden', width: '100%' }}>
          <div style={{ width: `${t1Msgs + t2Msgs > 0 ? Math.round(t1Msgs / (t1Msgs + t2Msgs) * 100) : 50}%`, background: t1Color }} />
          <div style={{ flex: 1, background: t2Color }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ fontSize: '0.65rem', color: t1Color }}>{team1}: {t1Msgs} msgs</span>
          <span style={{ fontSize: '0.65rem', color: t2Color }}>{team2}: {t2Msgs} msgs</span>
        </div>
      </div>
      {peakOver && (
        <div className="fa-stat-card" style={{ gridColumn: '1 / -1', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.68rem', color: '#475569' }}>🔥 Peak hype</span>
          <span style={{ fontSize: '0.75rem', color: '#f97316', fontWeight: 700 }}>Over {peakOver.over} · {peakOver.energyLevel}% energy</span>
        </div>
      )}
    </div>
  )
}

// ── Main FanAnalyticsPanel ────────────────────────────────────────────────
export default function FanAnalyticsPanel({ overHistory, team1, team2, userTeam, totalMessages, totalReactions, fanCount }: Props) {
  const t1cfg = getTeamConfig(team1)
  const t2cfg = getTeamConfig(team2)

  return (
    <section className="fan-analytics-panel">
      <div className="fa-header">
        <div>
          <span className="eyebrow">📈 Fan Analytics · Powered by Gemini</span>
          <h2>Fan Mood History</h2>
          <p style={{ fontSize: '0.78rem', color: '#475569', margin: '4px 0 0' }}>
            Gemini analyzes fan sentiment at the end of every over — stored throughout the match
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ background: 'rgba(249,115,22,0.15)', color: '#f97316', border: '1px solid rgba(249,115,22,0.3)', borderRadius: 99, padding: '3px 10px', fontSize: '0.68rem', fontWeight: 700 }}>
            {overHistory.length} overs analyzed
          </span>
        </div>
      </div>

      {/* Stats grid */}
      <ParticipationStats
        history={overHistory} totalMessages={totalMessages} totalReactions={totalReactions} fanCount={fanCount}
        team1={team1} team2={team2} t1Color={t1cfg.primary} t2Color={t2cfg.primary}
      />

      {/* Energy timeline */}
      <div className="fa-chart-card">
        <EnergyTimeline history={overHistory} t1Color={t1cfg.primary} t2Color={t2cfg.primary} team1={team1} team2={team2} />
      </div>

      {/* Donut + Hype spikes side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="fa-chart-card">
          <MoodDonut history={overHistory} />
        </div>
        <div className="fa-chart-card">
          <HypeSpikeList history={overHistory} />
        </div>
      </div>

      {/* Over-by-over table */}
      <div className="fa-chart-card">
        <OverMoodTable history={overHistory} team1={team1} team2={team2} t1Color={t1cfg.primary} t2Color={t2cfg.primary} />
      </div>

      {/* Latest Gemini summary */}
      {overHistory.length > 0 && overHistory[overHistory.length - 1].geminiSummary && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(56,189,248,0.08), rgba(10,20,38,0.95))',
          border: '1px solid rgba(56,189,248,0.2)', borderRadius: 14, padding: '12px 16px',
        }}>
          <span className="fa-section-label" style={{ display: 'block', marginBottom: 6 }}>🤖 Gemini's Latest Over Summary</span>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#e2e8f0', fontStyle: 'italic' }}>
            "{overHistory[overHistory.length - 1].geminiSummary}"
          </p>
          <span style={{ fontSize: '0.65rem', color: '#475569', marginTop: 4, display: 'block' }}>
            — Over {overHistory[overHistory.length - 1].over} · {overHistory[overHistory.length - 1].score}
          </span>
        </div>
      )}
    </section>
  )
}
