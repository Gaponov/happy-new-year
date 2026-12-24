export type LightLevel = { current: number }
export type ArtLighting = { lamps: LightLevel[]; keeperSign: LightLevel; arch: LightLevel; decorations:LightLevel; tree:LightLevel; star:LightLevel; islands:LightLevel }
export const createArtLighting = (): ArtLighting => ({lamps:Array.from({length:4},()=>({current:0})),keeperSign:{current:0},arch:{current:0},decorations:{current:0},tree:{current:0},star:{current:0},islands:{current:0}})
export function awakeningLevel(found:boolean,startedAt:number|null,now:number,index:number,reduced:boolean){
  if(!found)return 0
  if(startedAt===null)return 1
  const t=Math.max(0,Math.min(1,(now-startedAt-(reduced?0:index*280))/(reduced?180:550)))
  return t*t*(3-2*t)
}
export function createAtmosphereClock(){
  let elapsed=0,last:number|null=null
  return {
    resetFrame(){last=null},
    tick(now:number,paused:boolean){
      if(last!==null&&!paused)elapsed+=Math.max(0,now-last)
      last=now;return elapsed
    },
  }
}
