import { Suspense, type ComponentProps } from 'react'
import { lazyPart } from '@/app/lazy'
import type { CameraCounter as Counter } from './CameraCounter'

const Inner = lazyPart(() => import('./CameraCounter'), 'CameraCounter')

/** The camera counter, loaded on first use (it brings the pose analysis with it). */
export function CameraCounter(props: ComponentProps<typeof Counter>) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[70] bg-black" />}>
      <Inner {...props} />
    </Suspense>
  )
}
