import { PersonStanding } from 'lucide-react'
import { useEffect, useState } from 'react'
import { imageUrl } from '@/lib/exercises'
import type { Exercise } from '@/lib/types'
import { cx } from '@/ui'

/**
 * Exercise photos (start + end position). When animated, it flips between the
 * two frames like a flip-book: a hard cut, then the pose holds.
 * A long cross-fade looked like a double exposure, so we avoid it.
 */
export function ExerciseImage({ ex, animate = false, className, rounded = 'rounded-[10px]' }: { ex: Exercise; animate?: boolean; className?: string; rounded?: string }) {
  const [frame, setFrame] = useState(0)
  const [failed, setFailed] = useState(false)
  const [portrait, setPortrait] = useState(false)
  useEffect(() => {
    if (!animate || ex.images < 2) return
    const t = setInterval(() => setFrame((f) => (f + 1) % 2), 1100)
    return () => clearInterval(t)
  }, [animate, ex.images])

  if (ex.images === 0 || failed) {
    return (
      <div className={cx('grid place-items-center bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] text-[color:var(--accent)]', rounded, className)}>
        <PersonStanding size={animate ? 64 : 26} strokeWidth={1.6} />
      </div>
    )
  }
  const fit = portrait ? 'object-contain' : 'object-cover'
  return (
    <div className={cx('relative overflow-hidden bg-white', rounded, className)}>
      <img
        src={imageUrl(ex, 0)}
        alt={animate ? `${ex.title}: Startposition` : ''}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={(e) => setPortrait(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
        onError={() => setFailed(true)}
        className={cx('absolute inset-0 h-full w-full', fit)}
      />
      {ex.images > 1 && (animate || frame === 1) && (
        <img
          src={imageUrl(ex, 1)}
          alt={animate ? `${ex.title}: Endposition` : ''}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={cx('absolute inset-0 h-full w-full', fit, frame === 1 ? 'visible' : 'invisible')}
        />
      )}
    </div>
  )
}
