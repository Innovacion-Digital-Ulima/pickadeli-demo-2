"use strict";
import {sharedRequest} from "/sync.js";
const get=id=>document.getElementById(id);
const canvas=get("scene"), gl=canvas.getContext("webgl",{alpha:true,antialias:true});
const impactButtons=[...document.querySelectorAll("[data-state]")];
const viewpointButtons=[...document.querySelectorAll("[data-view]")];
const screen=get("screenOverlay"), statusText=get("monitorStatus"), stageTag=get("stageTag"), fields=get("fields");
const binPicker=get("bin"),skuPicker=get("sku"),markPicker=get("mark"),visibilityPicker=get("occlusion");
const controls=get("controls"),addButton=get("addItem"),removeButton=get("removeItem"),hoverButton=get("noCross");
const inventory=get("inventory");
const presets={
  perspective:{yaw:.49,pitch:.52,dist:2830,target:[115,864,10]},
  operator:{yaw:.008,pitch:.24,dist:2930,target:[91,856,10]},
  top:{yaw:0,pitch:1.565,dist:1390,target:[220,1060,100]},
  mouth:{yaw:.38,pitch:.83,dist:1540,target:[230,1100,130]}
};
let state="register", view="perspective", yaw=0, pitch=0, distance=0, target=presets.perspective.target;
let items=[], registered=new Map(), animation=null, lastEvent="";
let shared=null, activePlan=null, activeVersion=null, online=false, writing=false, refreshing=false;
const kg=new Intl.NumberFormat("es-PE",{minimumFractionDigits:3,maximumFractionDigits:3,useGrouping:false});
const weight=grams=>`${kg.format(grams/1000).replace(".",",")} kg`;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function showState(next) {
  state=next;
  updateReadout();
  showView(next==="register"?"mouth":"perspective");
}
function loadBin(){
  activePlan=shared?.state.plans.find(plan=>plan.id===shared.state.selected)??null;
  activeVersion=activePlan?.versions.at(-1)??null;
  const current=crateState(activeVersion,binPicker.value);
  items=current.items;
  registered=current.recognized;
}
function accept(data){
  if(!shared||data.revision>=shared.revision)shared=data;
  online=true;
  loadBin();
}
async function refresh(){
  if(refreshing||writing||animation)return;
  refreshing=true;
  try{
    const data=await sharedRequest();
    if(writing||animation||online&&data.revision===shared?.revision)return;
    accept(data);
    updateReadout();render();
  }catch{
    if(writing||animation)return;
    online=false;
    updateReadout();
  }finally{refreshing=false;}
}
function updateReadout(){
  const active=state==="register", recording=active&&Boolean(animation||writing);
  const bin=binPicker.value;
  const openPlan=Boolean(online&&activeVersion&&!activeVersion.closedAt);
  const manual=isManualCrate(activeVersion,bin);
  const catalogMatch=canScan(activeVersion,skuPicker.value);
  const count=active?number(registered.size):"00";
  const net=active?contentWeight(items):0;
  const unknown=items.filter(item=>!registered.has(item.ticket)).length;
  const present=new Set(items.map(item=>item.ticket));
  const unregisteredExit=[...registered.keys()].filter(ticket=>!present.has(ticket)).length;
  const groups=new Map();
  for(const sku of registered.values())groups.set(sku,(groups.get(sku)??0)+1);
  const pending=unknown+unregisteredExit;
  for(const button of impactButtons){
    button.setAttribute("aria-pressed",String(button.dataset.state===state));
    button.disabled=recording;
  }
  stageTag.lastChild.data=active?` ${bin} sobre la balanza`:" Puesto vacío";
  stageTag.classList.toggle("active",active);
  statusText.textContent=recording?"Leyendo":active&&pending?"Lectura pendiente":active?"En registro":"Disponible";
  statusText.classList.toggle("active",active&&!pending);
  statusText.classList.toggle("pending",active&&pending>0);
  get("screenId").querySelector("strong").textContent=active?bin:"—";
  get("productName").textContent=active?"Recepción":"Esperando jaba";
  get("productSub").textContent=active?"Lecturas de productos":"Colócala sobre la balanza.";
  get("count").textContent=count;
  get("netWeight").textContent=active?weight(net):"—";
  get("grossWeight").textContent=weight(active?tare+net:0);
  inventory.hidden=!active||(!groups.size&&!pending);
  inventory.replaceChildren();
  function row(label,value,alert=false){
    const line=document.createElement("div");
    if(alert)line.className="unread";
    const term=document.createElement("dt"), total=document.createElement("dd");
    term.textContent=label; total.textContent=number(value);
    line.append(term,total); inventory.append(line);
  }
  for(const [sku,quantity] of groups)row(products[sku].name,quantity);
  if(unknown)row("Bolsas sin lectura",unknown,true);
  if(unregisteredExit)row("Salidas sin lectura",unregisteredExit,true);
  const place=active&&!recording?hasSpace(skuPicker.value,items):null;
  const status=!online?"Sin conexión.":activeVersion?.closedAt?"Recepción cerrada.":manual?"Jaba registrada manualmente.":
    !catalogMatch&&openPlan?"Presentación fuera del plan.":recording?"Registrando…":openPlan&&!place?"La bolsa no cabe.":lastEvent;
  get("monitorCaption").textContent=active?status:"";
  const screenTitle=document.createElement("strong"), screenWeight=document.createElement("small");
  screenTitle.textContent=active?`${count} bolsas`:"LISTO";
  screenWeight.textContent=active?weight(net):"";
  screen.replaceChildren(screenTitle,screenWeight);
  controls.hidden=!active;
  get("stationNotice").hidden=!active||openPlan;
  const busy=!active||recording;
  const locked=busy||!openPlan||manual||!catalogMatch;
  binPicker.disabled=busy;
  skuPicker.disabled=busy;
  markPicker.disabled=busy;
  visibilityPicker.disabled=busy;
  hoverButton.disabled=locked;
  addButton.disabled=locked||!place;
  removeButton.disabled=locked||!removable(items,skuPicker.value,markPicker.value);
}

async function record(event){
  const {item,delta}=event;
  if(delta===0){
    pouches.release(item.ticket);
    lastEvent="La bolsa pasó por encima. Peso y conteo iguales.";
    return;
  }
  const source=observeMovement(event)!==delta?"sin-lectura":item.mark==="plain"?"sin-codigo":event.visibility==="top"?"oblicua":"ambas";
  writing=true;
  updateReadout();
  try{
    const wasRegistered=registered.has(item.ticket);
    accept(await sharedRequest("/api/movements",{method:"POST",body:JSON.stringify({
      id:crypto.randomUUID(),planId:event.planId,number:event.version,bin:event.bin,
      code:item.sku,mark:item.mark,ticket:item.ticket,delta,source
    })}));
    if(delta<0)pouches.release(item.ticket);
    lastEvent=source==="sin-lectura"?"Bolsa sin lectura. Peso actualizado.":source==="sin-codigo"?"Bolsa sin código. Peso actualizado.":
      delta<0&&!wasRegistered?"Salida sin entrada registrada.":`${products[item.sku].name} ${delta>0?"+1":"−1"}`;
  }catch(error){
    if(delta>0)pouches.release(item.ticket);
    if(error.shared)accept(error.shared);
    lastEvent=error.message;
  }finally{writing=false;}
}
function startMovement(delta){
  if(state!=="register"||animation||writing||!online||!activeVersion||activeVersion.closedAt||isManualCrate(activeVersion,binPicker.value))return;
  const sku=skuPicker.value, mark=markPicker.value;
  if(!canScan(activeVersion,sku))return;
  let item;
  if(delta<0)item=removable(items,sku,mark);
  else{
    const position=delta>0?hasSpace(sku,items):[219,basket.floor,100];
    if(position)item={sku,mark,position,ticket:"P"+crypto.randomUUID().replaceAll("-","").slice(0,12).toUpperCase()};
  }
  if(!item||!pouches)return;
  animation={item,delta,visibility:visibilityPicker.value,progress:0,planId:activePlan.id,version:activeVersion.number,bin:binPicker.value};
  const start=performance.now();
  updateReadout();
  async function tick(now){
    animation.progress=Math.min((now-start)/990,1);
    if(animation.progress<1){
      render();
      requestAnimationFrame(tick);
      return;
    }
    const event=animation;
    animation=null;
    await record(event);
    updateReadout();
    render();
  }
  requestAnimationFrame(tick);
}
function showView(next){
  view=next;
  for(const b of viewpointButtons)b.setAttribute("aria-pressed",String(b.dataset.view===next));
  if(presets[next])({yaw,pitch,dist:distance,target}=presets[next]);
  render();
}
function shader(kind,source) {
  const sh=gl.createShader(kind);
  gl.shaderSource(sh,source);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  return sh;
}
function setup(){
  const vertex=`
    attribute vec3 position, normal, color;
    uniform vec3 eye, right, up, back, offset;
    uniform vec2 lens;
    varying vec3 shade;
    void main() {
      vec3 delta=position+offset-eye;
      float d=-dot(delta,back);
      gl_Position=vec4(lens.x*dot(delta,right),lens.y*dot(delta,up),1.005*d-50.125,d);
      float diffuse=max(0.,dot(normal,normalize(vec3(.33,1.,.65))));
      float lamp=length(normal)<.1?1.:.63+.37*diffuse;
      shade=color*lamp;
    }`;
  const fragment=`precision mediump float;
    varying vec3 shade;
    void main(){gl_FragColor=vec4(shade,1.);}`;
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return {
    program,
    uniforms:Object.fromEntries(["eye","right","up","back","lens","offset"].map(key=>[key,gl.getUniformLocation(program,key)])),
    attributes:["position","normal","color"].map(key=>gl.getAttribLocation(program,key)),
    station:makeBuffer(station),overhead:makeBuffer(overhead),
    crates:Object.fromEntries(Object.entries(crateGeometry).map(([id,vertices])=>[id,makeBuffer(vertices)])),
    hand:makeBuffer(gloves),otherHand:makeBuffer(oppositeGlove),
    grid:makeBuffer(guides),idle:makeBuffer(stillFields),active:makeBuffer(liveFields)
  };
}
function makeBuffer(vertices){
  const handle=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,handle);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  return {handle,size:vertices.length/9};
}
const origin=[0,0,0];
function draw(buffer,mode,offset=origin){
  gl.uniform3fv(gpu.uniforms.offset,offset);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer.handle);
  gpu.attributes.forEach((attribute,index)=>{
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,36,index*12);
  });
  gl.drawArrays(mode,0,buffer.size);
}
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
function placeLabels(camera){
  for(const [id,position] of Object.entries(viewportAnchors)){
    const anchor=get(id);
    const shift=position.map((v,i)=>v-camera.eye[i]); 
    const depth=-dot(shift,camera.back);
    const x=.5+.5*dot(shift,camera.right)*camera.lens[0]/depth;
    const y=.5-.5*dot(shift,camera.up)*camera.lens[1]/depth;
    const screenHidden=id==="screenOverlay"&&(camera.back[2]<.32||pitch>.95);
    if(id==="screenOverlay"&&depth>25)anchor.style.fontSize=`${clamp(canvas.clientHeight*camera.lens[1]*33/(2*depth),4.5,14)}px`;
    anchor.hidden=depth<25||x<.025||x>.975||y<.035||y>.965||screenHidden||(id==="anchorA"&&view==="top");
    anchor.style.left=100*x+"%";
    anchor.style.top=100*y+"%";
  }
}
function render(){
  if(!gpu)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  const pixelW=Math.round(w*ratio),pixelH=Math.round(h*ratio);
  if(canvas.width!==pixelW||canvas.height!==pixelH){canvas.width=pixelW;canvas.height=pixelH;}
  const aspect=w/h,focal=2.24;
  const c=Math.cos(yaw),s=Math.sin(yaw),r=Math.cos(pitch),p=Math.sin(pitch);
  const back=[s*r,p,c*r],right=[c,0,-s],up=[-s*p,r,-c*p];
  const lens=[focal/aspect,focal];
  const radius=distance*Math.max(1,1.18/aspect),eye=back.map((n,i)=>target[i]+n*radius);
  const camera={eye,right,up,back,lens};
  gl.viewport(0,0,pixelW,pixelH);
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(gpu.program);
  for(const [key,value] of Object.entries(camera)){
    if(key==="lens")gl.uniform2fv(gpu.uniforms[key],value);
    else gl.uniform3fv(gpu.uniforms[key],value);
  }
  draw(gpu.station,gl.TRIANGLES);
  if(view!=="top")draw(gpu.overhead,gl.TRIANGLES);
  draw(gpu.grid,gl.LINES);
  if(state==="register"){
    draw(gpu.crates[binPicker.value],gl.TRIANGLES);
    const visible=items.filter(item=>item!==animation?.item).map(item=>({item,position:item.position}));
    if(animation)visible.push({item:animation.item,position:movementPosition(animation,animation.progress)});
    pouches.display(camera,visible);
    gl.useProgram(gpu.program);
    if(animation){
      const position=movementPosition(animation,animation.progress);
      if(animation.visibility!=="clear")draw(gpu.hand,gl.TRIANGLES,position);
      if(animation.visibility==="both")draw(gpu.otherHand,gl.TRIANGLES,[position[0]+74,position[1]-23,position[2]-33]);
    }
  }
  if(fields.checked)draw(state==="register"?gpu.active:gpu.idle,gl.LINES);
  placeLabels(camera);
}
function zoom(amount){
  distance=clamp(distance*amount,1150,4600);
  render();
}
let gpu,pouches;
binPicker.replaceChildren(...crateIds.map(bin=>new Option(bin,bin)));
skuPicker.replaceChildren(...Object.entries(products).map(([sku,product])=>new Option(`${product.name} · ${product.size}`,sku)));
markPicker.replaceChildren(...Object.entries(marks).map(([mark,label])=>new Option(label,mark)));
for(const b of impactButtons)b.addEventListener("click",()=>showState(b.dataset.state));
skuPicker.addEventListener("change",updateReadout);
markPicker.addEventListener("change",updateReadout);
binPicker.addEventListener("change",()=>{lastEvent="";loadBin();updateReadout();render();});
addButton.addEventListener("click",()=>startMovement(1));
removeButton.addEventListener("click",()=>startMovement(-1));
hoverButton.addEventListener("click",()=>startMovement(0));
try{if(gl){gpu=setup();pouches=pouchRenderer(gl);}}
catch(error){console.error(error);}
if(gpu&&pouches){
  let pointer=null;
  for(const b of viewpointButtons)b.addEventListener("click",()=>showView(b.dataset.view));
  fields.addEventListener("change",render);
  get("plus").addEventListener("click",()=>zoom(.86));
  get("minus").addEventListener("click",()=>zoom(1.16));
  canvas.addEventListener("pointerdown",event=>{
    if(event.button!==0||pointer)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event=>{
    if(pointer?.id!==event.pointerId)return;
    yaw+=(pointer.x-event.clientX)*.009;
    pitch=clamp(pitch+(event.clientY-pointer.y)*.009,.035,1.565);
    pointer.x=event.clientX;pointer.y=event.clientY;
    showView("free");
  });
  canvas.addEventListener("lostpointercapture",()=>{pointer=null;});
  canvas.addEventListener("wheel",event=>{event.preventDefault();zoom(event.deltaY<0?.91:1.1);},{passive:false});
  canvas.addEventListener("keydown",event=>{
    const movement={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[event.key];
    if(movement){
      event.preventDefault();
      yaw+=movement[0];
      pitch=clamp(pitch+movement[1],.035,1.565);
      showView("free");
    }else if(["-","+","="].includes(event.key)){
      event.preventDefault();
      zoom(event.key==="-"?1.16:.86);
    }
  });
  new ResizeObserver(render).observe(canvas);
  showView(view);
  updateReadout();
  refresh();
  setInterval(refresh,1400);
  window.addEventListener("focus",refresh);
}else{
  get("error").hidden=false;
  for(const element of [...viewpointButtons,...impactButtons,fields,get("plus"),get("minus"),addButton,removeButton,hoverButton])element.disabled=true;
}
