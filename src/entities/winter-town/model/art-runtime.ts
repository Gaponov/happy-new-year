import { secretIds, type SecretId } from '../../../shared/config/secrets/index.ts'
export type LightLevel = { current: number }
export type ArtLighting = { lamps: LightLevel[]; keeperSign: LightLevel; arch: LightLevel; decorations:LightLevel; tree:LightLevel; star:LightLevel; islands:LightLevel; reactions:ReactionLevels; echoes:ReactionLevels; keeperWindows:LightLevel; keeperDecorations:LightLevel; firstHouseWindows:LightLevel; firstHouseDecorations:LightLevel; bakeryWindows:LightLevel; bakeryDecorations:LightLevel }
export const createArtLighting = (): ArtLighting => ({lamps:Array.from({length:4},()=>({current:0})),keeperSign:{current:0},arch:{current:0},decorations:{current:0},tree:{current:0},star:{current:0},islands:{current:0},reactions:createReactionLevels(),echoes:createReactionLevels(),keeperWindows:{current:0},keeperDecorations:{current:0},firstHouseWindows:{current:0},firstHouseDecorations:{current:0},bakeryWindows:{current:0},bakeryDecorations:{current:0}})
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

export const reactionDurations: Record<SecretId, number> = {
  'lamp-switch': 1670, woodpile: 1500, 'bakery-bell': 1250,
  weathercock: 1800, 'tree-plug': 1900, mitten: 2100, 'frozen-bell': 1800,
}
export type ReactionStarts = Readonly<Partial<Record<SecretId, number>>>
export type ReactionLevels = Record<SecretId, LightLevel>
export const createReactionLevels = (): ReactionLevels =>
  Object.fromEntries(secretIds.map(id=>[id,{current:0}])) as ReactionLevels
export const clamp01 = (v:number) => Math.max(0,Math.min(1,v))
export const ease = (v:number) => {const t=clamp01(v); return t*t*(3-2*t)}
export function reactionLevel(id:SecretId,found:boolean,startedAt:number|undefined,now:number,reduced:boolean){
  if(!found)return 0
  if(startedAt===undefined||reduced)return 1
  return clamp01((now-startedAt)/reactionDurations[id])
}

export function spiralBulbLevel(progress:number,index:number){
  return clamp01((progress*70-index)/7)
}

export type ReactionEcho = {id:SecretId;startedAt:number;sequence:number}
export const echoDuration=900
export function echoLevel(startedAt:number,now:number,reduced:boolean){
  if(reduced)return 0
  const t=clamp01((now-startedAt)/echoDuration)
  return t===0||t===1?0:Math.sin(t*Math.PI*4)*Math.sin(t*Math.PI)
}
