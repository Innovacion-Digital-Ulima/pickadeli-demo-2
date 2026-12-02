const encoder=new TextEncoder(), decoder=new TextDecoder();
const media="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;
  return i>>>0;
});

function crc32(bytes) {
  let value=0xffffffff;
  for(const byte of bytes)value=crcTable[(value^byte)&255]^(value>>>8);
  return (value^0xffffffff)>>>0;
}

function zip(parts) {
  const records=Object.entries(parts).map(([name,value])=>({name:encoder.encode(name),data:encoder.encode(value)}));
  const localSize=records.reduce((n,r)=>n+30+r.name.length+r.data.length,0);
  const centralSize=records.reduce((n,r)=>n+46+r.name.length,0);
  const bytes=new Uint8Array(localSize+centralSize+22), view=new DataView(bytes.buffer);
  const u16=(i,v)=>view.setUint16(i,v,true), u32=(i,v)=>view.setUint32(i,v,true);
  let local=0, central=localSize;
  for(const {name,data} of records){
    const crc=crc32(data);
    u32(local,0x04034b50);u16(local+4,20);u16(local+6,0x800);u16(local+12,33);
    u32(local+14,crc);u32(local+18,data.length);u32(local+22,data.length);u16(local+26,name.length);
    bytes.set(name,local+30);bytes.set(data,local+30+name.length);
    u32(central,0x02014b50);u16(central+4,20);u16(central+6,20);u16(central+8,0x800);u16(central+14,33);
    u32(central+16,crc);u32(central+20,data.length);u32(central+24,data.length);u16(central+28,name.length);u32(central+42,local);
    bytes.set(name,central+46);
    local+=30+name.length+data.length;central+=46+name.length;
  }
  u32(central,0x06054b50);u16(central+8,records.length);u16(central+10,records.length);
  u32(central+12,centralSize);u32(central+16,localSize);
  return bytes;
}

export function zipReader(bytes) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  let end=bytes.length-22;
  const minimum=Math.max(0,end-65535);
  while(end>=minimum&&u32(end)!==0x06054b50)end--;
  if(end<minimum)throw Error("No se pudo abrir el archivo Excel.");
  const files=new Map();
  let offset=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(u32(offset)!==0x02014b50)throw Error("El archivo Excel está incompleto.");
    const n=u16(offset+28);
    const path=decoder.decode(bytes.subarray(offset+46,offset+46+n));
    files.set(path,{method:u16(offset+10),size:u32(offset+20),limit:u32(offset+24),start:u32(offset+42)});
    offset+=46+n+u16(offset+30)+u16(offset+32);
  }
  return async path=>{
    const file=files.get(path);
    if(!file)return "";
    if(file.limit>18_000_000)throw Error("La hoja supera el tamaño admitido.");
    const start=file.start+30+u16(file.start+26)+u16(file.start+28);
    const data=bytes.subarray(start,start+file.size);
    if(file.method===0)return decoder.decode(data);
    if(file.method!==8)throw Error("El archivo usa una compresión que esta vista no admite.");
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  };
}

const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escape=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const letters=index=>{
  let result="";
  for(let n=index+1;n;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result;
  return result;
};
const cellIndex=ref=>[...(ref.match(/^[A-Z]+/)?.[0]??"A")].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;

export function workbookBytes(rows,sheetName) {
  const cols=rows[0].map((value,i)=>{
    const width=Math.min(43,Math.max(12,String(value).length+3));
    return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+width+'" customWidth="1"/>';
  }).join("");
  const body=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
    const pos=letters(j)+(i+1), style=i===0?' s="1"':"";
    if(typeof value==="number")return '<c r="'+pos+'"'+style+'><v>'+value+'</v></c>';
    return '<c r="'+pos+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+escape(value)+'</t></is></c>';
  }).join("")+"</row>").join("");
  const main="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg="http://schemas.openxmlformats.org/package/2006/relationships";
  return zip({
    "[Content_Types].xml":xmlHead+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    "_rels/.rels":xmlHead+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":xmlHead+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="'+escape(sheetName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":xmlHead+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml":xmlHead+'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF163126"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    "xl/worksheets/sheet1.xml":xmlHead+'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+letters(rows[0].length-1)+rows.length+'"/></worksheet>'
  });
}

export function downloadWorkbook(rows,sheet,name) {
  const object=URL.createObjectURL(new Blob([workbookBytes(rows,sheet)],{type:media}));
  const link=document.createElement("a");
  link.href=object;link.download=name+".xlsx";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(object),1000);
}

export function parseCsv(text){
  const input=text.replace(/^\uFEFF/,"");
  const first=input.split(/\r?\n/,1)[0];
  const delimiter=first.includes(";")?";":first.includes("\t")?"\t":",";
  const matrix=[];
  let row=[],value="",quoted=false;
  for(let i=0;i<=input.length;i++){
    const char=input[i];
    if(char===undefined){
      if(quoted)throw Error("Hay un campo CSV con comillas sin cerrar.");
      row.push(value);matrix.push(row);break;
    }
    if(char==='"'&&(quoted||value==="")){
      if(quoted&&input[i+1]==='"'){value+='"';i++;}
      else quoted=!quoted;
    }else if(!quoted&&char===delimiter){
      row.push(value);value="";
    }else if(!quoted&&(char==="\n"||char==="\r")){
      if(char==="\r"&&input[i+1]==="\n")i++;
      row.push(value);matrix.push(row);row=[];value="";
    }else value+=char;
  }
  return matrix;
}

function xml(text){  
  const node=new DOMParser().parseFromString(text,"application/xml");
  if(node.querySelector("parsererror"))throw Error("No se pudo leer la estructura del Excel.");
  return node;
}
const nodes=(element,name)=>[...element.getElementsByTagNameNS("*",name)];
const leaves=(element,name)=>nodes(element,name).map(n=>n.textContent).join("");

export async function readPlanFile(file) {
  if(file.size>18_000_000)throw Error("El archivo supera 18 MB.");
  if(/\.csv$/i.test(file.name))return [parseCsv(await file.text())];
  if(!/\.xlsx$/i.test(file.name))throw Error("Elige un archivo .xlsx o .csv.");
  const read=zipReader(new Uint8Array(await file.arrayBuffer()));
  const workbook=xml(await read("xl/workbook.xml"));
  const workbookLinks=xml(await read("xl/_rels/workbook.xml.rels"));
  const shared=await read("xl/sharedStrings.xml");
  const words=shared?nodes(xml(shared),"si").map(si=>leaves(si,"t")):[];
  const matrices=[];
  for(const sheet of nodes(workbook,"sheet").slice(0,28)){
    const id=sheet.getAttribute("r:id")??[...sheet.attributes].find(a=>a.localName==="id")?.value;
    const target=nodes(workbookLinks,"Relationship").find(r=>r.getAttribute("Id")===id)?.getAttribute("Target");
    if(!target)continue;
    const path=target.startsWith("/")?target.slice(1):"xl/"+target.replace(/^\.\//,"");
    const raw=await read(path);
    if(!raw)continue;
    const rows=nodes(xml(raw),"row");
    matrices.push(rows.map(row=>{
      const matrix=[];
      for(const cell of nodes(row,"c")){
        const type=cell.getAttribute("t"), reference=cell.getAttribute("r")||"A1";
        const stored=leaves(cell,"v");
        const value=type==="s"?words[Number(stored)]??"":type==="inlineStr"?leaves(cell,"t"):stored;
        matrix[cellIndex(reference)]=value;
      }
      return matrix;
    }));
  }
  if(!matrices.length)throw Error("El Excel no contiene hojas legibles.");
  return matrices;
}
