import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const root=document.getElementById('world');
const initialPlace = new URLSearchParams(window.location.search).get('place') === 'city' ? 'city' : 'loft';

// API origin is configurable so the public world can reach the phone-hosted
// P John brain through its secure public relay. Leave unset for same-origin APIs.
const configuredApiBase = String(window.P_JOHN_API_BASE || 'https://tailscale-termux.tailb68eff.ts.net').trim().replace(/\/+$/, '');
function apiUrl(path) {
  const suffix = path.startsWith('/') ? path : '/' + path;
  return configuredApiBase ? configuredApiBase + suffix : suffix;
}

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bc4d7);
scene.fog=new THREE.Fog(0x9bc4d7,18,65);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,150);
camera.position.set(7,5,10);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
root.appendChild(renderer.domElement);

const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;
controls.target.set(0,1.5,0);
controls.maxPolarAngle=Math.PI*.49;
controls.minDistance=4;
controls.maxDistance=36;

scene.add(new THREE.HemisphereLight(0xe5f4ff,0x59604b,2));
const sun=new THREE.DirectionalLight(0xffe3b3,3);
sun.position.set(-5,10,7);
sun.castShadow=true;
scene.add(sun);

const mat=(colour,roughness=.8)=>new THREE.MeshStandardMaterial({color:colour,roughness});
function box(parent,x,y,z,sx,sy,sz,material){
 const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);
 m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function sphere(parent,x,y,z,sx,sy,sz,material){
 const m=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),material);
 m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;
}

const ground=mat(0x63805a);
const stone=mat(0x777b7a);
const wood=mat(0x805637);
const roof=mat(0x45515c);
const feather=mat(0x626e79);
const darkFeather=mat(0x394854);
const neckMat=mat(0x536b82);
const beakMat=mat(0xe2a14e);
const footMat=mat(0xc77d69);
const white=mat(0xf7f3e9);
const black=mat(0x111923,.3);
const green=mat(0x39724b);

const loft=new THREE.Group();scene.add(loft);
const city=new THREE.Group();scene.add(city);

function buildLoft(){
 box(loft,0,-.25,0,30,.5,30,ground);
 // garden
 box(loft,0,.05,0,9,.12,8,mat(0x8b9a6b));
 box(loft,-4,.25,-2,2,.35,1,wood);
 // loft building
 box(loft,0,1.3,-4,5,2.6,2.2,wood);
 const roofMesh=new THREE.Mesh(new THREE.ConeGeometry(3.7,1.8,4),roof);
 roofMesh.position.set(0,3.5,-4);roofMesh.rotation.y=Math.PI/4;loft.add(roofMesh);
 box(loft,0,1.5,-2.85,1.2,1.6,.12,mat(0x273744));
 // perch
 box(loft,0,.8,0,4,.16,.2,wood);
 // fence
 for(let i=-5;i<=5;i++)box(loft,i,.45,3, .09,.9,.09,wood);
 box(loft,0,.9,3,11,.12,.12,wood);
 // plants
 for(let i=0;i<14;i++){
  const x=-5+Math.random()*10,z=-3+Math.random()*6;
  if(Math.abs(x)<1&&z<0)continue;
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.65,6),green);
  stem.position.set(x,.3,z);loft.add(stem);
  sphere(loft,x,.75,z,.24,.12,.24,mat(0x4f9654));
 }
}
function buildCity(){
 // Glasgow is laid out as a walkable collection of recognisable districts.
 const paving=mat(0x96958c),sandstone=mat(0x9b7868),darkStone=mat(0x5e6465);
 const roofTile=mat(0x39434b),windowGlass=mat(0x243e4a,.25),trim=mat(0xc8b99a);
 const steel=new THREE.MeshStandardMaterial({color:0x9ea9ad,metalness:.72,roughness:.3});
 const water=new THREE.MeshStandardMaterial({color:0x28677b,metalness:.25,roughness:.22});
 const riverGlow=new THREE.MeshStandardMaterial({color:0x9f72d9,emissive:0x48216f,emissiveIntensity:1.2,metalness:.25,roughness:.25});
 const tube=(points,radius,material,segments=36)=>{
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2])));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,segments,radius,8,false),material);
  mesh.castShadow=true;mesh.receiveShadow=true;city.add(mesh);return mesh;
 };
 const post=(x,y,z,h,material=steel,r=.07)=>{
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,8),material);
  m.position.set(x,y,z);m.castShadow=true;city.add(m);return m;
 };
 // Shared ground and the formal paving of George Square.
 box(city,0,-.25,0,49,.5,39,stone);
 box(city,0,.025,-4,18,.12,13,paving);
 for(let x=-8.2;x<=8.2;x+=2.05){
  for(let z=-9.5;z<=1.5;z+=2.15){
   const tile=box(city,x,.092,z,1.96,.025,2.05,mat(0xa5a399));
   tile.receiveShadow=true;
  }
 }
 // City Chambers: sandstone frontage, colonnade, corner domes and central clock tower.
 box(city,0,2.18,-13,15.2,4.36,2.65,sandstone);
 box(city,0,4.42,-13,15.7,.32,2.9,trim);
 box(city,0,.82,-11.63,3.8,1.64,.18,darkStone);
 for(let x=-6.5;x<=6.5;x+=1.3){
  box(city,x,2.08,-11.62,.68,1.05,.10,windowGlass);
  box(city,x,2.65,-11.55,.78,.12,.12,trim);
  box(city,x,1.48,-11.55,.78,.12,.12,trim);
  const column=new THREE.Mesh(new THREE.CylinderGeometry(.10,.13,2.7,10),trim);
  column.position.set(x,1.75,-11.72);column.castShadow=true;city.add(column);
 }
 for(const side of [-1,1]){
  const x=side*5.55;
  box(city,x,5.05,-13,2.35,1.05,2.25,sandstone);
  const dome=sphere(city,x,5.95,-13,1.18,.92,1.12,steel);
  dome.material=steel;
  const lantern=post(x,6.95,-13,1.15,trim,.13);
  sphere(city,x,7.58,-13,.22,.28,.22,trim);
 }
 box(city,0,5.95,-13,2.35,3.05,2.2,sandstone);
 box(city,0,7.52,-13,2.62,.22,2.45,trim);
 const clockFace=new THREE.Mesh(new THREE.CircleGeometry(.47,32),mat(0xe8dfc7));
 clockFace.position.set(0,6.72,-11.86);city.add(clockFace);
 box(city,0,6.72,-11.82,.055,.34,.045,darkStone);
 box(city,.12,6.82,-11.81,.25,.05,.045,darkStone);
 const centralDome=sphere(city,0,8.0,-13,.86,.72,.86,steel);
 post(0,8.78,-13,.82,trim,.10);
 sphere(city,0,9.25,-13,.11,.15,.11,trim);
 // The City Chambers' central pediment, broad entrance stair and flagstaffs.
 const chambersPedimentGeometry=new THREE.BufferGeometry();
 chambersPedimentGeometry.setFromPoints([
  new THREE.Vector3(-2.25,4.48,-11.5),
  new THREE.Vector3(2.25,4.48,-11.5),
  new THREE.Vector3(0,5.68,-11.5)
 ]);
 const chambersPediment=new THREE.Mesh(chambersPedimentGeometry,trim);
 chambersPediment.material.side=THREE.DoubleSide;city.add(chambersPediment);
 box(city,0,4.48,-11.48,4.65,.16,.12,trim);
 box(city,0,1.0,-10.9,6.5,.24,1.15,trim);
 box(city,0,1.5,-11.04,4.4,.2,.78,darkStone);
 for(const x of [-5.2,0,5.2]){
  post(x,5.55,-13,1.95,trim,.035);
  box(city,x+.32,6.05,-13,.62,.32,.035,mat(0x294a70));
 }
 // George Square: a recognisable Gothic Scott Monument, with the square's civic statues around it.
 const bronze=mat(0x51463d,.48);
 box(city,0,.46,-4,2.25,.72,2.25,darkStone);
 box(city,0,1.05,-4,1.55,.48,1.55,trim);
 box(city,0,3.45,-4,1.12,4.55,1.12,darkStone);
 for(const y of [2.0,3.15,4.3,5.45]){
  box(city,0,y,-3.38,1.36,.12,.12,trim);
  box(city,0,y,-4.62,1.36,.12,.12,trim);
 }
 for(const side of [-1,1]){
  for(const front of [-1,1]){
   const buttress=box(city,side*.78,3.45,-4+front*.78,.22,4.7,.22,trim);
   buttress.rotation.z=side*-.08;
  }
 }
 const scottSpire=new THREE.Mesh(new THREE.ConeGeometry(.92,2.4,4),darkStone);
 scottSpire.position.set(0,6.95,-4);scottSpire.rotation.y=Math.PI/4;scottSpire.castShadow=true;city.add(scottSpire);
 sphere(city,0,8.23,-4,.22,.4,.22,bronze);
 // Four smaller civic memorials give George Square its familiar statue-lined character.
 for(const [x,z] of [[-6.4,-8.0],[6.4,-8.0],[-6.4,.1],[6.4,.1]]){
  box(city,x,.42,z,.95,.72,.95,darkStone);
  box(city,x,.94,z,.68,.34,.68,trim);
  post(x,1.88,z,.9,bronze,.12);
  sphere(city,x,2.42,z,.24,.34,.22,bronze);
 }
 // Buchanan Street: a pedestrian spine framed by tall red sandstone shop buildings.
 box(city,11.7,.03,1.3,5.1,.12,21,mat(0x555a5d));
 box(city,8.7,.09,1.3,.9,.18,21,paving);
 box(city,14.7,.09,1.3,.9,.18,21,paving);
 for(const side of [-1,1]){
  const x=side<0?7.1:16.1;
  for(let i=0;i<5;i++){
   const z=-7.2+i*4.25;
   box(city,x,2.55,z,2.55,5.1,3.7,sandstone);
   box(city,x,5.18,z,2.75,.25,3.9,roofTile);
   for(let floor=0;floor<4;floor++){
    for(const offset of [-.85,.0,.85]){
     const faceX=x+(side<0?1.30:-1.30);
     box(city,faceX,1.15+floor*1.0,z+offset,.08,.58,.48,windowGlass);
     box(city,faceX+(side<0?.05:-.05),1.48+floor*1.0,z+offset,.08,.07,.55,trim);
    }
   }
   box(city,x+(side<0?1.32:-1.32),.65,z, .12,1.1,2.2,darkStone);
  }
 }
 // Traditional Glasgow street lamps along the pedestrian street.
 for(let z=-7;z<=9;z+=4){
  const x=11.7;
  post(x,.95,z,1.8,black,.055);
  const arm=new THREE.Mesh(new THREE.TorusGeometry(.34,.045,7,18,Math.PI),black);
  arm.rotation.z=Math.PI;arm.position.set(x,.2+1.85,z);city.add(arm);
  sphere(city,x,2.45,z,.15,.10,.15,mat(0xe4c68d));
 }
 // Botanic Gardens: lawns, curved paths and the great glasshouse.
 box(city,-14,.03,-3,11,.12,13,mat(0x54734d));
 box(city,-14,.105,-3,1.25,.035,11,mat(0xb7ad91));
 box(city,-14,.12,-3,9,.035,.85,mat(0xb7ad91));
 for(let i=0;i<13;i++){
  const x=-18.5+(i%5)*2.1,z=-8+Math.floor(i/5)*4.1;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.10,.15,1.6,8),wood);
  trunk.position.set(x,.85,z);city.add(trunk);
  sphere(city,x,2.05,z,.85,1.0,.82,green);
 }
 const glass=new THREE.MeshPhysicalMaterial({color:0x9ec9c0,transparent:true,opacity:.35,metalness:.12,roughness:.12,side:THREE.DoubleSide});
 box(city,-14,1.1,-5,8,2.2,4.1,steel);
 box(city,-14,1.08,-5,7.65,1.95,3.8,glass);
 for(let z=-6.8;z<=-3.2;z+=1.2){
  tube([[-18,1.0,z],[-17.2,2.8,z],[-14,3.65,z],[-10.8,2.8,z],[-10,1.0,z]],.075,steel,28);
 }
 box(city,-14,2.1,-7.2,8,.12,.12,steel);
 box(city,-14,2.1,-2.8,8,.12,.12,steel);
 // Clyde waterfront: blue river, stone embankments, railings and lamps.
 box(city,0,-.035,12,45,.12,6.2,water);
 box(city,0,.12,8.78,45,.28,.55,stone);
 box(city,0,.12,15.22,45,.28,.55,stone);
 for(const x of [-20,-16,-12,-8,-4,0,4,8,12,16,20]){
  post(x,.8,8.52,1.15,steel,.045);
  post(x,.8,15.48,1.15,steel,.045);
 }
 tube([[-22,1.35,8.52],[0,1.35,8.52],[22,1.35,8.52]],.045,steel,60);
 tube([[-22,1.35,15.48],[0,1.35,15.48],[22,1.35,15.48]],.045,steel,60);
 // Clyde Arc ("the Squinty Bridge"): a skewed silver arch crossing the River Clyde.
 const bridgeDeck=box(city,1.9,.78,12,4.8,.34,9.4,steel);
 bridgeDeck.rotation.y=-.28;
 const bridgeCentreX=z=>1.9+(z-12)*.28;
 for(const side of [-1,1]){
  const rail=[
   [bridgeCentreX(7.3)+side*2.1,.95,7.3],
   [bridgeCentreX(10)+side*2.1,1.02,10],
   [bridgeCentreX(14)+side*2.1,1.02,14],
   [bridgeCentreX(16.7)+side*2.1,.95,16.7]
  ];
  tube(rail,.075,trim,48);
  for(let z=8.0;z<=16.0;z+=.72)
   post(bridgeCentreX(z)+side*2.1,1.28,z,.66,steel,.035);
 }
 tube([
  [bridgeCentreX(7.2)-.35,.98,7.2],
  [bridgeCentreX(9.4)-.1,2.35,9.4],
  [bridgeCentreX(12)+.15,3.85,12],
  [bridgeCentreX(14.6)+.4,2.7,14.6],
  [bridgeCentreX(16.8)+.7,.98,16.8]
 ],.18,steel,84);
 for(let z=8.0;z<=16.0;z+=.58){
  const rise=.98+2.87*Math.sin(((z-7.2)/9.6)*Math.PI);
  const archX=bridgeCentreX(z)+((z-12)/9.6)*.4;
  tube([[bridgeCentreX(z),.98,z],[archX,rise,z]],.025,trim,6);
 }
 // The Armadillo / SEC: low silver shell with repeated ribs on the Clyde bank.
 const armadillo=sphere(city,-11,1.65,7.0,4.35,1.75,2.45,steel);
 armadillo.material=steel;
 for(let i=-4;i<=4;i++){
  const x=-11+i*.86;
  tube([[x,0.55,5.4],[x,2.35,6.0],[x,3.0,7.0],[x,2.35,8.0],[x,.55,8.6]],.105,steel,24);
 }
 box(city,-11,.55,7.0,7.6,.35,4.1,darkStone);
 // Clutha mural wall with large graphic portrait forms facing the city.
 box(city,17,1.75,2.6,.38,3.5,8.8,mat(0x6c665d));
 const muralColours=[0xd5a56b,0x9eb5b7,0x9d7472,0xb9b18b,0x6a8d83];
 for(let i=0;i<5;i++){
  const z=-.7+i*1.65;
  sphere(city,16.78,2.35,z,.09,.55,.43,mat(muralColours[i]));
  sphere(city,16.76,3.05,z,.10,.42,.34,mat(0x393c40));
  sphere(city,16.74,1.65,z,.11,.58,.4,mat(muralColours[(i+2)%muralColours.length]));
 }
 // The Cathedral Quarter is built below with a fuller medieval landmark group.

 // HISTORIC GLASGOW: medieval Cathedral Quarter and the old burgh.
 // These additions are scenery only; the pigeon and all runtime code below remain untouched.
 const gothicStone=mat(0x77766d),warmSandstone=mat(0xa98570),agedRoof=mat(0x343b40);
 const gothicTrim=mat(0xb9ad91),darkWindow=mat(0x1c3038);
 // Cathedral nave: long buttressed body, pointed roof and a recognisable square tower.
 box(city,-21.0,1.72,-13.0,5.2,3.45,4.1,gothicStone);
 box(city,-21.0,3.52,-13.0,5.45,.22,4.35,gothicTrim);
 const naveRoof=new THREE.Mesh(new THREE.ConeGeometry(3.15,2.1,4),agedRoof);
 naveRoof.position.set(-21,4.55,-13);naveRoof.rotation.y=Math.PI/4;city.add(naveRoof);
 box(city,-18.65,3.15,-13.0,1.35,5.8,1.65,gothicStone);
 const cathedralSpire=new THREE.Mesh(new THREE.ConeGeometry(.95,3.1,4),agedRoof);
 cathedralSpire.position.set(-18.65,7.55,-13);cathedralSpire.rotation.y=Math.PI/4;city.add(cathedralSpire);
 for(let x=-23.1;x<=-18.9;x+=1.4){
  box(city,x,1.65,-10.88,.34,3.25,.48,gothicTrim);
  const lancet=new THREE.Mesh(new THREE.CircleGeometry(.22,3),darkWindow);
  lancet.position.set(x,2.2,-10.82);city.add(lancet);
 }
 // Necropolis: rising green stone ridge and clustered Victorian monuments.
 const necropolisHill=new THREE.Mesh(new THREE.ConeGeometry(7.2,3.8,9),mat(0x596b51));
 necropolisHill.position.set(-19,.95,-6.7);necropolisHill.scale.set(1.45,1,1);city.add(necropolisHill);
 for(let i=0;i<11;i++){
  const x=-22+(i%4)*2.25,z=-8+Math.floor(i/4)*2.0;
  const plinth=box(city,x,1.55,z,.85,1.65,.65,gothicStone);
  box(city,x,2.48,z,.98,.16,.76,gothicTrim);
  if(i%3===0){
   const obelisk=new THREE.Mesh(new THREE.ConeGeometry(.38,1.65,4),gothicStone);
   obelisk.position.set(x,3.38,z);city.add(obelisk);
  }else{
   box(city,x,3.05,z,.42,.92,.42,gothicStone);
   box(city,x,3.55,z,.72,.12,.5,gothicTrim);
  }
 }
 // Provand's Lordship: small, steep-roofed medieval merchant's house near the Cathedral.
 box(city,-15.2,1.05,-9.3,2.5,2.1,2.1,warmSandstone);
 const provandRoof=new THREE.Mesh(new THREE.ConeGeometry(1.85,1.55,4),agedRoof);
 provandRoof.position.set(-15.2,2.85,-9.3);provandRoof.rotation.y=Math.PI/4;city.add(provandRoof);
 for(let y=.72;y<1.9;y+=.58){
  box(city,-16.48,y,-9.3,.08,.34,.38,darkWindow);
  box(city,-13.92,y,-9.3,.08,.34,.38,darkWindow);
 }
 // Glasgow Cross / Tolbooth Steeple: the old town's historic crossroads.
 box(city,-8.4,.03,-2.0,8,.12,7.4,mat(0x7f7c72));
 const tolbooth=box(city,-8.4,2.1,-3.0,2.0,4.2,2.0,warmSandstone);
 box(city,-8.4,4.25,-3.0,2.35,.2,2.35,gothicTrim);
 box(city,-8.4,5.45,-3.0,1.25,2.35,1.25,warmSandstone);
 const tolboothRoof=new THREE.Mesh(new THREE.ConeGeometry(1.05,2.6,4),agedRoof);
 tolboothRoof.position.set(-8.4,7.85,-3.0);tolboothRoof.rotation.y=Math.PI/4;city.add(tolboothRoof);
 post(-8.4,9.15,-3.0,.75,gothicTrim,.07);
 // Mercat Cross column and crown.
 const mercat=new THREE.Mesh(new THREE.CylinderGeometry(.16,.25,2.8,12),gothicTrim);
 mercat.position.set(-5.2,1.45,-1.0);city.add(mercat);
 const mercatTop=new THREE.Mesh(new THREE.ConeGeometry(.48,.72,6),warmSandstone);
 mercatTop.position.set(-5.2,3.18,-1.0);city.add(mercatTop);
 // Old High Street: close-set merchant houses and narrow closes.
 for(let i=0;i<5;i++){
  const x=-15.8+i*2.35,z=-.1+i*.45;
  box(city,x,1.65,z,1.85,3.3,2.0,i%2?warmSandstone:sandstone);
  box(city,x,3.35,z,1.98,.18,2.12,agedRoof);
  for(let floor=0;floor<3;floor++){
   box(city,x,0.95+floor*.86,z+1.02,.36,.48,.08,darkWindow);
  }
 }
 // Kelvingrove Art Gallery and Museum: the West End's red-sandstone landmark.
 const kelvingroveStone=mat(0x9a7669),kelvingroveRoof=mat(0x475158);
 box(city,16.5,1.72,-12.0,6.6,3.4,3.3,kelvingroveStone);
 box(city,16.5,3.45,-10.32,6.9,.22,.28,gothicTrim);
 for(let x=13.8;x<=19.2;x+=1.35){
  box(city,x,2.0,-10.25,.54,1.55,.10,darkWindow);
  box(city,x,2.82,-10.18,.68,.10,.12,gothicTrim);
  box(city,x,1.15,-10.18,.68,.10,.12,gothicTrim);
 }
 box(city,16.5,2.55,-10.05,1.75,2.4,.20,warmSandstone);
 const kelvingroveDome=sphere(city,16.5,4.55,-12.0,1.5,.92,1.45,steel);
 kelvingroveDome.material=steel;
 post(16.5,5.55,-12.0,.75,gothicTrim,.1);
 for(const x of [13.3,19.7]){
  box(city,x,4.05,-12.0,.75,1.6,.75,kelvingroveStone);
  const turret=new THREE.Mesh(new THREE.ConeGeometry(.55,1.35,4),kelvingroveRoof);
  turret.position.set(x,5.45,-12.0);city.add(turret);
 }
 // People's Palace and the winter garden: a small landmark on Glasgow Green.
 const palaceBrick=mat(0x9a6252);
 box(city,-18,1.5,3.8,5.7,3.0,3.0,palaceBrick);
 box(city,-18,3.05,2.24,6.0,.22,.28,gothicTrim);
 for(let x=-20.2;x<=-15.8;x+=1.1){
  box(city,x,1.85,2.23,.48,1.5,.10,darkWindow);
  box(city,x,2.65,2.18,.6,.10,.1,gothicTrim);
 }
 const palaceDome=sphere(city,-18,3.65,3.8,1.3,.8,1.3,steel);
 const gardenGlass=new THREE.MeshPhysicalMaterial({color:0x9ec9c0,transparent:true,opacity:.36,metalness:.1,roughness:.12,side:THREE.DoubleSide});
 box(city,-11.5,1.35,5.1,4.2,2.7,3.3,steel);
 box(city,-11.5,1.32,5.1,3.9,2.35,3.05,gardenGlass);
 for(let z=3.7;z<=6.5;z+=.9){
  tube([[-13.5,1.0,z],[-13,2.8,z],[-11.5,3.4,z],[-10,2.8,z],[-9.5,1.0,z]],.06,steel,20);
 }
 // Riverside Museum and the Tall Ship: a folded metal roof on the Clyde waterfront.
 const riversideStone=mat(0x74858a),riversideGlass=new THREE.MeshPhysicalMaterial({color:0x8ab3ba,transparent:true,opacity:.38,metalness:.18,roughness:.16,side:THREE.DoubleSide});
 box(city,-17,1.25,9.8,6.9,2.5,4.8,riversideStone);
 box(city,-17,2.55,9.8,7.1,.22,5.1,steel);
 for(let i=0;i<6;i++){
  const x=-19.7+i*1.08;
  box(city,x,1.4,7.35,.72,1.75,.12,darkWindow);
  tube([[x-.42,2.28,7.31],[x,2.72,7.31],[x+.42,2.28,7.31]],.04,steel,16);
 }
 // Folded roof ribs make the museum's angular silhouette easy to recognise.
 for(let i=0;i<8;i++){
  const x=-20.2+i*.92;
  tube([[x,2.7,7.35],[x+.35,3.35,8.6],[x,2.9,10.8],[x+.2,2.55,12.1]],.075,steel,22);
 }
 // Tall Ship alongside the museum: hull, masts and fine rigging.
 const shipHull=box(city,-12.8,.72,14.3,5.1,.75,1.55,mat(0x4c3d32));
 const mastA=post(-13.9,3.05,14.3,5.2,trim,.055);
 const mastB=post(-11.4,2.65,14.3,4.3,trim,.05);
 for(const x of [-13.9,-11.4]){
  tube([[x,5.6,14.3],[x-.85,1.3,14.3]],.025,trim,16);
  tube([[x,5.6,14.3],[x+.9,1.3,14.3]],.025,trim,16);
 }
 // Gallery of Modern Art and the cone-topped Duke of Wellington statue.
 const gomaStone=mat(0xb5a08c);
 box(city,11.8,1.55,-7.2,5.2,3.1,3.8,gomaStone);
 box(city,11.8,3.18,-9.12,5.5,.2,.28,gothicTrim);
 for(let x=9.8;x<=13.8;x+=1.0){
  post(x,1.7,-9.2,2.1,gothicTrim,.12);
 }
 box(city,11.8,3.55,-7.2,5.4,.42,4.0,trim);
 const dukeBronze=mat(0x453e36,.52);
 box(city,12.2,.34,-2.0,1.2,.58,1.2,darkStone);
 sphere(city,12.2,1.42,-2.0,.62,.34,.92,dukeBronze);
 sphere(city,12.2,1.72,-2.72,.22,.3,.24,dukeBronze);
 post(12.2,1.0,-1.45,.8,dukeBronze,.08);
 const trafficCone=new THREE.Mesh(new THREE.ConeGeometry(.2,.58,7),mat(0xff7c25));
 trafficCone.position.set(12.2,2.23,-2.7);city.add(trafficCone);
 // Industrial Clyde heritage: restrained shipyard cranes on the far bank.
 const cranePaint=mat(0x6b7475,.55);
 for(const x of [-17,-12,12,17]){
  post(x,3.1,17.1,6.2,cranePaint,.12);
  tube([[x,6.05,17.1],[x+2.5,6.05,17.1],[x+5.0,4.9,17.1]],.13,cranePaint,18);
  post(x+2.4,3.95,17.1,4.1,cranePaint,.055);
  tube([[x-1.1,5.9,17.1],[x+1.0,5.9,17.1]],.09,cranePaint,12);
 }
 // Weathered sandstone street blocks give the districts a continuous Glasgow fabric.
 for(let i=0;i<6;i++){
  const x=-2.0+i*2.0,z=-16.2;
  box(city,x,2.05,z,1.78,4.1,2.25,i%2?warmSandstone:sandstone);
  box(city,x,4.15,z,1.9,.22,2.4,agedRoof);
  for(let floor=0;floor<4;floor++){
   box(city,x-.48,.95+floor*.88,z+1.14,.34,.48,.07,darkWindow);
   box(city,x+.48,.95+floor*.88,z+1.14,.34,.48,.07,darkWindow);
  }
 }

 // Riverside trees to soften the hard urban edges.
 for(let i=0;i<9;i++){
  const x=-20+i*5,z=6.8;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1.5,8),wood);
  trunk.position.set(x,.75,z);city.add(trunk);
  sphere(city,x,1.9,z,.88,1.1,.88,green);
 }
}
buildLoft();buildCity();

const pigeon=new THREE.Group();scene.add(pigeon);
const body=new THREE.Group();pigeon.add(body);
sphere(body,0,1.1,0,.65,.48,.92,feather);
sphere(body,0,1.4,-.55,.43,.48,.48,neckMat);
sphere(body,0,1.95,-.75,.4,.42,.4,feather);
// head
sphere(body,0,2.12,-.85,.69,.66,.66,feather);
// iridescent neck patch
sphere(body,0,1.55,-.79,.36,.23,.28,mat(0x397b72));
sphere(body,0,1.65,-.8,.3,.12,.23,mat(0x6a597d));
// beak
const beak=new THREE.Mesh(new THREE.ConeGeometry(.19,.48,7),beakMat);
beak.rotation.x=-Math.PI/2;beak.position.set(0,2.0,-1.48);body.add(beak);
// cere
sphere(body,0,2.2,-1.03,.16,.09,.1,white);
// eyes
for(const s of [-1,1]){
 sphere(body,s*.57,2.2,-1.31,.225,.27,.12,white);
 sphere(body,s*.62,2.2,-1.405,.135,.17,.075,black);
 sphere(body,s*.65,2.255,-1.465,.045,.05,.025,white);
}
// wings with animated pivots
const wings=[];
for(const s of [-1,1]){
 const pivot=new THREE.Group();
 pivot.position.set(s*.43,1.4,.02);
 body.add(pivot);wings.push({pivot,s});
 const w=sphere(pivot,s*.48,0,0,.55,.13,.72,darkFeather);
 w.rotation.z=s*-.12;
 for(let i=0;i<4;i++){
  const f=sphere(pivot,s*(.32+i*.17),-.09,.25+i*.18,.12,.07,.42,feather);
  f.rotation.x=-.18;
 }
}
// tail feathers
for(let i=-2;i<=2;i++){
 const t=sphere(body,i*.13,1.05,.86,.12,.1,.65,darkFeather);
 t.rotation.x=-.15;t.rotation.y=i*.1;
}
// feet and legs
for(let s of [-1,1]){
 const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.48,8),footMat);
 leg.position.set(s*.23,.35,-.03);body.add(leg);
 for(let j=-1;j<=1;j++){
  const toe=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.28,7),footMat);
  toe.position.set(s*.23+j*.07,.12,-.15);toe.rotation.x=Math.PI/2.8;body.add(toe);
 }
}

pigeon.position.set(0,0,0);
let clock=new THREE.Clock(),flying=false,flightStart=0,flightOrigin=new THREE.Vector3(),feeding=false,peck=0;
let currentPlace='loft',lastFrameTime=0;
let agentThinking=false,brainCelebrationUntil=0,lastSeenCycleId=null,runtimeSnapshotInitialized=false,runtimeFetchBusy=false;
let actionUntil=0,activeAgentAction='idle',lastWorldSync=0;
let worldTravel=null,worldStateLoaded=false,manualPlaceChange=false;
let autonomyEnabled=false;
let voiceOutputEnabled=false,voiceRecognition=null,voiceListening=false,lastSpokenCycleId=null;
const worldWaypoints={
 loft:{perch:{x:0,z:0},garden:{x:-4,z:-2},fence:{x:0,z:3}},
 city:{
  square:{x:0,z:-4},monument:{x:0,z:-4},tree:{x:-8,z:-8},tenements:{x:8,z:-5},
  george_square:{x:0,z:-4},city_chambers:{x:0,z:-9},buchanan_street:{x:11.7,z:1},
  botanic_gardens:{x:-14,z:-3},clyde_bridge:{x:2,z:12},squinty_bridge:{x:2,z:12},
  armadillo:{x:-11,z:7},clutha_mural:{x:14,z:3},cathedral:{x:-18,z:-11},
  clyde_waterfront:{x:10,z:12},kelvingrove_art_gallery:{x:17,z:-10.7},
  finnieston_crane:{x:17,z:16.2},people_palace:{x:-18,z:3.6},glasgow_cross:{x:-8.4,z:-3.5},necropolis:{x:-19,z:-6.7},riverside_museum:{x:-17,z:10},goma:{x:11.8,z:-7.2},duke_of_wellington:{x:12.2,z:-2}
 }
};
const heldMoves=new Set();
const keyMoves={
 KeyW:'forward',ArrowUp:'forward',
 KeyS:'back',ArrowDown:'back',
 KeyA:'left',ArrowLeft:'left',
 KeyD:'right',ArrowRight:'right'
};
const movementSpeed=4.2;
const snacks=[];
const thoughtMarker=new THREE.Group();
const thoughtMaterial=new THREE.MeshStandardMaterial({color:0xffcf72,emissive:0x4a2d05,roughness:.45});
for(let i=0;i<3;i++)sphere(thoughtMarker,(i-1)*.2,0,0,.075,.075,.075,thoughtMaterial);
thoughtMarker.visible=false;scene.add(thoughtMarker);
function snack(x=pigeon.position.x,z=pigeon.position.z){
 const grain=sphere(scene,x+(Math.random()-.5)*.5,.12,z+(Math.random()-.5)*.5,.09,.07,.09,beakMat);
 snacks.push(grain);
}
function say(text){
 const b=document.getElementById('bubble');
 b.textContent=text;b.style.display='block';
 clearTimeout(window.bubbleTimer);
 window.bubbleTimer=setTimeout(()=>b.style.display='none',3500);
}
function message(text,who='P John Pigeon'){
 const m=document.getElementById('messages');
 m.textContent=`${who}: ${text}`;
}
function preferredSpeechVoice(){
 const voices=window.speechSynthesis?.getVoices?.()||[];
 const label=item=>`${item.name} ${item.lang}`.toLowerCase();
 // Prefer Scottish, then Irish; English voices are now permitted as a fallback.
 const scottish=voices.find(item=>/scottish|scotland|glaswegian|fiona/.test(label(item)));
 if(scottish)return scottish;
 const irish=voices.find(item=>/irish|ireland|en-ie/.test(label(item)));
 if(irish)return irish;
 return voices.find(item=>/^en(-|$)/i.test(item.lang))||voices[0]||null;
}
function speak(text){
 if(!voiceOutputEnabled||!text||!('speechSynthesis' in window))return;
 const voice=preferredSpeechVoice();
 if(!voice)return;
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(String(text).slice(0,500));
 utterance.lang=voice.lang;utterance.rate=.96;utterance.pitch=1;
 utterance.voice=voice;
 window.speechSynthesis.speak(utterance);
}
function speakCycle(cycleId,text){
 if(!cycleId||cycleId===lastSpokenCycleId)return;
 lastSpokenCycleId=cycleId;speak(text);
}

const talkInput=document.getElementById('talk-input');
const sendMessageButton=document.getElementById('send-message');
const voiceInputButton=document.getElementById('voice-input');
const voiceOutputButton=document.getElementById('voice-output');
const voiceNote=document.getElementById('voice-note');
voiceOutputButton.disabled=!('speechSynthesis' in window);
voiceOutputButton.onclick=()=>{
 voiceOutputEnabled=!voiceOutputEnabled;
 voiceOutputButton.setAttribute('aria-pressed',String(voiceOutputEnabled));
 voiceOutputButton.textContent=voiceOutputEnabled?'🔊 Voice on':'🔈 Enable voice';
 if(voiceOutputEnabled){
  say('Voice is on. I’ll speak when I have something to say.');
  speak('Voice is on. I’ll speak when I have something to say.');
 }else if('speechSynthesis' in window){window.speechSynthesis.cancel();}
};

const SpeechRecognitionApi=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognitionApi){
 voiceRecognition=new SpeechRecognitionApi();
 voiceRecognition.lang='en-GB';voiceRecognition.interimResults=false;voiceRecognition.maxAlternatives=1;
 voiceRecognition.onstart=()=>{voiceListening=true;voiceInputButton.textContent='■ Stop';say('I’m listening.');};
 voiceRecognition.onresult=event=>{
  const transcript=event.results?.[0]?.[0]?.transcript||'';
  talkInput.value=transcript.slice(0,1200);
  say(transcript?'Check the transcript, then press Send.':'I didn’t catch that. Try again or type a message.');
 };
 voiceRecognition.onerror=event=>{
  voiceListening=false;voiceInputButton.textContent='🎙';
  say(event.error==='not-allowed'?'Microphone access was blocked. You can still type to P. John.':`Voice input stopped (${event.error||'unknown error'}).`);
 };
 voiceRecognition.onend=()=>{voiceListening=false;voiceInputButton.textContent='🎙';};
 voiceInputButton.onclick=()=>{
  if(voiceListening){voiceRecognition.stop();return;}
  try{voiceRecognition.start();}catch{say('Voice input is already starting.');}
 };
}else{
 voiceInputButton.disabled=true;
 voiceNote.textContent='Voice input is not available in this browser. You can type to P. John; his spoken replies use the device voice.';
}

async function sendMessageToPigeon(){
 const humanMessage=talkInput.value.trim();
 if(!humanMessage)return;
 sendMessageButton.disabled=true;voiceInputButton.disabled=true;talkInput.disabled=true;
 message(humanMessage,'You');say('Let me think about that.');
 try{
  const response=await fetch(apiUrl('/api/chat'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:humanMessage})});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||'P. John could not answer.');
  const reply=String(payload.reply||'P. John did not return a reply.');
  message(reply);say(reply);speak(reply);
  talkInput.value='';refreshAgentState();
 }catch(error){
  const note='I’m here in Glasgow, but my live AI brain has not been connected to this public website yet. You can still explore my 3D world; the live newsroom and conversation service are being wired up.';
  message(note);say(note);
 }
 finally{sendMessageButton.disabled=false;voiceInputButton.disabled=!voiceRecognition;talkInput.disabled=false;talkInput.focus();}
}
sendMessageButton.onclick=sendMessageToPigeon;
talkInput.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendMessageToPigeon();}
});
function setPlace(place,sync=true){
 if(sync){worldStateLoaded=true;manualPlaceChange=true;}
 currentPlace=place;
 loft.visible=place==='loft';city.visible=place==='city';
 document.getElementById('loft').classList.toggle('active',place==='loft');
 document.getElementById('city').classList.toggle('active',place==='city');
 heldMoves.clear();flying=false;worldTravel=null;
 pigeon.position.set(0,0,0);
 if(sync)syncWorldState(true);
 camera.position.set(pigeon.position.x+(place==='loft'?7:9),5,pigeon.position.z+(place==='loft'?10:12));
 controls.target.set(pigeon.position.x,1.5,pigeon.position.z);
 say(place==='loft'?'Welcome home! This is my loft.':'Coo! Welcome to Glasgow. Let us explore!');
}
setPlace(initialPlace,false);

document.getElementById('loft').onclick=()=>setPlace('loft');
document.getElementById('city').onclick=()=>setPlace('city');
document.getElementById('visit-landmark').onclick=()=>{
 const selector=document.getElementById('landmark-jump');
 const key=selector.value;
 const destination=worldWaypoints.city[key];
 if(!destination)return;
 if(currentPlace!=='city')setPlace('city');
 const distance=Math.hypot(destination.x-pigeon.position.x,destination.z-pigeon.position.z);
 worldTravel={from:pigeon.position.clone(),to:new THREE.Vector3(destination.x,0,destination.z),started:clock.getElapsedTime(),duration:Math.max(2,distance/2.6),followup:null,target:key};
 say('Taking you to '+key.replaceAll('_',' ')+'.');
};
document.getElementById('centre-camera').onclick=()=>{
 centreCamera();
 say('Camera centred on P. John. You can still orbit and zoom.');
};
document.getElementById('feed').onclick=()=>{
 snack();feeding=true;peck=0;
 say('Ooh! Lovely food. Coo coo!');
 message('Thank you for the food!');
 fetch(apiUrl('/api/world-event'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'feed'})}).catch(()=>{});
};
document.getElementById('wave').onclick=()=>{
 say('Hello there! I am P John Pigeon!');
 message('Hello! Lovely to meet you.');
 fetch(apiUrl('/api/world-event'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'hello'})}).catch(()=>{});
};
function startFlight(agentDriven=false){
 if(flying)return;
 heldMoves.clear();
 flying=true;flightStart=clock.elapsedTime;flightOrigin.copy(pigeon.position);
 if(agentDriven)say('P. John has chosen a short flight after his work cycle.');
 else say('Right then! Time for a flight!');
}
document.getElementById('fly').onclick=()=>startFlight(false);

function setMove(direction,active){
 if(active)heldMoves.add(direction);
 else heldMoves.delete(direction);
}
window.addEventListener('keydown',event=>{
 const direction=keyMoves[event.code];
 if(!direction||event.target.closest?.('button,input,textarea,select'))return;
 event.preventDefault();setMove(direction,true);
});
window.addEventListener('keyup',event=>{
 const direction=keyMoves[event.code];
 if(direction)setMove(direction,false);
});
window.addEventListener('blur',()=>heldMoves.clear());
document.querySelectorAll('#movement-pad [data-move]').forEach(button=>{
 const direction=button.dataset.move;
 button.addEventListener('pointerdown',event=>{
  event.preventDefault();button.setPointerCapture(event.pointerId);setMove(direction,true);
 });
 const stop=()=>setMove(direction,false);
 button.addEventListener('pointerup',stop);
 button.addEventListener('pointercancel',stop);
 button.addEventListener('lostpointercapture',stop);
});

function moveCameraWithPigeon(dx,dz){
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return;
 camera.position.x+=dx;
 camera.position.z+=dz;
 controls.target.x+=dx;
 controls.target.z+=dz;
}
function centreCamera(){
 const offset=currentPlace==='city'?{x:9,y:5,z:12}:{x:7,y:5,z:10};
 camera.position.set(pigeon.position.x+offset.x,pigeon.position.y+offset.y,pigeon.position.z+offset.z);
 controls.target.set(pigeon.position.x,pigeon.position.y+1.5,pigeon.position.z);
 controls.update();
}
function movePigeon(delta){
 if(flying||!heldMoves.size)return;
 let x=0,z=0;
 if(heldMoves.has('left'))x--;
 if(heldMoves.has('right'))x++;
 if(heldMoves.has('forward'))z--;
 if(heldMoves.has('back'))z++;
 const length=Math.hypot(x,z);
 if(!length)return;
 x/=length;z/=length;
 const oldX=pigeon.position.x,oldZ=pigeon.position.z;
 pigeon.position.x+=x*movementSpeed*delta;
 pigeon.position.z+=z*movementSpeed*delta;
 const xLimit=currentPlace==='loft'?13.5:22.5;
 const zLimit=currentPlace==='loft'?13.5:18.5;
 pigeon.position.x=THREE.MathUtils.clamp(pigeon.position.x,-xLimit,xLimit);
 pigeon.position.z=THREE.MathUtils.clamp(pigeon.position.z,-zLimit,zLimit);
 moveCameraWithPigeon(pigeon.position.x-oldX,pigeon.position.z-oldZ);
 pigeon.rotation.y=Math.atan2(-x,-z);
}
function syncWorldState(force=false){
 if(!worldStateLoaded||worldTravel)return;
 const now=performance.now();
 if(!force&&now-lastWorldSync<500)return;
 lastWorldSync=now;
 fetch(apiUrl('/api/world-state'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({place:currentPlace,x:pigeon.position.x,z:pigeon.position.z})}).catch(()=>{});
}
function performAgentAction(action,target,worldPlace,expression='idle'){
 const safeActions=new Set(['idle','look_around','flap','hop','fly']);
 const worldActions=new Set(['idle','look_around','flap','hop','fly','walk_to','forage','rest']);
 if(!worldActions.has(action))action='idle';
 if(!safeActions.has(expression))expression='idle';
 if(['walk_to','forage','rest'].includes(action)){
  if(worldPlace!==currentPlace){say(`P. John chose to visit ${target||'another place'}, but you are viewing the ${currentPlace}.`);return;}
  if(action==='walk_to'&&['visit_city','visit_loft'].includes(target)){
   const destinationPlace=target==='visit_city'?'city':'loft';
   setPlace(destinationPlace,false);
   const arrival=destinationPlace==='city'?worldWaypoints.city.square:worldWaypoints.loft.perch;
   pigeon.position.set(arrival.x,0,arrival.z);
   startFlight(true);
   say(`P. John has flown to ${destinationPlace==='city'?'Glasgow':'his loft'}.`);
   return;
  }
  const destination=worldWaypoints[currentPlace]?.[target];
  if(!destination){say('P. John chose a place that is not in this scene; the world ignored it.');return;}
  const distance=Math.hypot(destination.x-pigeon.position.x,destination.z-pigeon.position.z);
  worldTravel={from:pigeon.position.clone(),to:new THREE.Vector3(destination.x,0,destination.z),started:clock.getElapsedTime(),duration:Math.max(2,distance/2.2),followup:action==='walk_to'?null:action,target};
  say(`P. John is heading to ${target.replaceAll('_',' ')}.`);
  if(expression!=='idle')performAgentAction(expression,null,worldPlace,'idle');
  return;
 }
 action=action==='idle'?expression:action;
 activeAgentAction=action;
 actionUntil=clock.getElapsedTime()+(action==='idle'?0:action==='fly'?4.2:2.8);
 if(action==='look_around')say('P. John is looking around after his work cycle.');
 else if(action==='flap')say('P. John celebrates his work with a flap.');
 else if(action==='hop')say('P. John gives a quick hop.');
 else if(action==='fly')startFlight(true);
}
function advanceWorldTravel(time){
 if(!worldTravel)return;
 if(heldMoves.size){worldTravel=null;return;}
 const progress=THREE.MathUtils.clamp((time-worldTravel.started)/worldTravel.duration,0,1);
 const eased=progress*progress*(3-2*progress);
 const oldX=pigeon.position.x,oldZ=pigeon.position.z;
 pigeon.position.x=THREE.MathUtils.lerp(worldTravel.from.x,worldTravel.to.x,eased);
 pigeon.position.z=THREE.MathUtils.lerp(worldTravel.from.z,worldTravel.to.z,eased);
 pigeon.rotation.y=Math.atan2(-(pigeon.position.x-oldX),-(pigeon.position.z-oldZ));
 moveCameraWithPigeon(pigeon.position.x-oldX,pigeon.position.z-oldZ);
 if(progress>=1){
  const followup=worldTravel.followup,target=worldTravel.target;
  worldTravel=null;
  if(followup==='forage'){
   snack(pigeon.position.x,pigeon.position.z);feeding=true;peck=0;say(`P. John is foraging at ${target.replaceAll('_',' ')}.`);
  }else if(followup==='rest'){
   activeAgentAction='rest';actionUntil=time+8;say('P. John has settled down for a rest.');
  }
 }
}
function addRuntimeText(parent,text){
 const item=document.createElement('div');
 item.textContent=text;
 parent.append(item);
}

async function refreshAgentState(){
 if(runtimeFetchBusy)return;
 runtimeFetchBusy=true;
 const agentStatus=document.getElementById('agent-status');
 const goals=document.getElementById('agent-goals');
 const updates=document.getElementById('agent-updates');
 const sources=document.getElementById('agent-sources');
 const worldContext=document.getElementById('agent-world-context');
 const autonomyStatus=document.getElementById('autonomy-status');
 try{
  const response=await fetch(apiUrl('/api/public-snapshot'),{cache:'no-store'});
  const contentType=response.headers.get('content-type')||'';
  if(!contentType.includes('application/json'))throw new Error('The live bridge is not answering the public world API yet.');
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'The live world service is unavailable.');
  const state=data.world_state||{place:currentPlace,x:pigeon.position.x,z:pigeon.position.z};
  if(!worldStateLoaded){
   if(!manualPlaceChange){
    currentPlace=state.place==='city'?'city':'loft';
    loft.visible=currentPlace==='loft';city.visible=currentPlace==='city';
    document.getElementById('loft').classList.toggle('active',currentPlace==='loft');
    document.getElementById('city').classList.toggle('active',currentPlace==='city');
    pigeon.position.set(Number(state.x)||0,0,Number(state.z)||0);
    camera.position.set(pigeon.position.x+(currentPlace==='loft'?7:9),5,pigeon.position.z+(currentPlace==='loft'?10:12));
    controls.target.set(pigeon.position.x,1.5,pigeon.position.z);
   }
   worldStateLoaded=true;
   if(manualPlaceChange)syncWorldState(true);
  }
  const brainStatus=data.brain_status||{};
  agentThinking=Boolean(brainStatus.running);
  autonomyEnabled=Boolean(data.autonomy?.enabled);
  autonomyStatus.textContent=autonomyEnabled?'Autonomous life is running on P. John’s private host.':'Autonomy is managed on P. John’s private host.';
  if(brainStatus.connected){
   agentStatus.textContent='Live AI connection verified by a recent successful conversation.';
  }else if(brainStatus.configured){
   agentStatus.textContent='AI provider is configured; the first successful conversation will verify the live connection.';
  }else{
   agentStatus.textContent='The 3D world is available, but its private AI bridge has not verified a live connection yet.';
  }
  goals.replaceChildren();
  addRuntimeText(goals,'P. John’s private goals and learning queue are not shown in the public world.');
  updates.replaceChildren();
  const activity=data.latest_public_action;
  const activityId=activity?.id||null;
  if(!runtimeSnapshotInitialized){
   lastSeenCycleId=activityId;runtimeSnapshotInitialized=true;
  }else if(activityId&&activityId!==lastSeenCycleId){
   lastSeenCycleId=activityId;
   brainCelebrationUntil=clock.getElapsedTime()+2.6;
   performAgentAction(activity.world_action||'idle',activity.world_target,activity.world_place||currentPlace,activity.avatar_action||'idle');
   const speech=(activity.speech||'').trim();
   if(speech){say(speech);message(speech);speakCycle(activityId,speech);}
  }
  if(!updates.childElementCount)addRuntimeText(updates,'P. John’s private journal and reflection notes remain private.');
  sources.replaceChildren();
  addRuntimeText(sources,'Research links and private source notes are kept out of this public view.');
  worldContext.textContent='Live position: '+state.place+' · x '+Number(state.x||0).toFixed(1)+' · z '+Number(state.z||0).toFixed(1);
  const life=data.life_state||{};
  const mood=Math.round(Number(life.mood||0)*100);
  const energy=Math.round(Number(life.energy||0)*100);
  const lifeLine=(life.asleep?'Resting':'Active')+' · character mood '+mood+'% · energy '+energy+'%';
  document.getElementById('agent-feeling').textContent='Character simulation telemetry · '+lifeLine;
 }catch(error){
  agentThinking=false;
  agentStatus.textContent=error.message||'The live AI bridge is not connected. The 3D world remains available.';
  autonomyStatus.textContent='Private autonomy status unavailable.';
 }finally{
  runtimeFetchBusy=false;
 }
}
refreshAgentState();
setInterval(refreshAgentState,2000);

function animate(){
 requestAnimationFrame(animate);
 const t=clock.getElapsedTime();
 const delta=Math.min(.05,Math.max(0,t-lastFrameTime));
 lastFrameTime=t;
 movePigeon(delta);
 advanceWorldTravel(t);
 syncWorldState();
 const bob=Math.sin(t*3)*.045;
 body.position.y=bob;
 body.rotation.z=Math.sin(t*1.4)*.025+(t<actionUntil&&activeAgentAction==='rest' ? 0.035 : 0);
 if(t<actionUntil&&activeAgentAction==='hop')pigeon.position.y=Math.max(0,Math.sin((actionUntil-t)/2.8*Math.PI)*.85);
 else if(pigeon.position.y!==0&&!flying)pigeon.position.y=0;
 // wing flap
 for(const w of wings){
  const actionFlap=t<actionUntil&&activeAgentAction==='flap';
  w.pivot.rotation.z=flying?Math.sin(t*17)*.8:actionFlap?Math.sin(t*15)*.75:t<actionUntil&&activeAgentAction==='rest'?w.s*-.12:(agentThinking||t<brainCelebrationUntil)?Math.sin(t*10)*.22:w.s*Math.sin(t*2)*.035;
 }
 const lookTurn=t<actionUntil&&activeAgentAction==='look_around'?Math.sin(t*7)*.32:0;
 body.rotation.y=lookTurn+(agentThinking?Math.sin(t*2.8)*.15:Math.sin(t*.8)*.1);
 thoughtMarker.visible=agentThinking;
 thoughtMarker.position.set(pigeon.position.x,pigeon.position.y+3.05+Math.sin(t*4)*.08,pigeon.position.z);
 thoughtMarker.rotation.y=t*.45;
 if(flying){
  const beforeX=pigeon.position.x,beforeZ=pigeon.position.z;
  const elapsed=t-flightStart;
  pigeon.position.y=flightOrigin.y+1.5+Math.sin(Math.min(elapsed,3)*Math.PI/3)*2.4;
  pigeon.position.x=flightOrigin.x+Math.sin(elapsed*1.3)*1.5;
  pigeon.position.z=flightOrigin.z;
  if(elapsed>4){flying=false;pigeon.position.copy(flightOrigin);}
  moveCameraWithPigeon(pigeon.position.x-beforeX,pigeon.position.z-beforeZ);
 }
 if(t>=actionUntil)activeAgentAction='idle';
 if(feeding&&snacks.length){
  peck+=.045;
  body.rotation.x=Math.sin(peck*7)*.3;
  if(peck>1.5){feeding=false;body.rotation.x=0;}
 }
 controls.update();
 renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);
});
