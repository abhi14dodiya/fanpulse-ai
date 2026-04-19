import type { CollaborationCard, DiscussionThread } from '@/types/fanpulse'

interface StrategyBoardProps {
  collaborationCards: CollaborationCard[]
  discussionThreads: DiscussionThread[]
}

function StrategyBoard({ collaborationCards, discussionThreads }: StrategyBoardProps) {
  return (
    <section className="board-grid">
      <article className="panel board-panel">
        <div className="board-header">
          <div>
            <span className="eyebrow">Discussion threads</span>
            <h2>What the team can build next</h2>
          </div>
        </div>

        <div className="stack-list">
          {discussionThreads.map((thread) => (
            <article key={thread.id} className="stack-card">
              <div className="stack-topline">
                <strong>{thread.title}</strong>
                <span>{thread.activity}</span>
              </div>
              <p>{thread.snippet}</p>
            </article>
          ))}
        </div>
      </article>

      <article className="panel board-panel">
        <div className="board-header">
          <div>
            <span className="eyebrow">Collaboration cards</span>
            <h2>MVP delivery board</h2>
          </div>
        </div>

        <div className="stack-list">
          {collaborationCards.map((card) => (
            <article key={card.id} className="stack-card">
              <div className="stack-topline">
                <strong>{card.title}</strong>
                <span className={`status-pill status-${card.status.toLowerCase().replace(/\s+/g, '-')}`}>{card.status}</span>
              </div>
              <p>{card.goal}</p>
              <small>Owner: {card.owner}</small>
            </article>
          ))}
        </div>
      </article>
    </section>
  )
}

export default StrategyBoard
