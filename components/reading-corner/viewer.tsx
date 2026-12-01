'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { useProgress } from '@react-three/drei'
import { Lamp, LampDesk, RotateCcw, Rotate3d } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WebGLBoundary } from './webgl-boundary'

const SceneCanvas = dynamic(() => import('./scene-canvas'), { ssr: false })

function LoadingOverlay() {
  const { active, progress } = useProgress()
  const done = !active && progress >= 100
  return (
    <div
      aria-live="polite"
      className={cn(
        'pointer-events-none absolute inset-0 flex items-center justify-center bg-background transition-opacity duration-700',
        done ? 'opacity-0' : 'opacity-100',
      )}
    >
      <div className="flex w-56 flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground">Loading scene… {Math.round(progress)}%</p>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  )
}

function ControlButton({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed?: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        'flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium backdrop-blur-md transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        pressed ? 'bg-primary text-primary-foreground' : 'bg-card/70 text-card-foreground hover:bg-card',
      )}
    >
      {children}
      <span>{label}</span>
    </button>
  )
}

export function ReadingCornerViewer() {
  const [lampOn, setLampOn] = useState(true)
  const [autoRotate, setAutoRotate] = useState(false)
  const [resetKey, setResetKey] = useState(0)

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <h1 className="sr-only">Cozy Reading Corner — interactive 3D viewer</h1>
      <div className="absolute inset-0">
        <WebGLBoundary>
          <SceneCanvas lampOn={lampOn} autoRotate={autoRotate} resetKey={resetKey} />
          <LoadingOverlay />
        </WebGLBoundary>
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-1 p-5 md:p-8">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Lume · Blender scene</p>
        <p className="font-serif text-2xl text-balance md:text-4xl">Cozy Reading Corner</p>
        <p className="max-w-sm text-sm text-muted-foreground text-pretty">
          Late-afternoon light, an oak floor and a well-loved armchair. Drag to orbit, scroll or pinch to zoom.
        </p>
      </header>

      <nav
        aria-label="Viewer controls"
        className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 p-5 md:justify-end md:p-8"
      >
        <ControlButton pressed={lampOn} onClick={() => setLampOn((v) => !v)} label={lampOn ? 'Lamp on' : 'Lamp off'}>
          {lampOn ? <LampDesk className="size-4" aria-hidden /> : <Lamp className="size-4" aria-hidden />}
        </ControlButton>
        <ControlButton pressed={autoRotate} onClick={() => setAutoRotate((v) => !v)} label="Auto-rotate">
          <Rotate3d className="size-4" aria-hidden />
        </ControlButton>
        <ControlButton onClick={() => setResetKey((k) => k + 1)} label="Reset view">
          <RotateCcw className="size-4" aria-hidden />
        </ControlButton>
      </nav>
    </main>
  )
}
