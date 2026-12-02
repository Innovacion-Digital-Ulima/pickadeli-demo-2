const syncHeaders={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const json=(data,status=200)=>Response.json(data,{status,headers:syncHeaders});
const maxPayload=300000;
const sessionCookie="__Host-pickadeli";
const sessionPattern=/^[0-9a-f]{32}$/;

function sessionOf(request){
  const pair=request.headers.get("Cookie")?.split(";").map(value=>value.trim())
    .find(value=>value.startsWith(sessionCookie+"="));
  const key=pair?.slice(sessionCookie.length+1);
  return sessionPattern.test(key??"")?key:null;
}

async function readWorkspace(db,key) {
  const row=await db.prepare("SELECT revision, payload FROM warehouse_sessions WHERE session_key = ?").bind(key).first();
  return row ? {revision:row.revision,state:JSON.parse(row.payload)} : {revision:0,state:freshState()};
}

async function commitWorkspace(db,key,revision,state) {
  const payload=JSON.stringify(state);
  if(payload.length>maxPayload)throw RangeError("El registro compartido alcanzó el tamaño máximo de la demo.");
  const result=revision===0?
    await db.prepare("INSERT OR IGNORE INTO warehouse_sessions (session_key, revision, payload) VALUES (?, 1, ?)").bind(key,payload).run():
    await db.prepare("UPDATE warehouse_sessions SET revision = revision + 1, payload = ? WHERE session_key = ? AND revision = ?").bind(payload,key,revision).run();
  return result.meta.changes===1;
}

async function bodyOf(request) {
  if(!request.headers.get("Content-Type")?.startsWith("application/json"))throw Error("Envía los datos en formato JSON.");
  const text=await request.text();
  if(text.length>maxPayload+1000)throw RangeError("La solicitud supera el tamaño admitido.");
  return JSON.parse(text);
}

function validateWorkspace({revision,state}) {
  if(!Number.isSafeInteger(revision)||revision<0||!Array.isArray(state?.plans)||state.plans.length>100)throw Error("El registro recibido no es válido.");
  const ids=new Set();
  for(const plan of state.plans){
    if(typeof plan.id!=="string"||!plan.id||ids.has(plan.id)||typeof plan.code!=="string"||!plan.code||!Array.isArray(plan.versions)||(!plan.draft&&!plan.versions.length))throw Error("Hay una orden incompleta.");
    ids.add(plan.id);
    if(plan.draft)validateDraft(plan.draft);
    for(const [index,version] of plan.versions.entries()){
      if(version.number!==index+1||!version.publishedAt||!version.decisions||typeof version.decisions!=="object")throw Error("Hay un plan publicado incompleto.");
      validateDraft(version);
    }
  }
  if(state.plans.length?!ids.has(state.selected):state.selected!==null)throw Error("Selecciona una orden válida.");
}

function preserveConfirmedMovement(current,next){
  for(const oldPlan of current.plans){
    const revised=next.plans.find(plan=>plan.id===oldPlan.id);
    if(!revised||revised.versions.length<oldPlan.versions.length)throw Error("La actualización debe conservar los planes registrados.");
    for(const [index,oldVersion] of oldPlan.versions.entries()){
      const target=revised.versions[index];
      if(JSON.stringify(target.events??[])!==JSON.stringify(oldVersion.events??[]))throw Error("Los movimientos de la estación se actualizan desde la recepción compartida.");
      const scannedBins=new Set((oldVersion.events??[]).map(event=>event.bin));
      const cameraCounts=version=>(version.binCounts??[]).filter(row=>scannedBins.has(row.bin));
      if(JSON.stringify(cameraCounts(target))!==JSON.stringify(cameraCounts(oldVersion)))throw Error("Usa otra jaba para el registro manual.");
      if(oldVersion.closedAt&&(target.closedAt!==oldVersion.closedAt||JSON.stringify(target.binCounts??[])!==JSON.stringify(oldVersion.binCounts??[])))throw Error("El conteo de una recepción cerrada se conserva.");
    }
  }
  for(const plan of next.plans){
    const previous=current.plans.find(item=>item.id===plan.id)?.versions.length??0;
    if(plan.versions.slice(previous).some(version=>version.events?.length))throw Error("El plan debe empezar con la estación vacía.");
  }
}

async function saveWorkspace(request,db,key){
  const incoming=await bodyOf(request);
  validateWorkspace(incoming);
  const current=await readWorkspace(db,key);
  if(current.revision===incoming.revision){
    preserveConfirmedMovement(current.state,incoming.state);
    if(await commitWorkspace(db,key,incoming.revision,incoming.state))return json({revision:incoming.revision+1,state:incoming.state});
  }
  return json({error:"La recepción cambió en otra ventana. Se mostraron los datos más recientes.",current:await readWorkspace(db,key)},409);
}

async function stationMovement(request,db,key) {
  const event=await bodyOf(request);
  if(!event||typeof event.id!=="string"||!/^[0-9a-f-]{36}$/i.test(event.id)||
    ![1,-1].includes(event.delta)||!crateIds.includes(event.bin)||!/^P[0-9A-F]{12}$/.test(event.ticket)||
    typeof event.planId!=="string"||!Number.isInteger(event.number)||
    !Object.hasOwn(products,event.code)||!Object.hasOwn(marks,event.mark)||
    !["ambas","oblicua","sin-lectura","sin-codigo"].includes(event.source)||
    (readSource(event.source)&&event.mark==="plain")||(event.source==="sin-codigo"&&event.mark!=="plain"))throw Error("Movimiento de estación no válido.");
  for(let attempt=0;attempt<5;attempt++){
    const shared=await readWorkspace(db,key);
    const plan=shared.state.plans.find(item=>item.id===event.planId);
    const version=plan?.versions.at(-1);
    const duplicate=plan?.versions.some(v=>v.events?.some(item=>item.id===event.id));
    if(duplicate)return json(shared);
    if(!version||version.number!==event.number||version.closedAt||shared.state.selected!==event.planId)
      return json({error:"La orden de esta jaba ya no admite movimientos. Revisa el plan activo.",current:shared},409);
    if(!canScan(version,event.code))throw Error("Revisa el código, presentación y unidad del producto en el plan.");
    if(isManualCrate(version,event.bin))throw Error("Esta jaba se registró manualmente. Elige otra.");
    const {items,recognized}=crateState(version,event.bin);
    let position;
    if(event.delta===1){
      if(version.events?.some(row=>row.ticket===event.ticket))throw Error("Esta bolsa ya se registró.");
      position=hasSpace(event.code,items);
      if(!position)throw Error("La bolsa no cabe en esta jaba.");
    }else{
      const item=removable(items,event.code,event.mark);
      if(item?.ticket!==event.ticket)return json({error:"La ubicación de la bolsa cambió. Se actualizó la jaba.",current:shared},409);
      position=item.position;
    }
    if(readSource(event.source)&&(event.delta===1||recognized.has(event.ticket))){
      const received=[...recognized.values()].filter(code=>code===event.code).length;
      saveBinCount(version,{code:event.code,bin:event.bin,count:received+event.delta});
    }
    version.events??=[];
    const {id,bin,code,ticket,mark,delta,source}=event;
    version.events.push({id,bin,code,ticket,mark,delta,position,source,at:new Date().toISOString()});
    if(await commitWorkspace(db,key,shared.revision,shared.state))return json({revision:shared.revision+1,state:shared.state});
  }
  return json({error:"Hay actualizaciones simultáneas. Reintenta el movimiento."},409);
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const session=sessionOf(request);
    if(url.pathname.startsWith("/api/")){
      try{
        if(!env.DB)throw TypeError("DB binding unavailable");
        if(request.method!=="GET"&&request.headers.get("Origin")&&request.headers.get("Origin")!==url.origin)
          return json({error:"La solicitud no proviene de esta aplicación."},403);
        if(!session)return json({error:"Vuelve a abrir la página para iniciar el registro."},428);
        if(url.pathname==="/api/state"&&request.method==="GET")return json(await readWorkspace(env.DB,session));
        if(url.pathname==="/api/state"&&request.method==="PUT")return await saveWorkspace(request,env.DB,session);
        if(url.pathname==="/api/movements"&&request.method==="POST")return await stationMovement(request,env.DB,session);
        return json({error:"Ruta no disponible."},404);
      }catch(error){
        if(error instanceof RangeError)return json({error:error.message},413);
        const inputError=error instanceof SyntaxError||error.name==="Error"&&!/D1_|SQLITE|warehouse_sess/i.test(error.message);
        if(inputError)return json({error:error instanceof SyntaxError?"El registro JSON es inválido.":error.message},400);
        console.error("Recepción compartida:",error.message);
        return json({error:"El registro compartido no está disponible en este momento."},503);
      }
    }
    const pathname=url.pathname.replace(/\/$/,"")||"/";
    const item=Object.hasOwn(embeddedAssets,pathname)?embeddedAssets[pathname]:null;
    if(!item)return new Response("Página no encontrada",{status:404,headers:syncHeaders});
    if(!["HEAD","GET"].includes(request.method))return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
    const headers={...syncHeaders,"Content-Type":item.type};
    if(!session&&request.method==="GET"&&item.type.startsWith("text/html")){
      const key=crypto.randomUUID().replaceAll("-","");
      headers["Set-Cookie"]=`${sessionCookie}=${key}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000`;
    }
    return new Response(request.method==="HEAD"?null:item.body,{headers});
  }
};
