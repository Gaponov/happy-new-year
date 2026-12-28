import { useRef, useState } from 'react'

export function ResourceCredits() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  return <footer className="resource-credits" onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); close() }
  }}>
    <button ref={trigger} type="button" aria-expanded={open} aria-controls="resource-credits-panel" onClick={() => setOpen(value => !value)}>Титры и источники</button>
    <section id="resource-credits-panel" className="credits-panel" aria-label="Титры и источники" hidden={!open}>
      <h2>Титры и источники</h2>
      <p>Музыка: <a href="https://www.scottbuckley.com.au/library/snowfall/" target="_blank" rel="noreferrer">Snowfall — Scott Buckley</a> (2018), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Использованы фрагменты с плавными переходами, изменением громкости и частоты дискретизации.</p>
      <p>Звуковые эффекты: Kenney — <a href="https://kenney.nl/assets/interface-sounds" target="_blank" rel="noreferrer">Interface Sounds</a> (WAV-конвертация <a href="https://github.com/Calinou/kenney-interface-sounds" target="_blank" rel="noreferrer">Calinou</a>), <a href="https://kenney.nl/assets/impact-sounds" target="_blank" rel="noreferrer">Impact Sounds</a> и <a href="https://kenney.nl/assets/rpg-audio" target="_blank" rel="noreferrer">RPG Audio</a>, <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0 1.0</a>. Часть эффектов смонтирована, обработана и изменена по высоте тона.</p>
      <p>Ветер и финальный перезвон созданы для проекта с помощью Sound и обработаны. Геометрия, материалы, надписи и снежинка — собственные ресурсы проекта; используется системный шрифт.</p>
      <button type="button" onClick={close}>Закрыть титры</button>
    </section>
  </footer>
}
