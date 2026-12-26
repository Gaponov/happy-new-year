import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { createHintClock, hintAvailable, hintRemaining, requestHint, updateHintClock, type HintClock, type HintInput } from './clock'

type SearchInput = Omit<HintInput, 'visible'>

export function useSearchHint({ found, candidates, exploring, generation }: SearchInput) {
  const clock = useRef<HintClock | null>(null)
  const [view, setView] = useState<{available:boolean;opened:HintClock['opened']}>({available:false,opened:null})
  const syncRef = useRef<(open?: boolean) => void>(() => {})
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = (open = false) => {
      clearTimeout(timer)
      const now = performance.now()
      const input = { found, candidates, exploring, generation, visible: !document.hidden }
      let next = clock.current ? updateHintClock(clock.current, input, now) : createHintClock(input, now)
      if (open) next = requestHint(next)
      clock.current = next
      const available = hintAvailable(next)
      setView(old => old.available === available && old.opened === next.opened ? old : {available,opened:next.opened})
      if (next.running && !available) timer = setTimeout(sync, Math.max(1, Math.ceil(hintRemaining(next))))
    }
    const visibility = () => sync()
    syncRef.current = sync
    document.addEventListener('visibilitychange', visibility)
    sync()
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
      syncRef.current = () => {}
    }
  }, [found, candidates, exploring, generation])
  const request = useCallback(() => syncRef.current(true), [])
  return { available: exploring && view.available, opened: exploring ? view.opened : null, request }
}
