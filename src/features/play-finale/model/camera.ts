import { Spherical, Vector3 } from 'three'
import type { CameraPose, FinaleView } from '../../../shared/lib/scene-camera'
const smooth=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v)}
// Проекция восьми углов габаритов на ортографические оси текущей камеры.
export function fitFinaleZoom(pose:CameraPose,view:FinaleView,width:number,height:number){
 const backward=new Vector3(...pose.position).sub(new Vector3(...pose.target)).normalize()
 const right=new Vector3(0,1,0).cross(backward).normalize(),up=backward.clone().cross(right).normalize()
 let x=0,y=0
 for(const a of [view.bounds.min[0],view.bounds.max[0]])for(const b of [view.bounds.min[1],view.bounds.max[1]])for(const c of [view.bounds.min[2],view.bounds.max[2]]){
  const p=new Vector3(a,b,c).sub(new Vector3(...pose.target));x=Math.max(x,Math.abs(p.dot(right)));y=Math.max(y,Math.abs(p.dot(up)))
 }
 const base=Math.min(width/view.width,height/view.height)
 return Math.min(width/(2*x*view.padding),height/(2*y*view.padding))/base
}
export function finaleCameraPose(start:CameraPose,view:FinaleView,progress:number,width:number,height:number):CameraPose{
 if(progress<=0)return start
 const t=Math.max(0,Math.min(1,progress)),turn=smooth((t-.18)/.82)
 const target=new Vector3(...start.target).lerp(new Vector3(...view.pose.target),turn)
 const a=new Spherical().setFromVector3(new Vector3(...start.position).sub(new Vector3(...start.target)))
 const b=new Spherical().setFromVector3(new Vector3(...view.pose.position).sub(new Vector3(...view.pose.target)))
 const angle=Math.atan2(Math.sin(b.theta-a.theta),Math.cos(b.theta-a.theta))
 const position=new Vector3().setFromSpherical(new Spherical(a.radius+(b.radius-a.radius)*turn,a.phi+(b.phi-a.phi)*turn,a.theta+angle*turn)).add(target)
 const pose:CameraPose={position:position.toArray(),target:target.toArray(),zoom:start.zoom}
 const fitted=fitFinaleZoom(pose,view,width,height)
 // Первые 18% — отъезд; поворот начинается уже на безопасном общем масштабе.
 pose.zoom=t===0?start.zoom:start.zoom+(Math.min(fitted,start.zoom)-start.zoom)*smooth(t/.18)
 if(t>=.18)pose.zoom=fitted
 return pose
}
