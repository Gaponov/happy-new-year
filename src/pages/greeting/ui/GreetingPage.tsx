import type { ComponentProps } from 'react'
import { ResourceCredits } from './ResourceCredits'
import { IslandScene } from '../../../widgets/island-scene'
export function GreetingPage({scene}: {scene?:ComponentProps<typeof IslandScene>}={}) {
  return <main className="greeting">
    <header><img src={`${import.meta.env.BASE_URL}snowflake.svg`} alt="" width="28" height="28" /><span>Зимняя открытка</span></header>
    <h1 className="scene-title">Оживи зимний город</h1>
    <section className="intro" aria-label="О зимнем городе"><p>Там, где начинается волшебство</p><p className="description">У каждого дома есть маленькая тайна.</p></section>
    <IslandScene {...scene} />
    <ResourceCredits />
  </main>
}
