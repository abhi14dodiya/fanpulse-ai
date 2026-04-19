import { useState } from 'react'
import type { TeamKey } from '@/types/fanpulse'
import type { MatchInfo } from '@/lib/cricketApi'
import { getTeamConfig } from '@/lib/teamConfig'

interface TeamSelectScreenProps {
  matchInfo: MatchInfo
  onSelect: (team: TeamKey, name: string) => void
}

function TeamSelectScreen({ matchInfo, onSelect }: TeamSelectScreenProps) {
  const [name, setName] = useState('')
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  const teams = [matchInfo.team1Short, matchInfo.team2Short].map((key) => ({
    key,
    cfg: getTeamConfig(key),
  }))

  const handleConfirm = () => {
    if (!selected) return
    onSelect(selected, name.trim() || `${selected} Fan`)
  }

  const selectedCfg = selected ? getTeamConfig(selected) : null

  return (
    <div className="team-select-screen">
      <div className="team-select-header">
        <span className="eyebrow">⚡ FanPulse AI · Google Hackathon · Powered by Gemini</span>
        <h1 className="team-select-title">Choose Your Side</h1>
        <p className="team-select-sub">{matchInfo.title} · {matchInfo.competition}</p>
        {matchInfo.venue && <p className="team-select-venue">🏟️ {matchInfo.venue}</p>}
      </div>

      <div className="team-select-grid">
        {teams.map(({ key, cfg }) => (
          <button
            key={key}
            type="button"
            className={`team-card ${selected === key ? 'team-card-selected' : ''} ${hovered === key ? 'team-card-hovered' : ''}`}
            style={{
              borderColor: selected === key || hovered === key ? cfg.primary : 'rgba(255,255,255,0.08)',
              background: selected === key ? cfg.bg : hovered === key ? `${cfg.bg}88` : 'rgba(255,255,255,0.03)',
              boxShadow: selected === key ? `0 0 0 2px ${cfg.primary}66, 0 8px 32px ${cfg.bg}` : undefined,
            }}
            onMouseEnter={() => setHovered(key)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => setSelected(key)}
          >
            <div className="team-card-emoji">{cfg.emoji}</div>
            <div className="team-card-short" style={{ color: cfg.primary }}>{key}</div>
            <div className="team-card-fullname">{cfg.fullName}</div>
            <div className="team-card-tagline">{cfg.tagline}</div>
            <div className="team-card-players">
              {cfg.players.map((p) => (
                <span key={p} className="team-player-chip" style={{ borderColor: `${cfg.primary}44`, color: cfg.secondary }}>{p}</span>
              ))}
            </div>
            {selected === key && <div className="team-card-check" style={{ color: cfg.primary }}>✓ CHOSEN</div>}
          </button>
        ))}
      </div>

      <div className="team-select-vs">
        <div className="team-vs-divider">VS</div>
      </div>

      {selected && selectedCfg && (
        <div className="team-select-confirm">
          <div
            className="selected-badge"
            style={{ background: selectedCfg.bg, border: `1px solid ${selectedCfg.primary}55`, color: selectedCfg.primary }}
          >
            {selectedCfg.emoji} You chose {selected}
          </div>
          <div className="name-input-row">
            <input
              className="fan-name-input"
              type="text"
              placeholder={`Enter your fan name (e.g. "SuperFan_${selected}")`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
              maxLength={24}
            />
            <button
              type="button"
              className="enter-room-btn"
              style={{ background: `linear-gradient(135deg, ${selectedCfg.primary}dd, ${selectedCfg.primary}88)` }}
              onClick={handleConfirm}
            >
              Enter the Room 🏟️
            </button>
          </div>
        </div>
      )}

      <p className="team-select-footer">
        {teams.map(({ key, cfg }) => `${cfg.emoji} ${key} fans`).join(' vs ')} · React · Shoutout · Boo · Powered by Gemini AI
      </p>
    </div>
  )
}

export default TeamSelectScreen
