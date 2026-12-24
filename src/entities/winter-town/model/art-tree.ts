export const firTiers = [
  { y: .28, radius: 1.22, height: 1.35, angle: 0 },
  { y: 1.0, radius: .96, height: 1.25, angle: .24 },
  { y: 1.72, radius: .69, height: 1.1, angle: 0 },
  { y: 2.4, radius: .42, height: .95, angle: .24 },
]
export const branchRadius = (t: number, radius: number, angle: number) => radius * (1-t) * (1+.15*Math.sin(t*Math.PI)) * (1+.08*Math.cos(angle*8))
export function firSurface(y: number, angle: number, open: boolean) {
  let radius=0
  for(const tier of firTiers) for(const [offset,scale] of [[0,1],[.13,.94]]){
    const t=(y-tier.y-offset)/(tier.height*(offset?.85:1))
    if(t>=0&&t<=1)radius=Math.max(radius,branchRadius(t,tier.radius*scale,angle-tier.angle))
  }
  return radius*(open?1.08:.92)
}
