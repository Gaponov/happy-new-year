export const soundscapeTracks = {
  background: {file:'snowfall-background.wav',volume:.75,loop:true},
  finale: {file:'snowfall-finale.wav',volume:.70,loop:false},
  wind: {file:'winter-wind.wav',volume:.70,loop:true},
  chime: {file:'finale-chimes.wav',volume:.65,loop:false},
} as const
export type SoundscapeTrack = keyof typeof soundscapeTracks
export function soundscapeAudioUrls(baseUrl:string):Record<SoundscapeTrack,string> {
  const base=baseUrl.endsWith('/')?baseUrl:baseUrl+'/'
  return Object.fromEntries(Object.entries(soundscapeTracks).map(([id,t])=>[id,base+'audio/'+t.file])) as Record<SoundscapeTrack,string>
}
