import { useRef, type PropsWithChildren, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group } from 'three'
import { artAnchors, artIslandRadius, artIslandPositions, artLayout, type ArtObjectId, type ArtLayout } from '../../model/art-layout'
import type { ArtLighting, LightLevel } from '../../model/art-runtime'
import type { Point, SecretId } from '../../model/layout'
import { KeeperHouse, KeeperLantern } from './KeeperHouse'
import { ArtFir } from './ArtFir'
import { TownLandscape, ArtBridge, StreamGlints } from './TownLandscape'
import { ArtResources, SoftBox } from './ArtParts'
import { BakeryBell, ChimneySmoke, FrozenBell, Mitten, ShedSnow, Snowman, Stove, TreePlug, Weathercock, Woodpile } from './TownSecrets'

export type ArtTownProps = { activeSecret?: SecretId | 'all' | null; festive?: boolean; islands?: boolean; layout?: ArtLayout; lighting?:ArtLighting;foundSecrets?:readonly SecretId[];previewAll?:boolean }
function Placed({id,layout,children}:PropsWithChildren<{id:ArtObjectId;layout:ArtLayout}>){
    const p=layout[id]
    return <group name={`art-object-${id}`} position={p.position} rotation={[0,p.rotation,0]} scale={p.scale}>{children}</group>
  }

export function ArtTown({activeSecret=null,festive=false,islands=false,layout=artLayout,lighting,foundSecrets,previewAll=false}:ArtTownProps){
  const level=(id:SecretId)=>lighting?.reactions[id]
  const echo=(id:SecretId)=>lighting?.echoes[id]
  const active=(id:SecretId)=>foundSecrets ? foundSecrets.includes(id)||(previewAll&&festive) : festive||activeSecret==='all'||activeSecret===id
  return <ArtResources><group name="art-town" userData={{activeSecret,festive}}>
    <TownLandscape layout={layout} archLevel={lighting?.arch} archLit={active('lamp-switch')}/>
    <Placed layout={layout} id="keeper">
      <KeeperHouse ground={false} lantern={false} festive={lighting?festive:active('weathercock')} signFestive={active('weathercock')} signLevel={lighting?.keeperSign} windowLevel={lighting?.keeperWindows} festiveLevel={lighting?.keeperDecorations}/>
      <group position={artAnchors.keeper.weathercock}><Weathercock active={active('weathercock')} level={level('weathercock')} echo={echo('weathercock')}/></group>
      <group position={artAnchors.keeper.roofSnow}><ShedSnow active={active('weathercock')} level={level('weathercock')}/></group>
    </Placed>
    <Placed layout={layout} id="first-house">
      <KeeperHouse variant="first-house" ground={false} lantern={false} fireLevel={level('woodpile')} festive={lighting?festive:active('woodpile')} windowLevel={lighting?.firstHouseWindows} festiveLevel={lighting?.firstHouseDecorations}/>
      <group position={artAnchors['first-house'].woodpile}><Woodpile/></group>
      <group position={artAnchors['first-house'].chimney}><ChimneySmoke active={active('woodpile')} level={level('woodpile')} echo={echo('woodpile')}/></group>
      <group position={[-.72,.5,.75]}><Stove active={active('woodpile')} level={level('woodpile')} echo={echo('woodpile')}/></group>
    </Placed>
    <Placed layout={layout} id="bakery">
      <KeeperHouse variant="bakery" ground={false} lantern={false} festive={lighting?festive:active('bakery-bell')} shuttersOpen={active('bakery-bell')} shuttersLevel={level('bakery-bell')} windowLevel={lighting?.bakeryWindows} festiveLevel={lighting?.bakeryDecorations}/>
      <group position={artAnchors.bakery.bell}><BakeryBell echo={echo('bakery-bell')}/></group>
    </Placed>
    <Placed layout={layout} id="tree"><ArtFir open={lighting?false:festive} lit={active('tree-plug')} litProgress={level('tree-plug')} echo={echo('tree-plug')} star={festive} growth={lighting?.tree} starLevel={lighting?.star}/><group position={artAnchors.tree.plug}><TreePlug/></group></Placed>
    <Placed layout={layout} id="bridge"><ArtBridge active={active('frozen-bell')} level={level('frozen-bell')}/><group position={artAnchors.bridge.bell}><FrozenBell active={active('frozen-bell')} level={level('frozen-bell')} echo={echo('frozen-bell')}/></group></Placed>
    <StreamGlints active={active('frozen-bell')} level={level('frozen-bell')} echo={echo('frozen-bell')}/>
    <Placed layout={layout} id="snowman"><Snowman active={active('mitten')} level={level('mitten')} echo={echo('mitten')}/><group position={artAnchors.snowman.mitten}><Mitten/></group></Placed>
    {(['lamp-0','lamp-1','lamp-2','lamp-3'] as const).map((id,i)=><Placed layout={layout} id={id} key={id}><KeeperLantern position={[0,0,0]} festive={active('lamp-switch')} glowing={active('lamp-switch')} showSwitch={i===0} level={lighting?.lamps[i]} echo={i===0?echo('lamp-switch'):undefined}/></Placed>)}
    {(islands||lighting)&&artIslandPositions.map((p,i)=><FloatingArtIsland key={i} position={p} index={i} level={lighting?.islands}/>)}
  </group></ArtResources>
}

function FloatingArtIsland({position,index,level}:{position:Point;index:number;level?:LightLevel}){
  const ref=useRef<Group>(null)
  useFrame(()=>{if(!ref.current||!level)return;const t=level.current,r=Math.hypot(position[0],position[2]),edge=(artIslandRadius-.2)/r
    ref.current.visible=t>0;ref.current.position.set(position[0]*(edge+(1-edge)*t),-.35+(position[1]+.35)*t,position[2]*(edge+(1-edge)*t));ref.current.scale.setScalar(.52+.48*t)
  })
  return <group ref={ref} position={position} visible={!level} name={`art-floating-island-${index}`}>
    <mesh position={[0,-.4,0]} scale={[1.1,.55,.95]} castShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#63738a" roughness={1}/></mesh>
    <mesh scale={[1.12,.16,.99]} receiveShadow><sphereGeometry args={[1,24,12]}/><meshStandardMaterial color="#d7e3ed" roughness={1}/></mesh>
    <group scale={[.43,.43,.43]} position={[0,.05,0]}><ArtFir open lit star/></group>
  </group>
}

// Изолированные конечные состояния для проверки до подключения игровых сценариев 06.
export function SecretParts({id,active=false}:{id:SecretId;active?:boolean}){
  const at=(p:Point,children:ReactNode)=><group position={p}>{children}</group>
  return <group name="secret-parts-study">
    {id==='lamp-switch'&&<KeeperLantern position={[0,0,0]} festive={active}/>}
    {id==='woodpile'&&<>{at([-.5,0,0],<Woodpile/>)}{at([.5,0,0],<Stove active={active}/>)}{at([.6,1.3,0],<ChimneySmoke active={active}/>)}</>}
    {id==='bakery-bell'&&<>{at([0,1.2,0],<BakeryBell/>)}{at([0,.6,-.3],<KeeperHouse variant="bakery" ground={false} lantern={false} shuttersOpen={active} festive={active}/>)}</>}
    {id==='weathercock'&&<><SoftBox at={[0,2.35,0]} size={[1.3,.12,.8]} color="#745764"/>{at([0,2.72,0],<Weathercock active={active}/>)}{at([0,2.4,0],<ShedSnow active={active}/>)}<SoftBox at={[0,.02,.4]} size={[1.6,.1,1.3]} color="#d7e3ed"/></>}
    {id==='tree-plug'&&<><ArtFir open={active} lit={active} star={active}/>{at(artAnchors.tree.plug,<TreePlug/>)}</>}
    {id==='mitten'&&<><Snowman active={active}/>{at(artAnchors.snowman.mitten,<Mitten/>)}</>}
    {id==='frozen-bell'&&<><ArtBridge active={active}/>{at(artAnchors.bridge.bell,<FrozenBell active={active}/>)}</>}
  </group>
}
