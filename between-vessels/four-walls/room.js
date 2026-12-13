const scene=new THREE.Scene(),white=0xf6f3ed,black=0x171717
function box(x,y,z,w,h,d,color){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}))
 m.position.set(x,y,z)
 m.receiveShadow=true
 scene.add(m)
 return m
}
// Both halls share a 32 m roof and a 5 m wide opening.
const ceilingHeight = 32
const partitionX = 20.1
const eastCenter = 34.2
scene.background = new THREE.Color(0xe9e6e0)
const plaster = 0xf2efe9
const ambient = new THREE.HemisphereLight(0xfffaf5,0xd6cbc2,1.69)
scene.add(ambient)
const sun = new THREE.DirectionalLight(0xfff4e6,1.48)
sun.position.set(-6,22,8)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-18,right:18,top:16,bottom:-16,near:.1,far:52})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.00018
sun.shadow.normalBias=.018
scene.add(sun)

const ceiling = new THREE.Group()
scene.add(ceiling)
const cutaway=[]
function wall(x,z,w,d,y=16,h=32) {
 const panel=box(x,y,z,w,h,d,plaster)
 panel.castShadow=false
 return panel
}
wall(-20.1,0,.2,28)
wall(0,-14.1,40,.2)
wall(eastCenter,-14.1,28,.2)
cutaway.push(wall(0,14.1,40,.2),wall(eastCenter,14.1,28,.2),wall(48.3,0,.2,28))
cutaway.push(wall(partitionX,-7,.2,14),wall(partitionX,9.5,.2,9),wall(partitionX,2.5,.2,5,19.5,25))
for(const z of [0,5])box(partitionX,3.5,z,.56,7,.09,0x9a8979)
box(partitionX,7,2.5,.56,.09,5.1,0x9a8979)

box(14.1,-.091,0,68.2,.178,28,0xbab9b6)
const surface=document.createElement('canvas')
surface.width=surface.height=1024
const tile=surface.getContext('2d')
tile.fillStyle='#999996'
tile.fillRect(0,0,1024,1024)
for(let row=0;row<4;row++)for(let col=0;col<4;col++){
 const x=col*256,z=row*256
 const shade=218+((row*7+col*11)%9)
 tile.fillStyle='#fcfbf8'
 tile.fillRect(x+1,z+1,254,254)
 const glaze=tile.createLinearGradient(x,z,x+250,z+250)
 glaze.addColorStop(0,'rgb('+shade+','+shade+','+(shade-3)+')')
 glaze.addColorStop(.52,'rgb('+(shade+5)+','+(shade+5)+','+(shade+3)+')')
 glaze.addColorStop(1,'rgb('+(shade-2)+','+(shade-2)+','+(shade-5)+')')
 tile.fillStyle=glaze
 tile.fillRect(x+2,z+2,253,253)
 tile.fillStyle='#bcbcb8'
 tile.fillRect(x+254,z+2,1,253)
 tile.fillRect(x+2,z+254,253,1)
}
const ceramic=new THREE.CanvasTexture(surface)
ceramic.colorSpace=THREE.SRGBColorSpace
ceramic.wrapS=ceramic.wrapT=THREE.RepeatWrapping
ceramic.anisotropy=8
const ground=new THREE.PlaneGeometry(68.2,28)
const uv=ground.attributes.uv
for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*17.05,uv.getY(i)*7)
const floor=new THREE.Mesh(ground,new THREE.MeshStandardMaterial({map:ceramic,roughness:.24,metalness:.025}))
floor.rotation.x=-Math.PI/2
floor.position.x=14.1
floor.name='Glazed porcelain 1000 mm'
scene.add(floor)
function beam(x,y,z,w,h,d,tint,lit=false){
 const member=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:tint}))
 member.position.set(x,y,z)
 if(lit)member.material.emissive.setHex(0xfffcf6)
 ceiling.add(member)
}
beam(14.1,32.11,0,68.6,.22,28,plaster)
for(let x=-18;x<48;x+=4){
 beam(x,31.93,0,3.81,.055,27,plaster,true)
 beam(x-2,31.55,0,.22,1.01,28,0xd1c9bf)
 for(let z=-12;z<=12;z+=4)beam(x,31.86,z,3.8,.085,.075,0xbdbab0)
}
for(const z of [-12.75,12.75]){
 beam(14.1,30.5,z,68.2,.07,.07,0x655a50)
 for(let x=-19;x<48;x+=2){
  beam(x,30.35,z,.13,.24,.14,black)
  beam(x,30.23,z,.12,.015,.13,white,true)
 }
}
function gradientTexture(shadow){
 const c=document.createElement('canvas')
 c.width=c.height=256
 const brush=c.getContext('2d')
 const gradient=brush.createRadialGradient(128,128,0,128,128,128)
 gradient.addColorStop(0,shadow?'rgba(47,31,18,.68)':'rgba(252,8,22,.72)')
 gradient.addColorStop(.5,shadow?'rgba(47,31,18,.40)':'rgba(253,31,42,.32)')
 gradient.addColorStop(1,shadow?'rgba(47,31,18,0)':'rgba(249,47,59,0)')
 brush.fillStyle=gradient
 brush.fillRect(0,0,256,256)
 const map=new THREE.CanvasTexture(c)
 map.colorSpace=THREE.SRGBColorSpace
 return map
}
const shadowTexture=gradientTexture(true)
const pinkTexture=gradientTexture(false)
function wash(parent,x,y,z,w,h,rx,ry,map,opacity){
 const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity,side:THREE.DoubleSide})
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material)
 mesh.position.set(x,y,z)
 mesh.rotation.set(rx,ry,0)
 parent.add(mesh)
 return mesh
}
function contact(x,z,w,d,opacity=.6){
 return wash(scene,x,.004,z,w,d,-Math.PI/2,0,shadowTexture,opacity)
}
function lamp(x,radius,span) {
 const z=-1.6
 const y=25
 const housing=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.49,128),new THREE.MeshStandardMaterial({color:0xa70011,roughness:.36,metalness:.2}))
 housing.position.set(x,y,z)
 ceiling.add(housing)
 const face=new THREE.Mesh(new THREE.CircleGeometry(radius-.065,128),new THREE.MeshBasicMaterial({color:0xff0629,side:THREE.DoubleSide}))
 face.rotation.x=Math.PI/2
 face.position.set(x,y-.25,z)
 ceiling.add(face)
 const rim=new THREE.Mesh(new THREE.TorusGeometry(radius-.067,.057,8,128),new THREE.MeshBasicMaterial({color:0xdd0014}))
 rim.rotation.x=Math.PI/2
 rim.position.copy(face.position)
 ceiling.add(rim)
 for(let n=0;n<12;n++){
  const a=n*Math.PI/6
  beam(x+Math.cos(a)*radius*.91,(ceilingHeight+y)/2,z+Math.sin(a)*radius*.91,.027,ceilingHeight-y,.027,0x6d6359)
 }
 const tint=new THREE.PointLight(0xff1930,135,29,1.65)
 tint.position.set(x,y-.6,z)
 ceiling.add(tint)
 const fill=new THREE.PointLight(0xfffbf4,41,28,1.6)
 fill.position.set(x,7,5)
 scene.add(fill)
 wash(ceiling,x,25,-13.958,span,28,0,0,pinkTexture,.65)
 for(const side of [-1,1])wash(ceiling,x+side*(span/2-.035),24.5,0,27.97,31,0,Math.PI/2,pinkTexture,.75)
 wash(ceiling,x,.008,-1,span*.92,25,-Math.PI/2,0,pinkTexture,.125)
}
const roofParts=new Set(ceiling.children)
lamp(0,11.3,40)
lamp(eastCenter,10.2,28)
const board=document.createElement('canvas')
board.width=2048
board.height=1280
const pen=board.getContext('2d')
pen.textAlign='center'
pen.textBaseline='middle'
pen.fillStyle='#ffffff'
pen.font='900 1150px Arial, Helvetica, sans-serif'
pen.fillText('99+',1024,702,1980)
const counterTexture=new THREE.CanvasTexture(board)
counterTexture.colorSpace=THREE.SRGBColorSpace
const counter=new THREE.Mesh(new THREE.PlaneGeometry(14.95,9.33),new THREE.MeshBasicMaterial({map:counterTexture,transparent:true,depthWrite:false}))
counter.position.set(eastCenter,9.2,-13.97)
scene.add(counter)
counter.name='99+'
counter.renderOrder=2
counter.material.alphaTest=.1
for(const x of [-19.988,19.988,20.212,48.188]){
 for(const z of [-12,-8,-4,0,4,8,12]){
  if((x===19.988||x===20.212)&&z>=0&&z<5)continue
  box(x,16,z,.006,32,.012,0xd4cfc8)
 }
}

// The lid and its suspension disappear together when the overhead white lights come on.
const redFixtures=ceiling.children.filter(part=>!roofParts.has(part))
const roofPanels=[...roofParts].filter(part=>part.material.emissive.r>0)
const fills=scene.children.filter(item=>item.isPointLight)
const halo=redFixtures.filter(item=>item.material?.map===pinkTexture)
const redLights=redFixtures.filter(item=>item.isPointLight)
const daySky=new THREE.Color(0xfffaf5),dayGround=new THREE.Color(0xd6cbc2)
const nightSky=new THREE.Color(0xab0816),nightGround=new THREE.Color(0x510009)
const redSun=new THREE.Color(0xc20b1a),whiteSun=new THREE.Color(0xfff4e6)
const nightInk=new THREE.Color(0xffdac3),dayInk=new THREE.Color(0x161112)
function lighting(day){
 ambient.color.copy(nightSky).lerp(daySky,day)
 ambient.groundColor.copy(nightGround).lerp(dayGround,day)
 ambient.intensity=.62+1.53*day
 sun.color.copy(redSun).lerp(whiteSun,day)
 sun.intensity=.46+1.1*day
 for(const part of redFixtures)part.visible=day<.995
 for(const panel of roofPanels)panel.material.emissive.setRGB(.095+.9*day,.0008+.975*day,.002+.91*day)
 for(const lamp of fills)lamp.intensity=day*85
 for(const lamp of redLights){
  lamp.color.setHex(0xff0312)
  lamp.intensity=204*(1-day)
 }
 for(const plane of halo)plane.material.opacity=(1-day)*(plane.position.y<1?.21:.49)
 counter.material.color.copy(nightInk).lerp(dayInk,day)
}
lighting(0)
const beats=[[0,0],[.11,1],[.23,.04],[.34,.53],[.5,0],[1.08,0]]
function pulse(t){
 const phase=t%1.08
 const next=beats.findIndex(([time])=>time>phase)
 const [end,b]=beats[next], [start,a]=beats[next-1]
 const amplitude=THREE.MathUtils.lerp(a,b,THREE.MathUtils.smoothstep(phase,start,end))
 counter.position.y=9.2+.36*amplitude
 counter.scale.setScalar(1+.095*amplitude)
}

function addFurnishing(parent,key,x,y,z,width,height,depth,yaw=0){
 const source=furnishingModels[key]
 if(!source.geometry){
  const unpack=str=>new Uint16Array(Uint8Array.from(atob(str),char=>char.charCodeAt(0)).buffer)
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(unpack(source.p),(value,i)=>value/65535-(i%3===1?0:.5)),3))
  geometry.setAttribute('uv',new THREE.BufferAttribute(unpack(source.t),2,true))
  geometry.setIndex(new THREE.BufferAttribute(unpack(source.i),1))
  geometry.computeVertexNormals()
  const map=new THREE.Texture()
  map.flipY=false
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  source.geometry=geometry
  source.material=new THREE.MeshStandardMaterial({map,roughness:.85,side:THREE.DoubleSide})
 }
 const mesh=new THREE.Mesh(source.geometry,source.material)
 mesh.position.set(x,y,z)
 mesh.scale.set(width,height,depth)
 mesh.rotation.y=yaw
 mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
 return mesh
}

const ballSource=addFurnishing(new THREE.Group(),'dot',0,0,0,1,1,1)
const nearGeo=ballSource.geometry
const farGeo=addFurnishing(new THREE.Group(),'small',0,0,0,1,1,1).geometry
for(const geo of [nearGeo,farGeo]){
 geo.translate(0,-.5,0)
 geo.scale(2,2,2)
 const normals=geo.attributes.normal
 for(let i=0;i<normals.count;i++){
  const normal=new THREE.Vector3().fromBufferAttribute(geo.attributes.position,i).normalize()
  normals.setXYZ(i,normal.x,normal.y,normal.z)
 }
}
const redSilk=new THREE.MeshStandardMaterial({color:0xff0a23,emissive:0x730009,roughness:.77})
const suspension=new THREE.MeshStandardMaterial({color:0xd5a19b,transparent:true,opacity:.24})
const points=[]
let seed=457
function sample(){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return seed/4294967296
}
function place(x,y,z,r){
 if(points.some(p=>(x-p.x)**2+(y-p.y)**2+(z-p.z)**2<(r+p.r+.065)**2))return false
 points.push({x,y,z,r})
 return true
}
for(const coords of [[-5.7,4.1,7.2,.77],[6.4,5.85,6.1,1.02],[-5.9,9.7,6.3,.77],[-4.9,7.6,2,.67],[8.8,12.7,1.7,.59],[6.3,3.4,3.1,.65],[-7.2,6.15,2.35,.51]])place(...coords)
for(let i=0;i<2100;i++){
 const z=sample()*24-13
 const radius=.055+sample()**3*.23
 const y=1.05+sample()**1.4*20.8
 const side=sample()<.5?-1:1
 const min=y>12.3?2.65:Math.max(3.35,7.7*(13.55-z)/27.5+.45)
 const x=side*(min+(13.55-min)*sample()**.75)
 if(x<0&&z>-.5&&z<5.6&&y<3.25&&x<-9)continue
 place(x,y,z,radius)
}
for(let i=0;i<115;i++){
 const z=sample()*12-12
 const y=12.6+sample()*6.8
 place((sample()-.5)*16,y,z,.072+sample()**2*.21)
}
function batch(name,geo,material,list,isWire=false){
 const m=new THREE.InstancedMesh(geo,material,list.length)
 m.name=name
 const transform=new THREE.Object3D()
 list.forEach(({x,y,z,r},i)=>{
  const top=x*x+(z+1.6)**2<10.2**2?24.74:31.78
  if(isWire){
   transform.position.set(eastCenter+x,(y+top)/2,z)
   transform.scale.set(.009,top-y,.009)
  }else{
   transform.position.set(eastCenter+x,y,z)
   transform.rotation.y=i*.6
   transform.scale.setScalar(r)
  }
  transform.updateMatrix()
  m.setMatrixAt(i,transform.matrix)
 })
 scene.add(m)
}
// Reserve the scanned mesh for the large pendants. Most dots cover only a few pixels.
batch('V2Fun sphere',nearGeo,redSilk,points.filter(p=>p.r>.5))
batch('V2Fun sphere LOD',farGeo,redSilk,points.filter(p=>p.r>.255 && p.r<=.5))
batch('Small dots',new THREE.SphereGeometry(1,10,7),redSilk,points.filter(p=>p.r<=.255))
batch('Filament',new THREE.BoxGeometry(1,1,1),suspension,points,true)
const lightButton=document.querySelector('#switch')
function setRoomLight(state){
 lighting(state===2?1:0)
 if(state===0){
  ambient.color.setHex(0xffe4df)
  ambient.groundColor.setHex(0xffc1b6)
  ambient.intensity=1.79
  sun.color.setHex(0xfff0e9)
  sun.intensity=1.45
  for(const fill of fills)fill.intensity=115
  for(const lamp of redLights)lamp.intensity=245
  for(const panel of roofPanels)panel.material.emissive.setRGB(.48,.33,.29)
  counter.material.color.copy(dayInk)
  for(const plane of halo)plane.material.opacity=plane.position.y<1?.18:.37
 }
 redSilk.emissive.setHex(state===1?0x89000a:0x530006)
 if(lightButton)lightButton.textContent=['切换暗红','关闭红灯','打开红灯'][state]
}
setRoomLight(0)

function assetGeometry(source){
 if(!source.geometry){
  const unpack=str=>new Uint16Array(Uint8Array.from(atob(str),char=>char.charCodeAt(0)).buffer)
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(unpack(source.p),(value,i)=>value/65535-(i%3===1?0:.5)),3))
  geometry.setAttribute('uv',new THREE.BufferAttribute(unpack(source.t),2,true))
  geometry.setIndex(new THREE.BufferAttribute(unpack(source.i),1))
  geometry.computeVertexNormals()
  source.geometry=geometry
 }
 return source.geometry
}
function placeAsset(parent,key,x,y,z,width,height,depth,yaw=0){
 const source=objectAssets[key]
 if(!source.material){
  const map=new THREE.TextureLoader().load('data:image/jpeg;base64,'+source.tex)
  map.flipY=false
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  source.material=new THREE.MeshStandardMaterial({map,roughness:.85,side:THREE.DoubleSide})
 }
 const mesh=new THREE.Mesh(assetGeometry(source),source.material)
 mesh.position.set(x,y,z)
 mesh.scale.set(width,height,depth)
 mesh.rotation.y=yaw
 mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
 return mesh
}

const frame=new THREE.Group()
frame.name='Glass pavilion'
scene.add(frame)
function girder(x,y,z,w,h,d,color,alpha=1){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.24,metalness:alpha===1?.35:.02,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1}))
 mesh.position.set(x,y,z)
 frame.add(mesh)
 return mesh
}
const steel=0x323537
for(const x of [-3.43,3.43])for(const z of [-3.43,3.43]){
 girder(x,2.04,z,.25,4.08,.25,0x9fc4c3,.29)
 for(const side of [-1,1])girder(x+side*.114,2.04,z,.015,4.08,.21,0x537379,.6)
 for(const y of [.07,3.13,3.58,4.03])girder(x,y,z,.31,.115,.31,steel)
 contact(x,z,1.35,1.35)
}
contact(0,0,10.2,10.2,.32)
for(const y of [3.2,3.65,4.1]){
 girder(0,y,0,7.4,.056,7.4,0xb1dfde,.025)
 for(const s of [-1,1]){
  girder(0,y,3.7*s,7.4,.064,.028,0x437776,.85)
  girder(3.7*s,y,0,.028,.064,7.4,0x437776,.85)
  girder(0,y-.083,s*3.43,6.8,.08,.085,steel)
  girder(s*3.43,y-.083,0,.085,.08,6.8,steel)
 }
}
const eyeHeight=1.68
const marker=new THREE.Mesh(new THREE.RingGeometry(.38,.405,96),new THREE.MeshBasicMaterial({color:0x976c3e}))
marker.rotation.x=-Math.PI/2
marker.position.y=.012
scene.add(marker)
const pieces=[]
const artMap=new THREE.TextureLoader().load(artSource)
artMap.colorSpace=THREE.SRGBColorSpace
artMap.anisotropy=8
const artwork=new THREE.MeshBasicMaterial({map:artMap,side:THREE.DoubleSide})
const pixelSlope=2.44/1027
const viewRay=([x,y])=>new THREE.Vector3((x-619)*pixelSlope,1,(605.5-y)*pixelSlope)
const surfaces=[]
// Each point on a panel lies on n · (P - eye) = 1.
for(const [side,x,z] of [['West',-1/19.84,0],['East',1/19.84,0],['North',0,1/13.84],['South',0,-1/13.84]]){
 const edge=new THREE.Vector3(x,0,z)
 surfaces.push({name:side+' wall',n:edge})
 const fold=new THREE.Vector3(x*2.7,1,z*2.7).divideScalar(23.6-eyeHeight)
 surfaces.push({name:side+' fold',n:fold})
}
function clip(poly,delta){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length]
  const va=delta.dot(viewRay(a)),vb=delta.dot(viewRay(b))
  if(va>=0)out.push(a)
  if((va<0)!==(vb<0)){
   const t=va/(va-vb)
   out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
  }
 }
 return out
}
function buildFace(name,stage,rect,surface,limits,uvBox=rect){
 const [l,t,r,b]=rect
 const positions=[],uv=[]
 const hit=xy=>{
  const v=viewRay(xy)
  return v.multiplyScalar(1/surface.n.dot(v)).add(new THREE.Vector3(0,eyeHeight,0))
 }
 function vertex(xy){
  const point=hit(xy)
  positions.push(point.x,point.y,point.z)
  const u=THREE.MathUtils.lerp(uvBox[0],uvBox[2],(xy[0]-l)/(r-l))
  const v=THREE.MathUtils.lerp(uvBox[1],uvBox[3],(xy[1]-t)/(b-t))
  uv.push(u/1250,1-v/1220)
 }
 const step=limits.length?20:2000
 for(let x=l;x<r;x+=step)for(let y=t;y<b;y+=step){
  const right=Math.min(x+step,r),bottom=Math.min(y+step,b)
  let poly=[[x,y],[right,y],[right,bottom],[x,bottom]]
  for(const bound of limits){
   if(bound===surface)continue
   poly=clip(poly,surface.n.clone().sub(bound.n))
   if(poly.length<3)break
  }
  for(let i=1;i+1<poly.length;i++){
   vertex(poly[0]);vertex(poly[i]);vertex(poly[i+1])
  }
 }
 if(!positions.length)return
 const geo=new THREE.BufferGeometry()
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
 geo.computeBoundingBox()
 const center=geo.boundingBox.getCenter(new THREE.Vector3())
 geo.translate(-center.x,-center.y,-center.z)
 geo.computeVertexNormals()
 const part=new THREE.Mesh(geo,artwork)
 part.name='Projection / '+surface.name+' / '+name
 part.position.copy(center)
 scene.add(part)
 pieces.push({part,stage})
}
// Boundaries lie inside the overlaid steel profiles; edge samples avoid painted outlines.
const panels=[
 ['Red upper',0,[357,92,1138,343],[371,96,1134,343]],
 ['Red middle',3,[357,343,1138,596],[371,343,1134,596]],
 ['Red lower',5,[357,596,1138,842],[371,596,1134,827]],
 ['Blue',1,[100,842,357,1119],[102,857,343,1116]],
 ['Yellow',2,[1060,987,1138,1119],[1073,1004,1133,1116]],
 ['White A',4,[100,92,357,420],[105,96,343,396]],
 ['White B',4,[100,420,357,842],[104,445,343,826]],
 ['White C',4,[357,842,1060,1119],[373,858,1046,1116]],
 ['White D',4,[1060,842,1138,987],[1074,858,1133,969]]
]
for(const [label,stage,rect,sample] of panels){
 for(const face of surfaces)buildFace(label,stage,rect,face,surfaces,sample)
}
// Standalone slats at three depths under the lowest glass layer.
function rail(label,rect,y,stage){
 const [l,t,r,b]=rect
 const plane={name:'Rack',n:new THREE.Vector3(0,1/(y-eyeHeight),0)}
 buildFace(label,stage,rect,plane,[])
 const k=(y-eyeHeight)*pixelSlope
 const bar=new THREE.Mesh(new THREE.BoxGeometry((r-l)*k,.045,(b-t)*k),new THREE.MeshStandardMaterial({color:label==='Frame'?0xdcd5c8:0x100e0e}))
 bar.position.set(((l+r)/2-619)*k,y+.023,(605.5-(t+b)/2)*k)
 // Bevel the supports along the sight rays so the back edge cannot eclipse the artwork.
 const p=bar.geometry.attributes.position
 for(let i=0;i<p.count;i++){
  const factor=(bar.position.y+p.getY(i)-eyeHeight)/(y-eyeHeight)
  p.setX(i,(bar.position.x+p.getX(i))*factor-bar.position.x)
  p.setZ(i,(bar.position.z+p.getZ(i))*factor-bar.position.z)
 }
 bar.geometry.computeVertexNormals()
 bar.name='Projection / solid '+label
 scene.add(bar)
 pieces.push({part:bar,stage})
}
rail('Spine',[345,92,370,1119],3.05,4)
rail('Crossbar',[100,829,1138,855],3.103,4)
rail('Left rail',[100,398,357,443],3.103,4)
rail('Right rail',[1048,855,1072,1119],3.05,4)
rail('Divider',[1060,971,1138,1003],3.103,4)
for(const rect of [[0,0,1250,92],[0,1119,1250,1220],[0,92,100,1119],[1138,92,1250,1119]])rail('Frame',rect,2.99,5)
const ledges=[]
const loads=[]
const manifest=[
 ['radio','收音机',-2,1.4,1.65,1.38,.73,0,-1,-5,0xd5281b],
 ['book','蓝色书',1.8,1.8,.85,1.37,.36,-1,0,0,0x134785],
 ['shelf','书架',2.1,-1.68,1.46,1.52,.8,0,1,-5,0xf5c71b],
 ['speaker','音箱',-2.2,-1.7,1.01,1.5,.93,1,0,-6,0xcf251b],
 ['cabinet','边柜',0,-.65,2.57,1.24,.86,0,1,5,0x292825],
 ['sofa','沙发',0,2.53,3.15,1.14,1.34,0,-1,5,0xd5281b]
]
for(const [key,label,x,z,w,h,d,dx,dz,offset,color] of manifest){
 const normal=new THREE.Vector3(dx,0,dz)
 const anchor=new THREE.Vector3(dx?dx*20:offset,4.8,dz?dz*14:offset)
 const shelf=box(0,0,0,dx?1:5.4,.42,dz?1:5.4,color)
 const slab=box(0,0,0,dx?1:5.4,4.2,dz?1:5.4,color)
 shelf.name=key+' ledge'
 slab.name=key+' wall'
 ledges.push({anchor,normal,shelf,slab})
 const item=placeAsset(scene,key,x,4.13,z,w,h,d)
 item.name=key
 const end=anchor.clone().addScaledVector(normal,-2.12)
 end.y+=.21
 loads.push({item,origin:item.position.clone(),end,angle:Math.atan2(-dx,-dz),label})
}
const duration=18
function setAssembly(seconds){
 for(let i=0;i<loads.length;i++){
  const t=seconds-3*i
  const {anchor,normal,shelf,slab}=ledges[i]
  const extend=THREE.MathUtils.smoothstep(t,0,1.5)
  for(const [part,depth] of [[shelf,.045+3.2*extend],[slab,.025+1.04*extend]]){
   part.position.copy(anchor).addScaledVector(normal,-depth/2)
   if(part===slab)part.position.y+=2.31
   part.scale[normal.x?'x':'z']=depth
  }
  const {item,origin,end,angle}=loads[i]
  const v=THREE.MathUtils.smoothstep(t,.35,2.55)
  item.position.lerpVectors(origin,end,v)
  item.position.y+=5.3*4*v*(1-v)
  item.rotation.set(Math.sin(v*Math.PI)*.28,angle*v,0)
 }
 for(const {part,stage} of pieces){
  const growth=THREE.MathUtils.smoothstep(seconds-stage*3,2.45,3)
  part.scale.setScalar(Math.max(.0001,growth))
  part.visible=growth>0
 }
}
setAssembly(0)
