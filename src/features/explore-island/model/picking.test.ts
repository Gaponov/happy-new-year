import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, OrthographicCamera, Raycaster, Scene, Vector2 } from 'three'
import { pickDetail } from './picking.ts'

test('raycast учитывает реальные перекрытия и родительский идентификатор', () => {
  const scene = new Scene()
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 100)
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0)
  const detail = new Group(); detail.userData.secretId = 'test-secret'
  const geometry = new BoxGeometry(1, 1, 1)
  const material = new MeshBasicMaterial()
  detail.add(new Mesh(geometry, material)); scene.add(detail)
  const blocker = new Mesh(geometry, material); blocker.position.z = 2; scene.add(blocker)
  const cast = () => pickDetail(new Raycaster(), new Vector2(0, 0), camera, scene)
  assert.equal(cast(), null, 'стена перед деталью блокирует выбор')
  blocker.position.z = -2
  assert.equal(cast(), 'test-secret', 'стена позади не блокирует')
  blocker.position.z = 2; blocker.visible = false
  assert.equal(cast(), 'test-secret', 'скрытая геометрия не перекрывает')
  blocker.visible = true; blocker.position.x = 2
  assert.equal(cast(), 'test-secret', 'поворот/освобождение луча открывает деталь')
  detail.visible = false
  assert.equal(cast(), null, 'невидимую группу нельзя выбрать')
  geometry.dispose(); material.dispose()
})

test('атмосфера пропускает луч, прозрачные игровые препятствия сохраняют перекрытие',()=>{
  const scene=new Scene(),camera=new OrthographicCamera(-2,2,2,-2,.1,100)
  camera.position.set(0,0,10);camera.lookAt(0,0,0)
  const geometry=new BoxGeometry(1,1,1),material=new MeshBasicMaterial({transparent:true,opacity:.2})
  const detail=new Group();detail.userData.secretId='frozen-bell';detail.add(new Mesh(geometry,material));scene.add(detail)
  const fog=new Group();fog.userData.pickThrough=true;const mesh=new Mesh(geometry,material);mesh.position.z=2;fog.add(mesh);scene.add(fog)
  const cast=()=>pickDetail(new Raycaster(),new Vector2(0,0),camera,scene)
  assert.equal(cast(),'frozen-bell')
  fog.userData.pickThrough=false;assert.equal(cast(),null,'прозрачность сама по себе не отменяет препятствие')
  fog.visible=false;assert.equal(cast(),'frozen-bell')
  geometry.dispose();material.dispose()
})
