import { WebGLRenderer, Scene, OrthographicCamera, Mesh, BoxGeometry, MeshBasicMaterial, Color } from 'three'
import './download-report'
const out=document.querySelector('#results')!,gallery=document.querySelector('#gallery')!
const log:unknown[]=[],wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))
const show=()=>out.replaceChildren(...log.map(v=>{const el=document.createElement('p');el.textContent=JSON.stringify(v);return el}))
const push=(v:unknown)=>{log.push(JSON.parse(JSON.stringify(v)));show()}
function display(label:string,canvas:HTMLCanvasElement){
 const figure=document.createElement('figure'),caption=document.createElement('figcaption'),img=document.createElement('img')
 caption.textContent=label;img.src=canvas.toDataURL();figure.append(img,caption);gallery.append(figure)
}
function pixels(gl:WebGLRenderingContext | WebGL2RenderingContext){
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,buf=new Uint8Array(w*h*4)
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
 let opaque=0,colored=0,alpha=0
 for(let i=0;i<buf.length;i+=4){if(buf[i+3])opaque++;if(buf[i]||buf[i+1]||buf[i+2])colored++;alpha+=buf[i+3]}
 return {w,h,opaque,colored,alpha,error:gl.getError(),center:[...buf.slice((Math.floor(h/2)*w+Math.floor(w/2))*4,(Math.floor(h/2)*w+Math.floor(w/2))*4+4)]}
}
function raw(){
 const canvas=document.createElement('canvas');canvas.width=160;canvas.height=120
 const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!ctx){push({raw:'no context'});return}
 ctx.clearColor(.8,.3,.2,1);ctx.clear(ctx.COLOR_BUFFER_BIT)
 push({raw:'clear',attributes:ctx.getContextAttributes(),pixels:pixels(ctx),renderer:ctx.getParameter(ctx.RENDERER)})
 display('WebGL2 clear',canvas)
 ctx.getExtension('WEBGL_lose_context')?.loseContext()
}
function three(){
 const r=new WebGLRenderer({alpha:true,antialias:true});r.setSize(180,140);r.setPixelRatio(2)
 const scene=new Scene(),camera=new OrthographicCamera(-2,2,2,-2,.1,10)
 camera.position.set(0,0,4)
 const box=new Mesh(new BoxGeometry(2,2,2),new MeshBasicMaterial({color:new Color('#ffc280')}));scene.add(box)
 r.render(scene,camera);push({three:'cube',info:r.info.render,pixels:pixels(r.getContext())})
 display('Three.js cube',r.domElement)
 box.geometry.dispose();box.material.dispose();r.dispose();r.forceContextLoss()
}
document.querySelector<HTMLButtonElement>('#run')!.onclick=async()=>{
 document.querySelector('iframe')?.remove();log.length=0;gallery.replaceChildren();push({browser:navigator.userAgent,dpr:devicePixelRatio,hidden:document.hidden,visibility:document.visibilityState,focus:document.hasFocus()});requestAnimationFrame(()=>push({parentRaf:true,hidden:document.hidden}));document.addEventListener('visibilitychange',()=>push({parentVisibility:document.visibilityState}))
 try{raw();three()}catch(e){push({minimalError:String(e)})}
 const frame=document.createElement('iframe');
 await new Promise<void>(r=>{frame.onload=()=>r();frame.src='./art-live.html?release-test&silent&reduced';document.body.insertBefore(frame,out)});await wait(1800)
 const child=frame.contentWindow as any
 try{
  const f=child.artFixture,s=f.state(),r=s.gl as WebGLRenderer,ctx=r.getContext()
  const loop=()=>({status:child.document.querySelector('.island-exploration')?.dataset.sceneStatus,frame:r.info.render.frame,frames:s.internal.frames,active:s.internal.active,priority:s.internal.priority,hidden:child.document.hidden,frameloop:s.frameloop,subscribers:s.internal.subscribers.length})
  let raf=0;child.requestAnimationFrame(()=>raf++);push({before:loop()});s.invalidate();await wait(700);push({afterInvalidate:loop(),raf});try{s.advance(performance.now());await wait(250);push({afterAdvance:loop()})}catch(e){push({advanceError:String(e),stack:(e as Error).stack?.slice(0,320)})}
  push({game:{status:child.document.querySelector('.island-exploration')?.dataset.sceneStatus,frame:r.info.render.frame,render:r.info.render,canvas:[r.domElement.width,r.domElement.height],size:s.size,dpr:s.viewport.dpr,sceneChildren:s.scene.children.length,camera:s.camera.position.toArray(),quaternion:s.camera.quaternion.toArray(),zoom:s.camera.zoom,frustum:[s.camera.left,s.camera.right,s.camera.top,s.camera.bottom],attributes:ctx.getContextAttributes(),lost:ctx.isContextLost(),error:ctx.getError()}})
  const sample=(label:string)=>{r.render(s.scene,s.camera);push({label,info:{...r.info.render},pixels:pixels(ctx)});display(label,r.domElement)}
  sample('game manual default');r.shadowMap.enabled=false;sample('game no shadows');s.setDpr(1);await wait(100);sample('game DPR1 no shadows')

 }catch(e){push({gameError:String(e),status:child.document.querySelector('.island-exploration')?.dataset.sceneStatus,canvas:!!child.document.querySelector('canvas')})}
 push({done:true})
}
