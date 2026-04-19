import { type FormEvent } from 'react'
import type { ChatMessage, ReactionKey, ReactionOption, TeamKey } from '@/types/fanpulse'
import type { MessageAnalysis } from '@/lib/gemini'
import { getLocalMood } from '@/lib/gemini'
import type { MatchInfo } from '@/lib/cricketApi'
import { getTeamConfig, getTeamEmoji } from '@/lib/teamConfig'

interface LiveRoomProps {
  draft: string
  messages: ChatMessage[]
  userTeam: TeamKey
  fanName: string
  matchInfo: MatchInfo
  reactionOptions: ReactionOption[]
  reactionTotals: Record<ReactionKey, number>
  messageAnalyses: Record<string, MessageAnalysis>
  isEnhancing: boolean
  onDraftChange: (v: string) => void
  onReact: (r: ReactionKey) => void
  onSend: () => void
  onShoutout: () => void
  onBoo: () => void
  onReactToMessage: (id: string, emoji: string) => void
  onEnhanceDraft: () => void
}

const MSG_REACTIONS = ['🔥', '😂', '❤️', '👎', '🫡']

const MOOD_COLORS: Record<string, string> = {
  'Hyped 🔥': '#f97316', 'Confident 😎': '#22c55e', 'Nervous 😬': '#facc15',
  'Celebrating 🎉': '#a78bfa', 'Frustrated 😤': '#ef4444', 'Trolling 😂': '#38bdf8', 'Tense 😰': '#f43f5e',
}

function IntensityBar({ value }: { value: number }) {
  const color = value > 80 ? '#f97316' : value > 55 ? '#38bdf8' : '#64748b'
  return (
    <div className="intensity-bar-wrap">
      <div className="intensity-bar" style={{ width: `${value}%`, background: color }} />
    </div>
  )
}

function LiveRoom({ draft, messages, userTeam, fanName, matchInfo, reactionOptions, reactionTotals, messageAnalyses, isEnhancing, onDraftChange, onReact, onSend, onShoutout, onBoo, onReactToMessage, onEnhanceDraft }: LiveRoomProps) {
  // Derive opponent from live match info — works for any two teams
  const otherTeam = [matchInfo.team1Short, matchInfo.team2Short].find(t => t !== userTeam) ?? matchInfo.team2Short
  const userCfg = getTeamConfig(userTeam)
  const otherCfg = getTeamConfig(otherTeam)

  const handleSubmit = (e: FormEvent) => { e.preventDefault(); onSend() }

  return (
    <section className="live-room-new">
      <div className="match-banner">
        <div className="match-banner-left">
          <span className="eyebrow">🏏 LIVE MATCH · Gemini AI monitoring every message</span>
          <h2 className="match-banner-title">{matchInfo.title}</h2>
          <span className="match-banner-venue">{matchInfo.venue} · {matchInfo.competition}</span>
        </div>
        <div className="match-banner-right">
          <span className="match-banner-audience">{matchInfo.isLive ? '🟢 LIVE' : '⏸️ Ended'} · 2.8M viewers</span>
        </div>
      </div>

      <div className="fan-vs-header">
        <div className="fan-side-label" style={{ color: userCfg.primary }}>
          {userCfg.emoji} {userTeam} Fans
          <span className="your-side-badge">YOU</span>
        </div>
        <div className="fan-vs-badge">⚔️ VS ⚔️</div>
        <div className="fan-side-label" style={{ color: otherCfg.primary }}>
          {otherCfg.emoji} {otherTeam} Fans
        </div>
      </div>

      <div className="global-reactions-bar">
        {reactionOptions.map(r => (
          <button key={r.emoji} type="button" className="global-reaction-btn" onClick={() => onReact(r.emoji)}>
            <span className="reaction-emoji">{r.emoji}</span>
            <span className="reaction-count">{reactionTotals[r.emoji]}</span>
          </button>
        ))}
        <span className="gemini-monitoring-label">🤖 Gemini analyzing fan sentiment in real-time</span>
      </div>

      <div className="live-room-body">
        <div className="chat-feed-col">
          <div className="chat-feed">
            {messages.map(msg => {
              // Use Gemini analysis if available, else instant local fallback for every message
              const isGeminiBot = msg.author === '🤖 Gemini AI'
              const analysis: MessageAnalysis = messageAnalyses[msg.id] ?? getLocalMood(msg.text)
              const moodColor = MOOD_COLORS[analysis.mood] ?? '#94a3b8'
              const isMatch = msg.author !== '🏏 Match Feed' && !isGeminiBot
              return (
                <div key={msg.id}
                  className={`chat-msg ${isGeminiBot ? 'msg-gemini' : msg.team === userTeam ? 'msg-rcb' : msg.team === otherTeam ? 'msg-dc' : 'msg-neutral'} ${msg.author === fanName ? 'msg-mine' : ''}`}
                  style={{ borderLeftColor: isGeminiBot ? '#38bdf8' : getTeamConfig(msg.team).primary }}>
                  <div className="msg-header">
                    <span className="msg-author" style={isGeminiBot ? { color: '#38bdf8' } : {}}>
                      {isGeminiBot ? '🤖' : getTeamEmoji(msg.team)} {msg.author}
                    </span>
                    {isMatch && (
                      <span className="msg-mood-badge" style={{ background: `${moodColor}22`, color: moodColor, border: `1px solid ${moodColor}44` }}>
                        {analysis.mood}
                      </span>
                    )}
                    {isGeminiBot && (
                      <span style={{ background: 'rgba(56,189,248,0.15)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.3)', borderRadius: 99, padding: '1px 7px', fontSize: '0.62rem', fontWeight: 700 }}>
                        Gemini
                      </span>
                    )}
                    <span className="msg-time">{msg.timestampLabel}</span>
                  </div>
                  <p className="msg-text" style={isGeminiBot ? { color: '#e2e8f0', fontStyle: 'italic' } : {}}>{msg.text}</p>
                  {isMatch && <IntensityBar value={analysis.intensity} />}
                  {isMatch && analysis.suggestedReply && msg.author === fanName && (
                    <div className="ai-suggested-reply">
                      <span>🤖 AI suggests:</span> "{analysis.suggestedReply}"
                    </div>
                  )}
                  {!isGeminiBot && (
                    <div className="msg-reactions">
                      {MSG_REACTIONS.map(e => (
                        <button key={e} type="button" className="msg-react-btn" onClick={() => onReactToMessage(msg.id, e)}>{e}</button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="composer-col">
          <div className="composer-panel" style={{
            background: `linear-gradient(145deg, ${userCfg.primary}18, rgba(10,20,38,0.95))`,
            borderColor: `${userCfg.primary}33`,
            borderWidth: 1, borderStyle: 'solid', borderRadius: 20, padding: 20,
          }}>
            <div className="composer-identity">
              <span className="team-loyalty-badge" style={{ background: `${userCfg.primary}22`, color: userCfg.primary, border: `1px solid ${userCfg.primary}44` }}>
                {userCfg.emoji} {userTeam} · {fanName}
              </span>
            </div>

            <form onSubmit={handleSubmit} className="composer-form">
              <textarea
                rows={4}
                value={draft}
                onChange={e => onDraftChange(e.target.value)}
                placeholder={`What's on your mind as a ${userTeam} fan?`}
                className="composer-textarea"
              />
              <div className="composer-btn-row">
                <button type="submit" className="send-btn" style={{ background: `linear-gradient(135deg, ${userCfg.primary}, ${userCfg.primary}99)`, color: '#fff' }}>
                  Send 💬
                </button>
                <button type="button" className="enhance-btn" onClick={onEnhanceDraft} disabled={isEnhancing || !draft.trim()}>
                  {isEnhancing ? '⏳' : '✨ AI Enhance'}
                </button>
              </div>
            </form>

            <div className="action-buttons">
              <button type="button" className="shoutout-btn" style={{ background: `linear-gradient(135deg, ${userCfg.primary}, ${userCfg.primary}99)`, color: '#fff' }} onClick={onShoutout}>
                🔥 SHOUTOUT {userTeam}!
              </button>
              <button type="button" className="boo-btn" onClick={onBoo}>
                👎 BOO {otherTeam}!
              </button>
            </div>

            <div className="composer-hint">
              ✨ <strong>Gemini AI</strong> analyzes your messages in real-time.<br />
              <span style={{ color: '#38bdf8' }}>💡 Mention <strong>@gemini</strong> or ask a question → Gemini replies instantly!</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LiveRoom

