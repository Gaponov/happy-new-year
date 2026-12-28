import type { RefObject } from 'react'
import type { SecretId } from '../../../shared/config/secrets/index.ts'

const hints: Record<SecretId, string> = {
  'lamp-switch': 'Осмотрите фонарь у входа на площадь.',
  woodpile: 'Обойдите высокий дом: сзади сложены поленья.',
  'bakery-bell': 'Осмотрите боковую стену розового домика.',
  weathercock: 'Посмотрите повнимательнее на крышу домика с вывеской Frontend Universe.',
  'tree-plug': 'Осмотрите основание ёлки с обратной стороны.',
  mitten: 'На обратной стороне острова загляните в сугроб.',
  'frozen-bell': 'Присмотритесь к тому, что прячется под мостиком.',
}

export function SearchHint({available, opened, request, buttonRef}: {
  available: boolean; opened: SecretId | null; request: () => void; buttonRef: RefObject<HTMLButtonElement | null>
}) {
  return <div className="search-hint">
    {available && <button className="hint-button" ref={buttonRef} type="button" aria-expanded={opened !== null} aria-controls="hint-message" onClick={request}>Подсказка</button>}
    <p id="hint-message" className="hint-message" role="status" aria-atomic="true">{available && opened ? hints[opened] : ''}</p>
  </div>
}
