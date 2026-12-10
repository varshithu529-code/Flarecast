import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import './cinema.css'

export function CinemaDialog({ title, onClose, children }: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const modal = dialog.current!
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const html = document.documentElement
    const body = document.body
    const left = window.scrollX
    const top = window.scrollY
    const previous = [html.style.overflow, body.style.overflow]
    html.style.overflow = body.style.overflow = 'hidden'
    modal.showModal()
    return () => {
      modal.close()
      html.style.overflow = previous[0]
      body.style.overflow = previous[1]
      window.scrollTo({ left, top, behavior: 'instant' })
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={dialog} className="cinema" aria-label={title} onCancel={event => {
    event.preventDefault()
    onClose()
  }}>{children}</dialog>
}
