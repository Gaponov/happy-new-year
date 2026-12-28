import { useId, useLayoutEffect, useRef } from 'react'

type ConfirmDialogProps = {
  title: string
  description: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}

// Нативный элемент dialog обеспечивает модальность и удержание фокуса,
// а его содержимое и оформление полностью принадлежат открытке.
export function ConfirmDialog({ title, description, confirmLabel, onCancel, onConfirm }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    cancel.current?.focus({ preventScroll: true })
    return () => { if (dialog.open) dialog.close() }
  }, [])

  const finish = (confirmed: boolean) => {
    ref.current?.close()
    if (confirmed) onConfirm()
    else onCancel()
  }

  return <dialog ref={ref} className="confirm-dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => { event.preventDefault(); finish(false) }}>
    <img className="confirm-dialog-symbol" src={import.meta.env.BASE_URL + 'snowflake.svg'} alt="" />
    <h2 id={titleId}>{title}</h2>
    <p id={descriptionId}>{description}</p>
    <div className="confirm-dialog-actions">
      <button ref={cancel} type="button" className="confirm-dialog-cancel" onClick={() => finish(false)}>Отмена</button>
      <button type="button" className="confirm-dialog-confirm" onClick={() => finish(true)}>{confirmLabel}</button>
    </div>
  </dialog>
}
