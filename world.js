import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const root=document.getElementById('world');
const initialPlace = new URLSearchParams(window.location.search).get('place') === 'city' ? 'city' : 'loft';

// API origin is configurable so the public world can reach the phone-hosted
// P John brain through its secure public relay. Leave unset for same-origin APIs.
const configuredApiBase = String(window.P_JOHN_API_BASE || '').trim().replace(/\/+$/, '');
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
controls.maxDistance=24;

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
 box(city,0,-.25,0,45,.5,35,stone);
 // distant skyline
 for(let i=0;i<18;i++){
  let x=-19+i*2.3;
  let h=3+Math.random()*7;
  box(city,x,h/2-0.05,-13,1.7,h,2.4,mat(i%2?0x8c9296:0x777f88));
  for(let y=1;y<h-.5;y+=1.15)
   for(let z=-14;z<-11;z+=1.2)
    box(city,x,y,z,.22,.35,.04,mat(0xd9c99b));
 }
 // Glasgow-style tenements
 for(let side of [-1,1]){
  for(let i=0;i<5;i++){
   const x=side*(5+i*3.2);
   box(city,x,2.1,-5,2.8,4.2,3,mat(0x9a786b));
   box(city,x,4.5,-5,3.1,.35,3.3,roof);
   for(let y=1;y<4;y+=1.1)
    for(let dx of [-.8,.8])
     box(city,x+dx,y,-3.47,.4,.6,.08,mat(0x31495a));
  }
 }
 // street and trees
 box(city,0,.02,2,12,.12,24,mat(0x4a5055));
 for(let i=0;i<8;i++){
  const x=(i%2?1:-1)*8,z=-8+Math.floor(i/2)*5;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.18,1.5,8),wood);
  trunk.position.set(x,.7,z);city.add(trunk);
  sphere(city,x,1.9,z,1,1.3,1,mat(0x46764d));
 }
 // monument in the distance
 const column=new THREE.Mesh(new THREE.CylinderGeometry(.15,.22,3,12),stone);
 column.position.set(0,1.5,-12);city.add(column);
 sphere(city,0,3.2,-12,.35,.35,.35,mat(0x8b8b83));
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
 city:{square:{x:0,z:2},monument:{x:0,z:-10},tree:{x:-8,z:-8},tenements:{x:8,z:-5}}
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
 // Scottish first; Irish is the only permitted fallback. Never select generic English/UK.
 const scottish=voices.find(item=>/scottish|scotland|glaswegian|fiona/.test(label(item)));
 if(scottish)return scottish;
 return voices.find(item=>/irish|ireland|en-ie/.test(label(item)))||null;
}
function speak(text){
 if(!voiceOutputEnabled||!text||!('speechSynthesis' in window))return;
 const voice=preferredSpeechVoice();
 if(!voice){
  say('I need a Scottish voice, or an Irish voice as backup. No suitable voice is installed on this device yet, so I will stay silent rather than use an English accent.');
  return;
 }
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
  const response=await fetch(apiUrl('/api/talk'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:humanMessage})});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||'P. John could not answer.');
  const cycle=payload.result||{};
  const result=cycle.result||{};
  const reply=result.speech||result.reflection||'I have nothing useful to add just now.';
  message(reply);say(reply);speakCycle(cycle.saved_ids?.cycle_id,reply);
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
 camera.position.set(place==='loft'?7:9,5,place==='loft'?10:12);
 controls.target.set(0,1.5,0);
 say(place==='loft'?'Welcome home! This is my loft.':'Coo! Welcome to Glasgow. Let us explore!');
}
setPlace(initialPlace,false);

document.getElementById('loft').onclick=()=>setPlace('loft');
document.getElementById('city').onclick=()=>setPlace('city');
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
document.getElementById('autonomy-toggle').onclick=async event=>{
 const button=event.currentTarget;
 button.disabled=true;
 try{
  const response=await fetch(apiUrl('/api/autonomy'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:!autonomyEnabled})});
  const contentType=response.headers.get('content-type')||'';
  if(!contentType.includes('application/json'))throw new Error('My live brain is not connected to this public website yet.');
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Could not change autonomous mode.');
  autonomyEnabled=Boolean(data.autonomy?.enabled);
  say(autonomyEnabled?'P. John is starting his autonomous life. His first thought may use Gemini capacity.':'P. John’s autonomous life is paused.');
  refreshAgentState();
 }catch(error){say(error.message||'Could not change autonomous mode.');}
 finally{button.disabled=false;}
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
 const xLimit=currentPlace==='loft'?13.5:20.5;
 const zLimit=currentPlace==='loft'?13.5:15.5;
 pigeon.position.x=THREE.MathUtils.clamp(pigeon.position.x,-xLimit,xLimit);
 pigeon.position.z=THREE.MathUtils.clamp(pigeon.position.z,-zLimit,zLimit);
 controls.target.x+=pigeon.position.x-oldX;
 controls.target.z+=pigeon.position.z-oldZ;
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
 controls.target.x+=pigeon.position.x-oldX;controls.target.z+=pigeon.position.z-oldZ;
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
 try{
  const response=await fetch(apiUrl('/api/snapshot'),{cache:'no-store'});
  const contentType=response.headers.get('content-type')||'';
  if(!contentType.includes('application/json'))throw new Error('The 3D world is running, but its secure live-agent service is not connected to this public website yet.');
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Local runtime is unavailable.');
  const state=data.world_state||{place:currentPlace,x:pigeon.position.x,z:pigeon.position.z};
  if(!worldStateLoaded){
   if(!manualPlaceChange){
    currentPlace=state.place==='city'?'city':'loft';
    loft.visible=currentPlace==='loft';city.visible=currentPlace==='city';
    document.getElementById('loft').classList.toggle('active',currentPlace==='loft');
    document.getElementById('city').classList.toggle('active',currentPlace==='city');
    pigeon.position.set(Number(state.x)||0,0,Number(state.z)||0);
    camera.position.set(currentPlace==='loft'?7:9,5,currentPlace==='loft'?10:12);
    controls.target.set(pigeon.position.x,1.5,pigeon.position.z);
   }
   worldStateLoaded=true;
   if(manualPlaceChange)syncWorldState(true);
  }
  const calls=data.provider_usage?.calls||0;
  autonomyEnabled=Boolean(data.autonomy?.enabled);
  const autonomyButton=document.getElementById('autonomy-toggle');
  autonomyButton.textContent=autonomyEnabled?'🧠 Pause autonomous life':'🧠 Start autonomous life';
  const cycles=data.recent_cycles||[];
  const newestCycle=cycles[0]||null;
  const newestCycleId=newestCycle?.id||null;
  if(!runtimeSnapshotInitialized){
   lastSeenCycleId=newestCycleId;runtimeSnapshotInitialized=true;
  }else if(newestCycleId&&newestCycleId!==lastSeenCycleId){
   lastSeenCycleId=newestCycleId;
   const draft=(data.drafts||[]).find(item=>item.created_at===newestCycle.created_at);
   const experiment=(data.revenue_experiments||[]).find(item=>item.created_at===newestCycle.created_at);
   const resultLabel=draft?`${draft.kind.replaceAll('_',' ')} saved`:experiment?'a revenue experiment proposal saved':'private work saved';
   const worldLabel=(newestCycle.world_action||'idle').replaceAll('_',' ');
   brainCelebrationUntil=clock.getElapsedTime()+2.6;
   performAgentAction(newestCycle.world_action||'idle',newestCycle.world_target,newestCycle.world_place||currentPlace,newestCycle.avatar_action||'idle');
   const speech=(newestCycle.speech||'').trim();
   say(speech||`I chose to ${worldLabel}${newestCycle.world_target?` toward ${newestCycle.world_target.replaceAll('_',' ')}`:''}. ${resultLabel}.`);
   if(speech){message(speech);speakCycle(newestCycle.id,speech);}
  }
  const brainStatus=data.brain_status||{};
  agentThinking=Boolean(brainStatus.running);
  if(agentThinking){
   const goal=(data.open_goals||[]).find(item=>['in_progress','open'].includes(item.status));
   agentStatus.textContent=`P. John is thinking${goal?.title?` about “${goal.title}”`:''} · ${data.counts?.cycles||0} saved cycles`;
  }else if(brainStatus.last_error){
   agentStatus.textContent=`Connected · last AI cycle stopped: ${brainStatus.last_error}`;
  }else{
   agentStatus.textContent=`Connected · ${data.counts?.cycles||0} saved cycles · ${calls} model calls recorded`;
  }
  goals.replaceChildren();
  for(const goal of (data.open_goals||[]).slice(0,3))
   addRuntimeText(goals,`• ${goal.title} (${goal.status})`);
  if(!goals.childElementCount)addRuntimeText(goals,'No open goals.');
  updates.replaceChildren();
  const cycle=(data.recent_cycles||[])[0];
  if(cycle?.reflection)addRuntimeText(updates,`Latest note: ${cycle.reflection}`);
  if(cycle?.speech)addRuntimeText(updates,`P. John says: ${cycle.speech}`);
  const experiment=(data.revenue_experiments||[])[0];
  if(experiment?.offer)addRuntimeText(updates,`Revenue proposal: ${experiment.offer} · ${experiment.state}`);
  if(!updates.childElementCount)addRuntimeText(updates,'No agent cycle has run yet.');
  sources.replaceChildren();
  for(const source of (data.recent_sources||[]).slice(0,3)){
   let url;
   try{url=new URL(source.url)}catch{continue}
   if(!['http:','https:'].includes(url.protocol))continue;
   const link=document.createElement('a');
   link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=source.title||url.hostname;
   sources.append(link);
  }
  if(!sources.childElementCount)addRuntimeText(sources,'No research citations recorded.');
  worldContext.textContent=`AI context: ${state.place} · x ${Number(state.x).toFixed(1)}, z ${Number(state.z).toFixed(1)}`;
  const life=data.life_state||state.life||{};
  const needs=life.needs||{};
  const lifeLine=`${life.asleep?'Asleep':'Awake'} · mood ${Number(life.mood||0).toFixed(2)} · energy ${Math.round(Number(life.energy||0)*100)}%`;
  const needsLine=Object.entries(needs).map(([key,value])=>`${key} ${Math.round(Number(value)*100)}%`).join(' · ');
  addRuntimeText(updates,`Inner state: ${lifeLine}${needsLine?` · ${needsLine}`:''}`);
  document.getElementById('agent-feeling').textContent=`${lifeLine} · Needs: ${needsLine||'settled'}${life.asleep?' · decisions pause while he sleeps':''}`;
 }catch(error){
  agentThinking=false;
  agentStatus.textContent=error.message||'The live-agent service is not connected. The 3D world remains available.';
  document.getElementById('autonomy-toggle').disabled=true;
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
  const elapsed=t-flightStart;
  pigeon.position.y=flightOrigin.y+1.5+Math.sin(Math.min(elapsed,3)*Math.PI/3)*2.4;
  pigeon.position.x=flightOrigin.x+Math.sin(elapsed*1.3)*1.5;
  pigeon.position.z=flightOrigin.z;
  if(elapsed>4){flying=false;pigeon.position.copy(flightOrigin);}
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
