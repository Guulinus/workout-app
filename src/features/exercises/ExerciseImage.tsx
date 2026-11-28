import { PersonStanding } from 'lucide-react'
import { useEffect, useState } from 'react'
import { imageUrl } from '@/lib/exercises'
import type { Exercise } from '@/lib/types'
import { cx } from '@/ui'

/**
 * Shows the exercise photos. With two photos (start + end position) it
 * cross-fades between them, which reads like a slow-motion demonstration.
 */
export function ExerciseImage({ ex, animate = false, className, rounded = 'rounded-[10px]' }: { ex: Exercise; animate?: boolean; className?: string; rounded?: string }) {
  const [frame, setFrame] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!animate || ex.images < 2) return
    const t = setInterval(() => setFrame((f) => (f + 1) % 2), 1400)
    return () => clearInterval(t)
  }, [animate, ex.images])

  if (ex.images === 0 || failed) {
    return (
      <div className={cx('grid place-items-center bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] text-[color:var(--accent)]', rounded, className)}>
        <PersonStanding size={animate ? 64 : 26} strokeWidth={1.6} />
      </div>
    )
  }
  return (
    <div className={cx('relative overflow-hidden bg-white', rounded, className)}>
      <img src={imageUrl(ex, 0)} alt={animate ? `${ex.title}: Startposition` : ''} loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      {ex.images > 1 && (
        <img
          src={imageUrl(ex, 1)}
          alt={animate ? `${ex.title}: Endposition` : ''}
          loading="lazy"
          className={cx('absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-in-out', animate && frame === 1 ? 'opacity-100' : 'opacity-0')}
        />
      )}
    </div>
  )
}
