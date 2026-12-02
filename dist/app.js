import { acceptShortageAction, canEditPlan, codeKey, currentDay, decisionActions, draftFromMatrix, draftFromVersion, freshState, hasBinCounts, normalize, pendingReadings, planRows, quantityStep, reductionLimit, reportRows, rescheduleAction, saveBinCount, templateColumns, validateDraft, validateShortageDecision } from "./model.js";
import { downloadWorkbook, readPlanFile } from "./spreadsheet.js";
import { examplePlan } from "./catalog.js";
import { sharedRequest } from "./sync.js";

const paths={
  plus:'<path d="M12 5v14M5 12h14"/>', upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  download:'<path d="M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  check:'<path d="M5 12l4 4L19 6"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  edit:'<path d="M5 16v3h3L19 8l-3-3L5 16zm9-9 3 3"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  calendar:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16"/>',
  inbox:'<path d="m3 13 3-8h12l3 8v6H3zm0 0h5l2 3h4l2-3h5"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  camera:'<rect x="3" y="6" width="14" height="12" rx="2"/><path d="m17 10 4-3v10l-4-3"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>'
};
const icon=name=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+"</svg>";
const html=text=>String(text??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
const $=selector=>document.querySelector(selector);
const values=new Intl.NumberFormat("es-PE",{maximumFractionDigits:3});
const displayDate=new Intl.DateTimeFormat("es-PE",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"});
const moment=new Intl.DateTimeFormat("es-PE",{dateStyle:"short",timeStyle:"short",timeZone:"America/Lima"});
const asDay=day=>displayDate.format(new Date(day+"T12:00:00Z"));
const number=n=>values.format(n);
const deltaText=n=>n===null?"—":n===0?"0":(n>0?"+":"−")+number(Math.abs(n));
const needsReview=row=>!row.decision||row.decision.action===rescheduleAction;
const canCloseReceipt=version=>hasBinCounts(version)||Boolean(version?.reductions?.length&&planRows(version).every(row=>row.planned===0));
const owner="Encargado";
const sections={receipt:"",planning:"plan",coordination:"coordinacion"};
let state=freshState(), filter="all", query="", toastTimer;
let section=Object.keys(sections).find(key=>sections[key]===new URL(location.href).searchParams.get("vista"))??"receipt";
let focusedCode="", editingDecision=false, viewedPlan=null;
const dialog=$("#dialog");

let revision=null, confirmed=state, online=false, saving=false, refreshing=false;
function acceptShared(data){
  const before=current();
  revision=data.revision;confirmed=data.state;state=structuredClone(confirmed);online=true;
  if(!state.plans.length)viewedPlan=null;
  const after=current();
  if(before.plan?.id!==after.plan?.id||before.version?.number!==after.version?.number||before.isDraft!==after.isDraft)clearTableContext();
}
async function refreshShared(){
  if(refreshing||saving||dialog.open||$("#decisionForm")?.contains(document.activeElement))return;
  refreshing=true;
  try{
    const data=await sharedRequest();
    if(saving||dialog.open||data.revision<(revision??0))return;
    if(data.revision!==revision||!online){acceptShared(data);render();}
  }catch(error){
    if(error.shared){acceptShared(error.shared);render();}
    else if(online||revision===null){online=false;render();}
  }finally{refreshing=false;}
}
async function saveState(path="/api/state",{method="PUT",body={revision,state}}={}){
  if(saving)return false;
  saving=true;
  try{
    const data=await sharedRequest(path,{method,body:JSON.stringify(body)});
    acceptShared(data);
    return true;
  }catch(error){
    if(error.shared)acceptShared(error.shared);
    else state=structuredClone(confirmed);
    toast(error.message);
    return false;
  }finally{saving=false;}
}
function current(){
  const planning=section==="planning";
  const chosen=section==="receipt"?state.selected:viewedPlan??(planning?state.planning??state.selected:state.selected);
  const visible=planning?state.plans:state.plans.filter(plan=>plan.versions.length>0);
  const plan=visible.find(plan=>plan.id===chosen)??visible.find(plan=>plan.id===state.selected)??visible.at(-1);
  if(!plan)return {plan:null,version:null,isDraft:false};
  const published=plan.versions.at(-1);
  if(planning&&plan.draft&&canEditPlan(published)){
    return {plan,version:{...plan.draft,number:null,closedAt:null,decisions:{}},isDraft:true};
  }
  return {plan,version:published,isDraft:false};
}
async function selectPlan(id){
  const plan=state.plans.find(plan=>plan.id===id);
  if(saving||!online||!plan)return;
  if(section!=="receipt"){
    changeSection(section,id);
    return;
  }
  if(!plan.versions.length)return;
  state.selected=id;
  clearTableContext();
  await saveState();
  render();
}
function toast(message){
  const box=$("#toast");
  box.textContent=message;box.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{box.hidden=true;},4000);
}
function action(label,name,{glyph="",tone="",item="",disabled=false}={}){
  return '<button type="button" class="button '+tone+'" data-action="'+name+'"'+(item?' data-item="'+html(item)+'"':"")+(disabled?" disabled":"")+'>'+
    (glyph?icon(glyph):"")+html(label)+'</button>';
}
function stat(label,count,warn=false){
  return '<span class="metric'+(warn?' warn':'')+'"><strong>'+count+'</strong><span>'+label+'</span></span>';
}
function makeTag(label,tone=""){return '<span class="tag '+tone+'">'+html(label)+'</span>';}
function clearTableContext(){
  query="";filter="all";focusedCode="";editingDecision=false;
}
function changeSection(next,planId=null){
  if(next===section&&planId===viewedPlan)return;
  section=next;
  viewedPlan=planId;
  history.replaceState(null,"",sections[next]?"/?vista="+sections[next]:"/");
  clearTableContext();
  render();
}
function render(){
  const {plan,version,isDraft}=current();
  const isReceipt=section!=="planning",coordination=section==="coordination";
  const reset=$("#resetDemo");
  reset.hidden=!state.plans.length;
  reset.disabled=!online;
  for(const button of document.querySelectorAll("[data-section]")){
    if(button.dataset.section===section)button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }
  $("#activeDate").textContent=asDay(version?.date??currentDay()).replace(/^./u,c=>c.toUpperCase());
  $("#pageTitle").textContent=coordination?"Coordinación":isReceipt?"Recepción":"Plan de producción";
  $("#orderLine").hidden=!plan;
  $("#inspection").hidden=!isReceipt||!plan;
  $("#workArea").classList.toggle("one-pane",!isReceipt||!plan);
  if(!plan){
    const hasDrafts=state.plans.length>0;
    const nextStep=hasDrafts?action("Ir a Plan de producción","plan-page",{glyph:"calendar",tone:"lime"}):
      action("Usar plan de ejemplo","load-example",{glyph:"plus",tone:"lime"})+action("Importar Excel","import",{glyph:"upload"});
    $("#pageActions").replaceChildren();
    $("#registerUtility").replaceChildren();
    $("#boardMeta").hidden=true;
    $("#boardTitle").textContent=revision===null&&!online?"Conectando":hasDrafts?"Sin plan publicado":"Sin plan de producción";
    $("#workspace").innerHTML='<div class="start-panel"><span class="start-icon">'+icon("file")+'</span>'+
      '<p>'+(online?(hasDrafts?"Publica el plan para empezar la recepción y el seguimiento.":"Carga un plan para empezar."):"Esperando conexión.")+'</p>'+
      (online?'<div class="start-actions">'+nextStep+'</div>':"")+'</div>';
    return;
  }
  const rows=planRows(version);
  const gaps=rows.filter(row=>row.delta!==null&&row.delta!==0);
  const undecided=gaps.filter(needsReview).length;
  const canCount=isReceipt&&!coordination&&!isDraft&&!version.closedAt;
  const canEdit=canEditPlan(plan.versions.at(-1));
  $("#pageActions").innerHTML=isReceipt
    ?action("Ver plan","plan-page",{glyph:"calendar"})+
      (version.closedAt?action("Exportar a Excel","report",{glyph:"download",tone:"solid"}):
        canCount?'<a href="/estacion" class="button lime">'+icon("camera")+'Abrir estación</a>'+action("Conteo manual","count",{glyph:"plus"}):"")
    :action("Importar Excel","import",{glyph:"upload",tone:"lime"});
  $("#overview").innerHTML=isReceipt&&version.closedAt
    ?stat("productos recibidos",rows.filter(row=>row.received>0).length)+stat("con diferencias",gaps.length)+stat("por resolver",undecided,undecided>0)
    :stat("productos planificados",rows.length)+(isReceipt?stat("con conteo",rows.filter(row=>row.received!==null).length):"")+
     (isReceipt&&pendingReadings(version)?stat("lecturas pendientes",pendingReadings(version),true):"");
  const choices=isReceipt?state.plans.filter(item=>item.versions.length>0):state.plans;
  const planControl=choices.length===1?'<strong class="plan-code">'+html(plan.code)+'</strong>':
    '<select id="choosePlan" aria-label="Elegir plan">'+choices.map(item=>{
      const published=item.versions.at(-1);
      const choice=!isReceipt&&canEditPlan(published)?item.draft??published:published;
      return '<option value="'+html(item.id)+'"'+(item.id===plan.id?" selected":"")+'>'+html(item.code+" · "+choice.date)+'</option>';
    }).join("")+'</select>';
  $("#planMeta").innerHTML=planControl+
    (isDraft?makeTag("Borrador"):version.closedAt?makeTag("Recepción cerrada","green"):makeTag("Recepción abierta","blue"))+
    (!online?makeTag("Sin conexión","warn"):"");
  $("#boardTitle").textContent=coordination?(version.closedAt?"Diferencias y decisiones":"Seguimiento de recepción"):isReceipt?"Recepción del plan":"Productos del plan";
  $("#boardMeta").textContent=version.closedAt&&isReceipt?"Cierre registrado el "+moment.format(new Date(version.closedAt)):
    !isReceipt&&plan.draft&&!isDraft?"La recepción ya tiene registros. Se muestra la última publicación.":"";
  $("#boardMeta").hidden=!$("#boardMeta").textContent;
  $("#registerUtility").innerHTML=isReceipt
    ?'<label class="find">'+icon("search")+'<input id="searchRows" type="search" aria-label="Buscar producto" placeholder="Buscar producto" value="'+html(query)+'"></label>'+
      (canCount&&canCloseReceipt(version)?action("Cerrar recepción","close-receipt",{glyph:"check",tone:"compact"}):"")
    :(canEdit?action("Editar plan","edit",{glyph:"edit",tone:"compact"}):"")+
      (isDraft&&canEdit?action("Publicar plan","publish",{glyph:"check",tone:"compact solid"}):"");
  const toolMarkup=isReceipt&&version.closedAt?('<div class="filters" role="group" aria-label="Filtrar productos">'+
    [["all","Todos"],["difference","Con diferencias"],["decision","Por resolver"]].map(([key,label])=>'<button class="filter" type="button" data-filter="'+key+'" aria-pressed="'+(key===filter)+'">'+label+'</button>').join("")+
    '</div>'):"";
  $("#workspace").innerHTML=toolMarkup+'<div id="tableContent"></div>';
  renderTable();
}

function renderTable(){
  const {plan,version,isDraft}=current();
  if(!plan)return;
  const isReceipt=section!=="planning";
  const rows=planRows(version);
  const term=normalize(query);
  const visible=rows.filter(row=>{
    const mismatch=row.delta!==null&&row.delta!==0;
    return (!term||normalize(row.code+" "+row.name+" "+row.presentation).includes(term))&&
      (filter==="all"||(mismatch&&(filter==="difference"||needsReview(row))));
  });
  const nextCode=visible.some(row=>row.code===focusedCode)?focusedCode:(
    visible.find(row=>row.delta!==null&&row.delta!==0&&needsReview(row))??visible[0]
  )?.code??"";
  if(nextCode!==focusedCode)editingDecision=false;
  focusedCode=nextCode;
  const headers=isReceipt?["Producto","Planificado","Recibido","Diferencia"]:["Producto","Código","Unidad","Plan vigente"];
  const rowsMarkup=visible.map(row=>{
    const product='<strong>'+html(row.name)+'</strong><small>'+html(row.presentation+(isReceipt?" · "+row.unit:""))+'</small>';
    const baseline=row.reduced?'<small class="plan-original">Original '+number(row.originalPlanned)+'</small>':"";
    if(!isReceipt){
      const reduction=!isDraft&&!version.closedAt&&reductionLimit(row)>0?
        action("Reducir cantidad","reduce-plan",{tone:"compact",item:row.code,disabled:!online}):"";
      return '<tr><td><div class="row-product">'+product+'</div></td><td>'+html(row.code)+'</td><td>'+
        html(row.unit)+'</td><td class="number plan-quantity">'+number(row.planned)+baseline+reduction+'</td></tr>';
    }
    const selected=row.code===focusedCode;
    const deltaClass=row.delta===null||row.delta===0?"subtle":row.delta>0?"delta positive":"delta negative";
    const decisionLabel=row.decision?'<span class="sr-only"> · Decisión registrada</span>':"";
    return '<tr data-product="'+html(row.code)+'"'+(selected?' class="selected"':"")+'><td><button type="button" class="row-product" data-action="inspect" data-item="'+html(row.code)+
      '" aria-pressed="'+selected+'">'+product+decisionLabel+'</button></td><td class="number">'+number(row.planned)+baseline+'</td>'+
      '<td class="number">'+(row.received===null?'<span class="subtle">—</span>':number(row.received))+'</td>'+
      '<td class="number"><span class="'+deltaClass+'">'+deltaText(row.delta)+'</span></td></tr>';
  }).join("");
  $("#tableContent").innerHTML=
    '<div class="table-scroll" tabindex="0" aria-label="Tabla de la orden '+html(plan.code)+'"><table class="grid-table"><caption>Productos de la orden '+html(plan.code)+
    '</caption><thead><tr>'+headers.map((label,i)=>'<th scope="col"'+((isReceipt&&i>0)||i===3?' class="number"':"")+'>'
      +label+'</th>').join("")+'</tr></thead>'+
    '<tbody>'+(rowsMarkup||'<tr><td colspan="'+headers.length+'" class="empty">No hay productos con esos filtros.</td></tr>')+'</tbody></table></div>'+
    '<div class="table-foot"><span>'+(visible.length===rows.length?rows.length:visible.length+' de '+rows.length)+' productos</span>'+
    (isReceipt&&!version.closedAt?'<span>Las diferencias se calculan al cerrar la recepción.</span>':"")+'</div>';
  if(isReceipt)renderInspection(rows.find(row=>row.code===focusedCode));
}

function open(title,body,{description="",wide=false}={}){
  dialog.classList.toggle("wide",wide);
  dialog.innerHTML='<div class="modal-head"><div><h2 id="dialogTitle">'+html(title)+'</h2>'+
    (description?'<p>'+html(description)+'</p>':"")+'</div><button class="close" type="button" data-action="close" aria-label="Cerrar">'+icon("close")+'</button></div>'+
    '<div class="modal-body">'+body+'</div>';
  if(!dialog.open)dialog.showModal();
}
function notifyError(container,message){
  const item=container.querySelector(".inline-error");
  item.textContent=message;
  item.hidden=false;
}
const errorMarkup='<p class="inline-error" role="alert" hidden></p>';
const submit=(label,extra="")=>'<button type="submit" class="button solid" '+extra+'>'+html(label)+'</button>';
const textField=(label,name,value,attrs="")=>'<label class="field">'+label+'<input name="'+name+'" value="'+html(value)+'" '+attrs+'></label>';
function productInputs(row){
  const controls=[["code","Código"],["name","Producto"],["presentation","Presentación"],["unit","Unidad"],["planned","Cantidad"]];
  return '<div class="edit-row" data-line>'+controls.map(([key,label])=>
    '<input name="'+key+'" aria-label="'+label+'" placeholder="'+label+'" required value="'+html(row[key])+'" '+
    (key==="planned"?'type="number" min="0" step="any"':'type="text" maxlength="110"')+'>').join("")+
    '<button class="close" type="button" data-action="remove-line" aria-label="Quitar fila">'+icon("close")+'</button></div>';
}
function planEditor(existing){
  if(!existing)return;
  const latest=existing.versions.at(-1);
  if(!canEditPlan(latest))return;
  const working=existing.draft??draftFromVersion(latest);
  open("Editar plan de producción",
    '<form id="planEditor"><div class="field-grid">'+textField("Fecha de producción","date",working.date,'type="date" required')+
    textField("Orden","order",existing.code,'readonly')+'</div>'+
    '<div class="edit-lines"><div class="edit-row edit-labels"><span>Código</span><span>Producto</span><span>Presentación</span><span>Unidad</span><span>Cantidad</span></div>'+
    '<div id="editProducts">'+working.lines.map(productInputs).join("")+'</div></div>'+errorMarkup+
    '<div class="modal-actions">'+action("Agregar producto","add-line",{glyph:"plus"})+'<div class="right">'+action("Cancelar","close")+submit("Guardar borrador")+'</div></div></form>',
    {wide:true});
  $("#planEditor").addEventListener("submit",async event=>{
    event.preventDefault();
    if(saving)return;
    const form=event.currentTarget;
    const draft={date:form.elements.date.value,lines:[...form.querySelectorAll("[data-line]")].map(line=>
      Object.fromEntries([...line.querySelectorAll("input")].map(input=>[input.name,input.name==="planned"?(input.value===""?NaN:Number(input.value)):input.value.trim()]))
    )};
    try{
      validateDraft(draft);
      await saveDraft(draft,form.elements.order.value.trim(),existing);
    }catch(error){notifyError(form,error.message);}
  });
}
async function saveDraft(draft,order,existing=null){
  const base="OP-"+draft.date.slice(5).replace("-","");
  if(!order){
    order=base;
    for(let index=2;state.plans.some(plan=>codeKey(plan.code)===codeKey(order));index++)order=base+"-"+index;
  }
  if(!codeKey(order))throw Error("Indica un identificador de orden válido.");
  if(!existing&&state.plans.some(p=>codeKey(p.code)===codeKey(order)))throw Error("Ya existe la orden "+order+". Puedes editarla desde su plan.");
  const plan=existing??{id:crypto.randomUUID(),code:order,versions:[]};
  plan.draft=draft;
  if(!existing)state.plans.push(plan);
  state.planning=plan.id;
  const saved=await saveState();
  dialog.close();
  if(saved){changeSection("planning",plan.id);toast("Borrador guardado.");}
  render();
}
function importDialog(){
  open("Importar plan de producción",
    '<form id="importForm"><label class="field import-block">Archivo del plan<input name="spreadsheet" type="file" accept=".xlsx,.csv" required></label>'+
    '<p class="help">Carga una orden por archivo con fecha, código de ítem, producto, presentación, unidad y cantidad planificada.</p>'+
    '<div class="sample-link">'+action("Descargar plantilla","template",{glyph:"download"})+
    action("Plan de ejemplo para 3D","example",{glyph:"download"})+'</div>'+errorMarkup+
    '<div class="modal-actions"><div class="right">'+action("Cancelar","close")+submit("Cargar como borrador")+'</div></div></form>');
  $("#importForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget, button=form.querySelector('button[type="submit"]');
    button.disabled=true;
    button.textContent="Leyendo archivo…";
    try{
      const matrices=await readPlanFile(form.elements.spreadsheet.files[0]);
      let error=Error("No se encontró una hoja de plan válida.");
      for(const matrix of matrices){
        let result;
        try{result=draftFromMatrix(matrix);}
        catch(sheetError){error=sheetError;continue;}
        if(form.isConnected&&dialog.open)await saveDraft(result.draft,result.order);
        return;
      }
      throw error;
    }catch(failure){notifyError(form,failure.message);}
    finally{button.disabled=false;button.textContent="Cargar como borrador";}
  });
}
function publish(){
  const {plan,isDraft}=current();
  if(!isDraft)return;
  open("Publicar "+plan.code,
    '<p class="muted-text">Productos en el plan: '+plan.draft.lines.length+'</p>'+
    '<div class="modal-actions"><div class="right">'+action("Volver","close")+action("Confirmar publicación","confirm-publish",{glyph:"check",tone:"solid"})+'</div></div>');
}
async function confirmPublish(){
  const {plan,isDraft}=current();
  if(!isDraft||saving||!canEditPlan(plan.versions.at(-1)))return;
  validateDraft(plan.draft);
  plan.versions.push({...plan.draft,number:plan.versions.length+1,publishedAt:new Date().toISOString(),closedAt:null,binCounts:[],decisions:{}});
  plan.draft=null;
  state.selected=plan.id;
  state.planning=plan.id;
  const saved=await saveState();
  dialog.close();
  if(saved){changeSection("receipt");toast("Plan publicado para Recepción y Coordinación.");}
  else render();
}
function reductionDialog(code){
  const {plan,version,isDraft}=current();
  if(!online||!version||isDraft||version.closedAt)return;
  const row=planRows(version).find(item=>item.code===code);
  if(!row||!reductionLimit(row))return;
  const limit=reductionLimit(row), step=quantityStep(row.unit);
  open("Reducir cantidad",'<form id="reductionForm"><p class="help">Plan vigente '+number(row.planned)+
    ' · Recibido '+number(row.received??0)+' · Máximo a reducir '+number(limit)+'</p>'+
    textField("Cantidad a reducir","quantity","",'type="number" inputmode="decimal" min="'+step+'" max="'+limit+'" step="'+step+'" required')+
    '<p class="help">Confirma con Producción cuánto queda por fabricar.</p>'+
    '<label class="field">Motivo<textarea name="reason" required maxlength="600"></textarea></label>'+errorMarkup+
    '<div class="modal-actions"><div class="right">'+action("Cancelar","close")+submit("Guardar reducción")+'</div></div></form>',{description:row.name+" · "+row.unit});
  $("#reductionForm").addEventListener("submit",async event=>{
    event.preventDefault();
    if(saving)return;
    const form=event.currentTarget;
    const reason=form.elements.reason.value.trim();
    if(!reason){notifyError(form,"Indica el motivo de la reducción.");return;}
    const saved=await saveState("/api/reductions",{method:"POST",body:{revision,planId:plan.id,number:version.number,code,quantity:form.elements.quantity.valueAsNumber,reason}});
    dialog.close();render();
    if(saved)toast("Cantidad del plan reducida.");
  });
}
function binDialog(){
  const {version,isDraft}=current();
  if(!version||isDraft||version.closedAt)return;
  const products=version.lines.map(row=>'<option value="'+html(row.code)+'"'+(row.code===focusedCode?" selected":"")+'>'+
    html(row.name+" · "+row.presentation)+'</option>').join("");
  open("Registrar conteo",
    '<form id="binForm"><div class="field-grid"><label class="field field-full">Producto<select name="product">'+products+'</select></label>'+
    textField("Jaba","bin","",'placeholder="J-024" maxlength="25" required')+
    textField("Cantidad en la jaba","count","",'type="number" inputmode="decimal" min="0" max="1000000" step="any" required')+
    '</div><p class="help count-help" id="countHelp"></p>'+errorMarkup+
    '<div class="modal-actions"><div class="right">'+action("Cancelar","close")+submit("Guardar conteo")+'</div></div></form>');
  const form=$("#binForm");
  const showPrevious=()=>{
    const selected=version.lines.find(row=>row.code===form.elements.product.value);
    const known=(version.binCounts??[]).find(row=>row.bin===form.elements.bin.value.trim().toUpperCase()&&row.code===codeKey(selected.code));
    $("#countHelp").textContent=known?
      "Conteo actual de esta jaba: "+number(known.count)+" "+units(selected.unit,known.count)+". Ingresa la cantidad que tiene ahora.":
      "Unidad de registro: "+selected.unit+".";
  };
  form.elements.bin.addEventListener("input",showPrevious);
  form.elements.product.addEventListener("change",showPrevious);
  showPrevious();
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(saving||current().version!==version||form.elements.count.value==="")return;
    try {
      if(version.events?.some(item=>item.bin===form.elements.bin.value.trim().toUpperCase()))throw Error("Usa otra jaba para el registro manual.");
      saveBinCount(version,{bin:form.elements.bin.value,code:form.elements.product.value,count:form.elements.count.valueAsNumber});
    }catch(error){notifyError(form,error.message);return;}
    focusedCode=form.elements.product.value;
    filter="all";query="";
    const saved=await saveState();
    dialog.close();render();
    if(saved)toast("Conteo guardado.");
  });
}
function closeReceipt(){
  const {plan,version,isDraft}=current();
  if(!plan||isDraft||version.closedAt||!canCloseReceipt(version))return;
  const missing=planRows(version).filter(row=>row.received===null&&row.planned>0).length;
  const message=missing===1?"Un producto sin conteo quedará con recepción en cero.":
    missing>1?missing+" productos sin conteo quedarán con recepción en cero.":"Se calcularán las diferencias frente al plan de producción.";
  open("Cerrar recepción de "+plan.code,
    '<p class="muted-text">'+html(message)+(pendingReadings(version)?" Hay lecturas pendientes.":"")+'</p><div class="modal-actions"><div class="right">'+action("Volver","close")+
    action("Confirmar cierre","confirm-close",{glyph:"check",tone:"solid"})+'</div></div>');
}
async function confirmClose(){
  const {version,isDraft}=current();
  if(saving||!version||isDraft||version.closedAt||!canCloseReceipt(version))return;
  version.closedAt=new Date().toISOString();
  focusedCode="";filter="all";query="";
  const saved=await saveState();
  dialog.close();render();
  if(saved){changeSection("coordination");toast("Recepción cerrada.");}
}
function inspect(code){
  if(focusedCode!==code)editingDecision=false;
  focusedCode=code;renderTable();
  if(matchMedia("(max-width: 700px)").matches){
    const panel=$("#inspection");
    panel.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    panel.focus({preventScroll:true});
    return;
  }
  [...document.querySelectorAll('[data-action="inspect"]')].find(button=>button.dataset.item===code)?.focus();
}
function units(unit,count){
  if(Math.abs(count)===1)return unit;
  return ({bolsa:"bolsas",unidad:"unidades",paquete:"paquetes",porción:"porciones"})[unit.toLowerCase()]??unit;
}
function decisionForm(row){
  const selected=row.decision?.action==="Incluir en el siguiente plan"?rescheduleAction:row.decision?.action;
  const step=quantityStep(row.unit);
  const schedule=row.delta<0?'<fieldset class="reschedule-fields" data-reschedule hidden disabled>'+
    textField("Cantidad a reprogramar","quantity",row.decision?.quantity??-row.delta,'type="number" inputmode="decimal" min="'+step+'" max="'+(-row.delta)+'" step="'+step+'" required')+
    textField("Fecha tentativa","date",row.decision?.date,'type="date" required')+
    '<p class="help">El saldo queda pendiente de confirmar con la tienda y el stock disponible.</p></fieldset>':"";
  return '<form id="decisionForm"><label class="field">Acción<select name="action" required>'+
    '<option value="">Seleccionar una acción</option>'+decisionActions(row).map(item=>'<option value="'+html(item)+'"'+(selected===item?" selected":"")+'>'+html(item)+'</option>').join("")+
    '</select></label>'+schedule+'<label class="field">Motivo<textarea name="reason" required maxlength="600">'+
    html(row.decision?.reason)+'</textarea></label>'+errorMarkup+submit("Guardar decisión")+'</form>';
}
function renderInspection(row){
  const panel=$("#inspection");
  panel.tabIndex=-1;
  if(!row){
    panel.innerHTML='<div class="quiet-panel"><h2>Detalle de recepción</h2><p>Selecciona un producto para consultar su recepción.</p></div>';
    return;
  }
  const {version}=current();
  const rescheduled=row.decision?.action===rescheduleAction;
  const badge=!version.closedAt?(row.received===null?makeTag("Sin conteo","blue"):makeTag("Conteo registrado","green")):
    rescheduled?makeTag("Reprogramación pendiente","warn"):row.decision?makeTag("Decisión registrada","green"):row.delta===0?makeTag("Conforme","green"):makeTag("Por resolver","warn");
  const variance=row.delta===null||row.delta===0?"":'<div class="focus-variance"><strong>'+number(Math.abs(row.delta))+'</strong><span>'+
    html(units(row.unit,row.delta)+" "+(row.delta<0?(row.delta===-1?"faltante":"faltantes"):"de más"))+'</span></div>';
  const original=row.reduced?'<small class="plan-original">Original '+number(row.originalPlanned)+'</small>':"";
  const totals='<dl class="review-data"><div><dt>Plan vigente</dt><dd>'+number(row.planned)+original+'</dd></div><div><dt>Recibido</dt><dd>'+
    (row.received===null?"—":number(row.received))+'</dd></div></dl>';
  const bins=row.received!==null&&row.bins?.length?'<details><summary>Conteo por jaba <span class="subtle">('+row.bins.length+')</span></summary><ul class="details-list">'+
    row.bins.map(([id,count])=>'<li><span>'+html(id)+'</span><strong>'+number(count)+'</strong></li>').join("")+'</ul></details>':"";
  const reductions=row.reduced?'<details><summary>Reducciones del plan</summary><ul class="details-list">'+row.reductions.map(entry=>
    '<li><span>'+html(entry.reason)+'<small class="plan-original">'+html(moment.format(new Date(entry.at)))+' · '+html(entry.by)+'</small></span><strong>−'+number(entry.quantity)+'</strong></li>').join("")+'</ul></details>':"";
  const tentative=rescheduled?'<p>'+html(number(row.decision.quantity)+" "+units(row.unit,row.decision.quantity)+" · "+row.decision.date)+'</p>':"";
  const saved=row.decision&&!editingDecision?'<div class="stored-detail"><strong>'+html(row.decision.action)+'</strong>'+tentative+'<p>'+html(row.decision.reason)+'</p></div>'+
    action("Editar decisión","edit-decision",{glyph:"edit",tone:"compact"}):decisionForm(row);
  const resolution=section!=="coordination"||row.delta===null||row.delta===0?"":'<div class="decision-fields"><h3>Decisión de almacén</h3>'+saved+'</div>';
  panel.innerHTML='<div class="inspection-top"><div class="inspection-meta"><span class="code">'+html(row.code)+'</span>'+badge+
    '</div><h2>'+html(row.name)+'</h2><p>'+html(row.presentation)+'</p>'+variance+
    '</div><div class="inspection-inner">'+totals+reductions+bins+resolution+'</div>';
  const form=$("#decisionForm");
  const scheduling=form?.querySelector("[data-reschedule]");
  if(scheduling){
    const showSchedule=()=>{scheduling.hidden=scheduling.disabled=form.elements.action.value!==rescheduleAction;};
    form.elements.action.addEventListener("change",showSchedule);
    showSchedule();
  }
  form?.addEventListener("submit",async event=>{
    event.preventDefault();
    if(saving)return;
    const selected=form.elements.action.value, reason=form.elements.reason.value.trim();
    if(!decisionActions(row).includes(selected)||!reason){notifyError(form,"Selecciona una acción e indica el motivo.");return;}
    const decision={action:selected,reason,by:owner,at:new Date().toISOString()};
    if(selected===rescheduleAction){decision.quantity=form.elements.quantity.valueAsNumber;decision.date=form.elements.date.value;}
    try{
      if(selected===rescheduleAction||selected===acceptShortageAction)validateShortageDecision(version,row,decision);
    }catch(error){notifyError(form,error.message);return;}
    version.decisions[codeKey(row.code)]=decision;
    const saved=await saveState();
    editingDecision=false;render();
    $("#inspection").focus({preventScroll:true});
    if(saved)toast("Decisión guardada.");
  });
}

function report(){
  const {plan,version}=current();
  if(!version?.closedAt)return;
  downloadWorkbook(reportRows(plan,version),"Recepción y decisiones",plan.code+"_Recepcion_Pickadeli");
  toast("Reporte de Excel descargado.");
}
function template(){
  downloadWorkbook([templateColumns],"Plan de producción","Plantilla_Plan_Pickadeli");
}
function example(){
  downloadWorkbook([templateColumns,...examplePlan(currentDay())],"Plan de producción","Pickadeli_Plan_Ejemplo_3D");
}
async function loadExample(){
  if(saving||!online||state.plans.length)return;
  const {order,draft}=draftFromMatrix([templateColumns,...examplePlan(currentDay())]);
  const plan={id:crypto.randomUUID(),code:order,draft:null,versions:[{
    ...draft,number:1,publishedAt:new Date().toISOString(),closedAt:null,binCounts:[],decisions:{}
  }]};
  state.plans.push(plan);state.selected=plan.id;
  if(await saveState()){changeSection("receipt");toast("Plan de ejemplo listo.");}
  render();
}
function resetDialog(){
  if(!online||!state.plans.length)return;
  open("¿Reiniciar la demo?",
    '<p class="muted-text">Se borrarán los planes, conteos, movimientos y decisiones de este espacio. El borrado es permanente.</p>'+
    '<div class="modal-actions"><div class="right">'+action("Cancelar","close")+
    action("Borrar y reiniciar","confirm-reset",{tone:"danger"})+'</div></div>');
}
async function confirmReset(){
  if(saving||!online||!state.plans.length)return;
  $('[data-action="confirm-reset"]').disabled=true;
  const saved=await saveState("/api/reset",{method:"POST",body:{revision}});
  dialog.close();
  if(saved)changeSection("receipt");
  render();
  if(saved){
    $('[data-action="load-example"]')?.focus();
    toast("Demo reiniciada.");
  }
}
const actions={
  edit:()=>planEditor(current().plan), import:importDialog, template,example,"load-example":loadExample,
  "reduce-plan":reductionDialog,
  "reset-demo":resetDialog,"confirm-reset":confirmReset,
  close:()=>dialog.close(), publish, "confirm-publish":confirmPublish,
  count:binDialog, "close-receipt":closeReceipt, "confirm-close":confirmClose,
  "plan-page":()=>changeSection("planning",current().plan?.id??null), inspect, report,
  "edit-decision":()=>{editingDecision=true;renderTable();$("#decisionForm select")?.focus();},
  "add-line":()=>{
    $("#editProducts").insertAdjacentHTML("beforeend",productInputs({}));
    $("#editProducts").lastElementChild.querySelector("input").focus();
  }
};

document.addEventListener("click",event=>{
  if(saving)return;
  const control=event.target.closest("button");
  if(!control){
    const row=event.target.closest("tr[data-product]");
    if(row)inspect(row.dataset.product);
    return;
  }
  if(control.dataset.section)changeSection(control.dataset.section);
  else if(control.dataset.filter){
    filter=control.dataset.filter;
    for(const button of document.querySelectorAll("[data-filter]"))button.setAttribute("aria-pressed",String(button.dataset.filter===filter));
    renderTable();
  }else if(control.dataset.action==="remove-line"){
    control.closest("[data-line]").remove();
  }else actions[control.dataset.action]?.(control.dataset.item);
});
document.addEventListener("change",event=>{if(event.target.id==="choosePlan")selectPlan(event.target.value);});
document.addEventListener("input",event=>{if(event.target.id==="searchRows"){query=event.target.value;renderTable();}});
document.querySelectorAll("[data-icon]").forEach(node=>{node.innerHTML=icon(node.dataset.icon);});
render();
refreshShared();
setInterval(refreshShared,1400);
addEventListener("focus",refreshShared);
