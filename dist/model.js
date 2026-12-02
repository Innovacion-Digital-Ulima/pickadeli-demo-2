export const availableActions = ["Incluir en el siguiente plan", "Solicitar complemento", "Cubrir con stock", "Aceptar diferencia", "Otra acción"];
export const rescheduleAction = "Reprogramar saldo";
export const acceptShortageAction = "Aceptar faltante";
export const templateColumns = ["Fecha de producción", "Orden", "Código de ítem", "Producto", "Presentación", "Unidad de producción", "Cantidad planificada"];
export const reportColumns = ["Fecha de producción", "Orden", "Código de ítem", "Producto", "Presentación", "Unidad", "Planificado", "Recibido confirmado", "Diferencia de recepción", "Decisión tomada", "Motivo", "Responsable", "Fecha de decisión", "Plan original", "Cantidad reducida", "Motivos de reducción", "Saldo por reprogramar", "Fecha tentativa"];
export const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const codeKey = value => normalize(value).replaceAll(" ", "");
export const currentDay = () => new Intl.DateTimeFormat("sv-SE", { timeZone:"America/Lima" }).format(new Date());

export function freshState() {
  return {selected:null,plans:[]};
}

export function planRows(version) {
  const binTotals = new Map();
  for (const { code, bin, count } of version.binCounts ?? []) {
    if (!binTotals.has(code)) binTotals.set(code, []);
    binTotals.get(code).push([bin, count]);
  }
  const adjustments = new Map();
  for (const reduction of version.reductions ?? []) {
    if (!adjustments.has(reduction.code)) adjustments.set(reduction.code, []);
    adjustments.get(reduction.code).push(reduction);
  }
  return version.lines.map(line => {
    const key=codeKey(line.code);
    const bins=binTotals.get(key) ?? line.bins ?? [];
    const received=bins.length ? roundQuantity(bins.reduce((sum,[,count])=>sum+count,0)) : version.closedAt ? line.received ?? 0 : null;
    const decision = Object.hasOwn(version.decisions,key) ? version.decisions[key] : null;
    const reductions=adjustments.get(key)??[];
    const reduced=roundQuantity(reductions.reduce((sum,entry)=>sum+entry.quantity,0));
    const planned=reduced?roundQuantity(line.planned-reduced):line.planned;
    return { ...line, originalPlanned:line.planned, planned, reductions, reduced, bins, received, decision,
      delta: !version.closedAt || received === null ? null : roundQuantity(received-planned) };
  });
}

const roundQuantity = quantity => Number(quantity.toFixed(3));
export const quantityStep = unit => ["kg","kilo","kilos","kilogramo","kilogramos","g","gr","gramo","gramos","l","lt","litro","litros","ml"].includes(normalize(unit)) ? .001 : 1;
export const hasBinCounts = version => Boolean(version?.binCounts?.length||version?.events?.length);
export const canEditPlan = version => !version?.closedAt&&!hasBinCounts(version)&&!version?.reductions?.length;

export function reductionLimit(row) {
  const step=quantityStep(row.unit);
  const pending=Math.max(0,row.planned-(row.received??0));
  return roundQuantity(Math.floor(pending/step+1e-9)*step);
}

function positiveQuantity(quantity, unit) {
  return Number.isFinite(quantity)&&quantity>0&&roundQuantity(quantity)===quantity&&
    (quantityStep(unit)<1||Number.isInteger(quantity));
}

export function recordReduction(version,{code,quantity,reason}) {
  if(!version?.publishedAt||version.closedAt)throw Error("La reducción requiere un plan publicado con recepción abierta.");
  const row=planRows(version).find(item=>item.code===code);
  if(!row)throw Error("Selecciona un producto del plan vigente.");
  if(!positiveQuantity(quantity,row.unit)||quantity>reductionLimit(row))throw Error("Indica una cantidad válida dentro del saldo pendiente de este producto.");
  if(typeof reason!=="string"||!reason.trim()||reason.trim().length>600)throw Error("Indica el motivo de la reducción.");
  const entry={code:codeKey(code),quantity,reason:reason.trim(),by:"Encargado",at:new Date().toISOString()};
  (version.reductions??=[]).push(entry);
}

export function decisionActions(row) {
  const common=availableActions.slice(1);
  return row.delta<0?[acceptShortageAction,rescheduleAction,...common.filter(action=>action!=="Aceptar diferencia")]:common;
}

export function validateShortageDecision(version,row,decision) {
  if(!version.closedAt||!row||!(row.delta<0))throw Error("Esta decisión requiere un faltante en una recepción cerrada.");
  if(typeof decision.reason!=="string"||!decision.reason.trim()||decision.reason.trim().length>600)throw Error("Indica el motivo de la decisión.");
  if(decision.action===rescheduleAction){
    if(!positiveQuantity(decision.quantity,row.unit)||decision.quantity>-row.delta)throw Error("Indica una cantidad dentro del faltante registrado.");
    if(!validPlanDate(decision.date)||decision.date<=version.date)throw Error("Elige una fecha tentativa posterior a la del plan.");
  }
}

export function pendingReadings(version){
  const present=new Set(),read=new Set();
  for(const event of version?.events??[]){
    if(!event.ticket)continue;
    const recognized=event.source==="ambas"||event.source==="oblicua";
    if(event.delta===1){present.add(event.ticket);if(recognized)read.add(event.ticket);}
    else {present.delete(event.ticket);if(recognized)read.delete(event.ticket);}
  }
  return [...present].filter(ticket=>!read.has(ticket)).length+[...read].filter(ticket=>!present.has(ticket)).length;
}

export function saveBinCount(version,{ code, bin, count }){
  if(!version?.publishedAt||version.closedAt)throw Error("Publica el plan y abre la recepción para registrar.");
  const line=version.lines.find(line=>codeKey(line.code)===codeKey(code));
  if(!line)throw Error("Selecciona un producto del plan activo.");
  const id=String(bin).trim().toUpperCase();
  if(!/^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/.test(id)||id.length>25)throw Error("Indica un identificador de jaba válido, por ejemplo J-024.");
  if(!Number.isFinite(count)||count<0||count>1000000||roundQuantity(count)!==count)throw Error("Indica una cantidad entre 0 y 1 000 000, con hasta tres decimales.");
  if(quantityStep(line.unit)===1&&!Number.isInteger(count))throw Error("La unidad de este producto requiere una cantidad entera.");
  const productKey=codeKey(line.code);
  const recorded=version.binCounts??=[];
  const index=recorded.findIndex(entry=>entry.bin===id&&entry.code===productKey);
  const entry={bin:id, code:productKey, count};
  if(index===-1)recorded.push(entry);
  else recorded[index]=entry;
}

export function reportRows(plan,version) {
  return [reportColumns, ...planRows(version).map(row => [
    version.date, plan.code, row.code, row.name, row.presentation, row.unit,
    row.planned, row.received ?? "", row.delta ?? "", row.decision?.action ?? "", row.decision?.reason ?? "",
    row.decision?.by ?? "", row.decision?.at ?? "", row.originalPlanned, row.reduced,
    row.reductions.map(entry=>entry.reason).join(" · "),
    row.decision?.action===rescheduleAction?row.decision.quantity:"",
    row.decision?.action===rescheduleAction?row.decision.date:""
  ])];
}

export function draftFromVersion(version) {
  return { date:version.date, lines:version.lines.map(({ code,name,presentation,unit,planned })=>({ code,name,presentation,unit,planned })) };
}

function validPlanDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
}

export function validateDraft({ date, lines }) {
  if (!validPlanDate(date)) {
    throw Error("Indica una fecha de producción válida.");
  }
  if (!lines.length) throw Error("Agrega al menos un producto.");
  const codes = new Set();
  lines.forEach((row, index) => {
    const rowLabel = "Fila " + (index + 1) + ": ";
    const key = codeKey(row.code);
    if (!key || !row.name || !row.presentation || !row.unit) throw Error(rowLabel + "completa código, producto, presentación y unidad.");
    if (!Number.isFinite(row.planned) || row.planned < 0) throw Error(rowLabel + "indica una cantidad planificada válida.");
    if (codes.has(key)) throw Error(rowLabel + "el código " + row.code + " está repetido.");
    codes.add(key);
  });
}

function isoDate(value) {
  const s=String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}(?:[ T].*)?$/.test(s)) return s.slice(0,10);
  const dmy=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if(dmy) return dmy[3]+"-"+dmy[2].padStart(2,"0")+"-"+dmy[1].padStart(2,"0");
  const serial=Number(value);
  if (serial>0 && serial<2950000) return new Date(Date.UTC(1899,11,30)+Math.floor(serial)*86400000).toISOString().slice(0,10);
  return "";
}

const aliases = {
  date:["fecha de produccion","fecha produccion","fecha"],
  order:["orden","orden de produccion","id plan","id del plan","codigo de plan"],
  code:["codigo de item","codigo del item","codigo","sku"],
  name:["producto","nombre del producto","nombre"],
  presentation:["presentacion","formato"],
  unit:["unidad de produccion","unidad de medida","unidad","unm"],
  planned:["cantidad planificada","planificado","plan produccion","plan de produccion","cantidad"]
};

export function draftFromMatrix(matrix){
  const required=["date","code","name","presentation","unit","planned"];
  function columnsFor(row) {
    const keys=row.map(normalize);
    return Object.fromEntries(Object.entries(aliases).map(([key,names])=>[key,keys.findIndex(name=>names.includes(name))]));
  }
  const headerRow=matrix.slice(0,60).findIndex(row=>{
    const col=columnsFor(row);
    return required.every(key=>col[key]>=0);
  });
  if(headerRow<0)throw Error("Faltan encabezados del plan. Usa Fecha de producción, Código de ítem, Producto, Presentación, Unidad y Cantidad planificada.");
  const col=columnsFor(matrix[headerRow]), lines=[];
  let date="", order="";
  const cell=(row,key)=>String(row[col[key]]??"").trim();
  for(const row of matrix.slice(headerRow+1)){
    if(!required.some(key=>cell(row,key)))continue;
    const rowDate=isoDate(row[col.date]);
    const rowOrder=cell(row,"order");
    if(!rowDate)throw Error("Indica una fecha de producción válida en cada fila.");
    if((date&&date!==rowDate)||(order&&rowOrder&&order!==rowOrder))throw Error("Carga una orden y una fecha de producción por archivo.");
    date=rowDate;
    order||=rowOrder;
    const quantity=cell(row,"planned");
    lines.push({
      code:cell(row,"code"),name:cell(row,"name"),presentation:cell(row,"presentation"),unit:cell(row,"unit"),
      planned:quantity===""?NaN:Number(quantity.replace(",","."))
    });
  }
  const draft={date,lines};
  validateDraft(draft);
  return {order,draft};
}
