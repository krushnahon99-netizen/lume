'use client'

import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { failed: boolean }

export class WebGLBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="flex h-full w-full items-center justify-center p-6 text-center">
        <div className="max-w-sm space-y-2">
          <p className="font-serif text-2xl">{"This device can't display 3D right now"}</p>
          <p className="text-sm text-muted-foreground">
            The viewer needs WebGL. Try enabling hardware acceleration in your browser settings or open the page on
            another device.
          </p>
        </div>
      </div>
    )
  }
}
