// AI-assisted - see AI-USAGE.md #9
import { useState, useEffect } from 'react'

const COUNT_MS = 1200
const CONFETTI = Array.from({ length: 24 }, (_, i) => i)

// true if the player asked their device for less motion
function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

// end screen: counts the score up from 0, then drops confetti
function FinalScore({ score }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? score : 0))

  useEffect(() => {
    if (prefersReducedMotion()) return

    let frame
    let startTime

    // runs once per screen repaint until the count reaches the score
    function tick(now) {
      startTime ??= now
      const progress = Math.min((now - startTime) / COUNT_MS, 1)
      setShown(Math.round(score * progress))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [score])

  return (
    <>
      {/* the changing number is hidden from screen readers, they get the final score once */}
      <p>
        Final score:{' '}
        <span className="final-score" aria-hidden="true">{shown}</span>
        <span className="sr-only" role="status">{score}</span>
      </p>

      {/* only celebrate if they scored something */}
      {score > 0 && shown === score && (
        <div className="confetti" aria-hidden="true">
          {CONFETTI.map(i => (
            <span
              key={i}
              style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.1}s` }}
            />
          ))}
        </div>
      )}
    </>
  )
}

export default FinalScore
