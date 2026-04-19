// ─── useLiveCricket ───────────────────────────────────────────────────────────
// Polls the cricapi.com live match endpoint every 30 s.
// Automatically picks the current live IPL match — zero manual config.
// Falls back to mock data when no API key is set or network is unavailable.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { LiveScore } from '@/types/fanpulse'
import { fetchLiveIPLMatch } from '@/lib/cricketApi'
import type { MatchInfo } from '@/lib/cricketApi'
import { liveScore as FALLBACK_SCORE, matchSnapshot } from '@/data/mock'

const POLL_MS = 12_000 // 12 seconds — near real-time updates

// Default match info using mock data (shown while loading / no API key)
const FALLBACK_INFO: MatchInfo = {
  id: 'mock',
  title: matchSnapshot.title,
  team1Short: FALLBACK_SCORE.bowling.team,
  team2Short: FALLBACK_SCORE.batting.team,
  team1Full: 'Royal Challengers Bengaluru',
  team2Full: 'Delhi Capitals',
  battingTeam: FALLBACK_SCORE.batting.team,
  bowlingTeam: FALLBACK_SCORE.bowling.team,
  venue: matchSnapshot.venue ?? 'M. Chinnaswamy Stadium, Bengaluru',
  status: 'live',
  isLive: true,
  competition: 'IPL 2026',
  currentBatsmen: '',
  currentBowler: '',
  matchSituation: '',
  lastWicket: '',
}

export interface LiveCricketState {
  matchInfo: MatchInfo
  score: LiveScore
  isLoading: boolean
  error: string | null
  lastUpdated: Date | null
  usingLiveData: boolean  // true = real API, false = mock/fallback
}

export function useLiveCricket(): LiveCricketState {
  const [state, setState] = useState<LiveCricketState>({
    matchInfo: FALLBACK_INFO,
    score: FALLBACK_SCORE,
    isLoading: true,
    error: null,
    lastUpdated: null,
    usingLiveData: false,
  })

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchAndUpdate = useCallback(async () => {
    const live = await fetchLiveIPLMatch()

    if (live) {
      setState({
        matchInfo: live.info,
        score: live.score,
        isLoading: false,
        error: null,
        lastUpdated: new Date(),
        usingLiveData: true,
      })
    } else {
      // No key or no match found — keep existing score, mark as mock
      setState((prev) => ({
        ...prev,
        isLoading: false,
        usingLiveData: false,
        lastUpdated: prev.lastUpdated ?? new Date(),
      }))
    }
  }, [])

  useEffect(() => {
    fetchAndUpdate()
    timerRef.current = setInterval(fetchAndUpdate, POLL_MS)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [fetchAndUpdate])

  return state
}
