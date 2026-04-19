import { useCallback, useEffect, useRef, useState } from 'react'
import type { BallEvent, BallOutcomeKey, LiveScore } from '@/types/fanpulse'

const DESCRIPTIONS: Record<BallOutcomeKey, string[]> = {
  dot: ['Blocked firmly back', 'Beaten outside off', 'Tight line, no run', 'Defended back'],
  '1': ['Pushed for a quick single', 'Tucked away for one', 'Rotates strike'],
  '2': ['Driven into the gap — two runs!', 'Good running, two taken'],
  '3': ['Three! Misfield at mid-off!', 'Fast running between wickets, three!'],
  '4': ['FOUR! Crashing through covers!', 'BOUNDARY! Driven beautifully!', 'Slapped through point — FOUR!', 'Smashed to the fence!'],
  '6': ['SIX! MASSIVE hit over long-on!', 'MAXIMUM! Into the second tier!', 'HUGE SIX — out of the stadium!', 'Stepped down and lofted for SIX!'],
  W: ['WICKET! Caught at deep mid-wicket!', 'OUT! LBW — big shout given!', 'BOWLED HIM! Middle stump gone!', 'RUN OUT! Direct hit — gone!'],
  wide: ['Wide ball — down leg side', 'Signalled wide — extra run'],
  nb: ['No ball! Front foot — free hit coming!', 'No ball called — free hit!'],
}

function pickDesc(o: BallOutcomeKey): string {
  const arr = DESCRIPTIONS[o]
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickOutcome(reqRate: number, ballsLeft: number, wickets: number): BallOutcomeKey {
  const isEndgame = ballsLeft <= 6
  const isHighPressure = reqRate > 10
  const wFactor = wickets >= 7 ? 3 : wickets >= 5 ? 2 : 1

  // weights: dot, 1, 2, 3, 4, 6, W, wide, nb
  let w = [22, 18, 8, 3, 20, 13, 5 * wFactor, 4, 3]
  if (isHighPressure) w = [14, 14, 7, 3, 22, 20, 8 * wFactor, 4, 3]
  if (isEndgame) w = [10, 11, 6, 2, 24, 22, 6 * wFactor, 4, 3]

  const keys: BallOutcomeKey[] = ['dot', '1', '2', '3', '4', '6', 'W', 'wide', 'nb']
  const total = w.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < keys.length; i++) {
    r -= w[i]
    if (r <= 0) return keys[i]
  }
  return '1'
}

interface MatchState {
  over: number
  ball: number
  runs: number
  wickets: number
  target: number
  done: boolean
}

export function useLiveMatch(seedScore?: LiveScore, autoAdvance = true) {
  // Derive initial state from seedScore (live API data) or fall back to a safe default
  const init = seedScore ?? {
    batting: { team: 'TBD', runs: 0, wickets: 0, overs: '0.0', currentOver: '' },
    bowling: { team: 'TBD', runs: 0, wickets: 0, overs: '0.0' },
    target: 0, required: 0, requiredBalls: 120,
    currentRunRate: 0, requiredRunRate: 0,
    status: 'live' as const, matchPhase: '⚡ Match starting…',
  }

  const [score, setScore] = useState<LiveScore>(init)
  const [ballHistory, setBallHistory] = useState<BallEvent[]>([])
  const [latestBall, setLatestBall] = useState<BallEvent | null>(null)
  const [matchOver, setMatchOver] = useState(false)

  // Parse "7.3" → over=7, ball=3
  const parsedOvers = parseFloat(init.batting.overs ?? '0')
  const seedOver = Math.floor(parsedOvers)
  const seedBall = Math.round((parsedOvers - seedOver) * 10)

  const stateRef = useRef<MatchState>({
    over: seedOver,
    ball: seedBall,
    runs: init.batting.runs,
    wickets: init.batting.wickets,
    target: init.target,
    done: init.status === 'ended',
  })

  // When live API pushes a fresh real score, resync simulation state
  useEffect(() => {
    if (!seedScore) return
    const overs = parseFloat(seedScore.batting.overs ?? '0')
    const o = Math.floor(overs)
    const b = Math.round((overs - o) * 10)
    stateRef.current = {
      over: o,
      ball: b,
      runs: seedScore.batting.runs,
      wickets: seedScore.batting.wickets,
      target: seedScore.target,
      done: seedScore.status === 'ended',
    }
    setScore(seedScore)
    if (seedScore.status === 'ended') setMatchOver(true)
  }, [seedScore])

  const advanceBall = useCallback(() => {
    const s = stateRef.current
    if (s.done) return

    const required = s.target - s.runs
    const ballsLeft = (20 - s.over) * 6 - s.ball
    if (ballsLeft <= 0) { stateRef.current.done = true; return }

    const reqRate = (required / ballsLeft) * 6
    const outcome = pickOutcome(reqRate, ballsLeft, s.wickets)

    const isLegal = outcome !== 'wide' && outcome !== 'nb'
    const isWicket = outcome === 'W'
    const runsScored = isWicket ? 0 : outcome === 'dot' ? 0 : outcome === 'wide' || outcome === 'nb' ? 1 : parseInt(outcome)

    const newRuns = s.runs + runsScored
    const newWickets = s.wickets + (isWicket ? 1 : 0)
    let newBall = s.ball + (isLegal ? 1 : 0)
    let newOver = s.over
    if (newBall >= 6) { newBall = 0; newOver += 1 }

    const newRequired = s.target - newRuns
    const newBallsLeft = (20 - newOver) * 6 - newBall
    const newCRR = newOver > 0 ? newRuns / (newOver + newBall / 6) : 0
    const newRRR = newBallsLeft > 0 ? (newRequired / newBallsLeft) * 6 : 0

    const chaseWon = newRuns >= s.target
    const allOut = newWickets >= 10
    const oversUp = newOver >= 20
    const isDone = chaseWon || allOut || oversUp

    const ball: BallEvent = {
      over: s.over,
      ballInOver: s.ball + (isLegal ? 1 : 0),
      outcome,
      runs: isWicket ? -1 : runsScored,
      description: pickDesc(outcome),
      timestamp: Date.now(),
    }

    stateRef.current = { over: newOver, ball: newBall, runs: newRuns, wickets: newWickets, target: s.target, done: isDone }

    const phase = newOver >= 19 ? '⚡ Last over!' : newOver >= 17 ? `Death overs · ${20 - newOver} overs left` : 'Middle overs'

    setScore((prev) => ({
      batting: {
        team: prev.batting.team,
        runs: newRuns,
        wickets: newWickets,
        overs: `${newOver}.${newBall}`,
        currentOver: isWicket ? 'W' : outcome === 'dot' ? '·' : outcome === 'wide' ? 'Wd' : outcome === 'nb' ? 'Nb' : outcome,
      },
      bowling: { ...prev.bowling },
      target: s.target,
      required: Math.max(0, newRequired),
      requiredBalls: Math.max(0, newBallsLeft),
      currentRunRate: parseFloat(newCRR.toFixed(2)),
      requiredRunRate: newBallsLeft > 0 ? parseFloat(newRRR.toFixed(2)) : 0,
      status: isDone ? 'ended' : 'live',
      matchPhase: chaseWon
        ? `🎉 ${prev.batting.team} WIN! What a chase!`
        : allOut
          ? `😱 ${prev.bowling.team} WIN! Defended!`
          : phase,
    }))

    setBallHistory(prev => [ball, ...prev.slice(0, 29)])
    setLatestBall(ball)
    if (isDone) setMatchOver(true)
  }, [])

  useEffect(() => {
    if (!autoAdvance) return
    const timer = setInterval(advanceBall, 2500)
    return () => clearInterval(timer)
  }, [autoAdvance, advanceBall])

  return { score, ballHistory, latestBall, matchOver, advanceBall }
}
