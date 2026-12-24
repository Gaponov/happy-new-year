import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3 } from 'three'
import { finaleCameraPose } from './camera.ts'
import type { FinaleView } from '../../../shared/lib/scene-camera/index.ts'
const view:FinaleView={width:19.4,height:16,padding:1.13,bounds:{min:[-9.15,-1.9,-9.6],max:[9.2,5.2,7.5]},pose:{position:[13,12,17],target:[0,1.3,-.6]}}
test('кадрирование художественных габаритов: обратный/близкий старт, узкий/широкий viewport и resize',()=>{
 for(const [w,h] of [[1280,850],[650,900],[1800,650]])for(const position of [[-12,7,-9],[9,8,12],[0,6,-14]] as [number,number,number][]){
  const start={position,target:[0,.7,0] as [number,number,number],zoom:1.55}
  assert.deepEqual(finaleCameraPose(start,view,0,w,h),start)
  for(const t of [.18,.3,.5,.75,1]){
   const pose=finaleCameraPose(start,view,t,w,h),camera=new OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,100)
   camera.position.set(...pose.position);camera.lookAt(new Vector3(...pose.target));camera.zoom=pose.zoom*Math.min(w/view.width,h/view.height);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
   for(const x of [view.bounds.min[0],view.bounds.max[0]])for(const y of [view.bounds.min[1],view.bounds.max[1]])for(const z of [view.bounds.min[2],view.bounds.max[2]]){const p=new Vector3(x,y,z).project(camera);assert.ok(Math.abs(p.x)<.89&&Math.abs(p.y)<.89);assert.ok(p.z>-1&&p.z<1)}
  }
 }
})
