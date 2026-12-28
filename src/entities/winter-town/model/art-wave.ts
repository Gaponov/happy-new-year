import { artPaths, artSecretPosition, artSecretBindings, artLayout, transformArtPoint } from './art-layout.ts'
import type { Point, SecretId } from './layout.ts'

type Waypoint = { position: Point; rotation: Point }
export type WavePool = Waypoint & { threshold: number; size: number }
const ground = (x: number,z: number): Waypoint => ({position:[x,.235,z],rotation:[-Math.PI/2,0,0]})
const at = (position: Point, rotation: Point = [-Math.PI/2,0,0]): Waypoint => ({position,rotation})
const local = (id: 'keeper'|'first-house'|'bakery', point: Point, rotation: Point) => at(transformArtPoint(point,artLayout[id]),rotation)
const side: Point = [0,Math.PI/2,0]
const front: Point = [0,0,0]
const hub = ground(-.7,.8)
export const waveTree = ground(.75,-.3).position

// Подводы по опоре, кровле, фасаду и снегу — не прямые лучи от тайника к ёлке.
function connector(id: SecretId): Waypoint[] {
  const p = artSecretPosition(id)
  switch(id) {
    case 'lamp-switch': return [at(p,front),at([p[0],.235,p[2]],front),ground(0,3.2),ground(-.7,1.7),hub]
    case 'woodpile': return [at(p,front),ground(-2.68,-4.12),ground(-1.35,-4.12),ground(-1.35,-1.15),ground(-1.2,-.8),hub]
    case 'bakery-bell': return [at(p,side),at([p[0],.235,p[2]],side),ground(-4.55,3.35),ground(-3.05,3.6),ground(-1.6,2.7),ground(-.7,1.2),hub]
    case 'weathercock': return [at(p,side),
      local('keeper',[.55,2.84,-.15],[-Math.PI/2,.55,0]),
      local('keeper',[1.05,2.55,-.15],[-Math.PI/2,.55,0]),
      local('keeper',[1.66,2.13,-.15],[-Math.PI/2,.55,0]),
      local('keeper',[1.66,1.92,-.15],side),
      local('keeper',[1.26,1.85,-.15],side),
      local('keeper',[1.26,.27,-.15],side),
      ground(3.55,3.8),ground(2.985,4.4),ground(1,4.4),ground(0,3.2),ground(-.7,1.7),hub]
    case 'tree-plug': return [at(p),ground(.75,-1.88),ground(-.7,-1.88),ground(-.7,-.8),hub]
    case 'mitten': return [at(p),ground(2.15,-4.6),ground(2.6,-3.6),ground(2.6,-1.15),ground(2.5,1.35),ground(.7,1.5),hub]
    case 'frozen-bell': return [at(p),ground(4.7,-1.8),ground(4.05,-1.8),ground(3.45,-1.8),ground(2.5,1.35),ground(.7,1.5),hub]
  }
}

const distance = (a:Point,b:Point) => Math.hypot(...a.map((v,i)=>v-b[i]))
function samples(path:Waypoint[],start:number,end:number,size=.65):WavePool[] {
  const lengths=path.slice(1).map((p,i)=>distance(p.position,path[i].position))
  const total=lengths.reduce((a,b)=>a+b,0)
  let d=0
  const result:WavePool[]=[]
  lengths.forEach((length,i)=>{
    const a=path[i],b=path[i+1],n=Math.max(1,Math.ceil(length/.32))
    for(let k=0;k<n;k++){
      const t=k/n
      result.push({position:a.position.map((v,j)=>v+(b.position[j]-v)*t) as Point,rotation:a.rotation,threshold:start+(end-start)*(d+length*t)/total,size})
    }
    d+=length
  })
  result.push({...path.at(-1)!,threshold:end,size})
  return result
}

export function artWavePools(source:Point): WavePool[] {
  const id=artSecretBindings.find(b=>artSecretPosition(b.id).every((v,i)=>v===source[i]))?.id??'lamp-switch'
  const route=connector(id)
  // Основной фронт сначала идёт от найденного предмета, затем расходится по дорогам.
  // Последняя точка — основание ёлки; ветви дорожек не создают проходов сквозь дома.
  const pools=samples(route,0,.40,.48)
  const timings = [[.42,.65],[.46,.73],[.42,.70],[.54,.76],[.52,.76]] as const
  for(const [index,path] of artPaths.entries()){
    const points=path.map(p=>ground(p[0],p[2]))
    if(distance(points[0].position,hub.position)>distance(points.at(-1)!.position,hub.position))points.reverse()
    pools.push(...samples(points,timings[index][0],timings[index][1]))
  }
  pools.push(...samples([hub,ground(-.45,1.5),ground(.7,1.5)],.42,.52,.65))
  // Передние фасады, как в художественном финале 05.
  for(const [i,name] of (['keeper','first-house','bakery'] as const).entries()){
    const placement=artLayout[name]
    pools.push({position:[placement.position[0],1.1*placement.scale[1],placement.position[2]+1.19*placement.scale[2]],rotation:front,threshold:.65+i*.04,size:1.15})
  }
  return [...pools,...samples([hub,ground(-.7,.15),ground(.1,-.3),at(waveTree)],.78,.90,.8)]
}
