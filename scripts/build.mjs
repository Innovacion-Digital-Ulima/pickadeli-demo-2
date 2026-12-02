import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const source=path=>readFileSync(join(root,path),"utf8");
const labels=source("dist/etiquetas.html");
const catalog=JSON.parse(labels.match(/^const products = (\[[^\n]+\]);/m)[1]);
const specs=JSON.parse(source("station/specs.json"));
const products=Object.fromEntries(catalog.map(({serial,qr,bars,...product})=>{
  const [width,length,height,grams]=specs[serial];
  return [serial,{...product,width,length,height,grams}];
}));
const productCode=`const products=${JSON.stringify(products)};`;
const art=labels.slice(labels.indexOf("const sheetWidth ="),labels.indexOf("const shadow ="));
const surfaces=labels.slice(labels.indexOf("function bagPoint("),labels.indexOf("function compile("));
const packing=source("station/movements.js");
const {patterns}=JSON.parse(source("station/barcode-data.json"));
const shell=source("station/page.html");
const qr=JSON.parse(source("station/qr.json"));
const crate=source("station/jaba-reference.js")+
  "\nconst crateMeshes=Object.fromEntries(Object.entries("+JSON.stringify(qr)+").map(([id, qr])=>[id,createCrate(id,qr)]));";
const pouches=`const code128Patterns=${JSON.stringify(patterns)};\nconst pouchArt=(()=>{${art}\n${surfaces}\nreturn {sheetWidth,sheetHeight,stickerUV,sheet,bagTexture,drawPanel,bagPoint,unitNormal,makeMesh};})();\n`+
  source("station/markers.js")+"\n"+source("station/pouches.js");
const station=shell.replace("/* STYLES */",()=>source("station/page.css"))
  .replace("/* CRATE */",()=>crate)
  .replace("/* SCENE */",()=>productCode+"\n"+packing+"\n"+source("station/geometry.js"))
  .replace("/* POUCHES */",()=>pouches)
  .replace("/* INTERACTION */",()=>source("station/viewer.js"));

const sample=Object.entries(products).map(([code,product])=>({code,name:product.name,presentation:product.size,count:code==="PD-001"?5:0}));
const catalogModule=`export const stationProducts=${JSON.stringify(sample)};
export function examplePlan(date){
  const order="OP-QR-"+date.replaceAll("-","");
  return stationProducts.map(p=>[date,order,p.code,p.name,p.presentation,"bolsa",p.count]);
}`;
writeFileSync(join(root,"dist/catalog.js"),catalogModule);

const files={
  "/": ["text/html",source("dist/index.html")],
  "/estacion": ["text/html",station],
  "/etiquetas": ["text/html",labels],
  "/style.css": ["text/css",source("dist/style.css")]
};
for(const file of ["app.js","model.js","spreadsheet.js","catalog.js","sync.js"])files["/"+file]=["text/javascript",source("dist/"+file)];
const assets=Object.fromEntries(Object.entries(files).map(([url,[type,body]])=>[url,{type:type+"; charset=utf-8",body}]));
const model=source("dist/model.js");
const server="const embeddedAssets="+JSON.stringify(assets)+";\n"+[model,catalogModule,productCode,packing,source("worker/index.js")].join("\n");
mkdirSync(join(root,"dist/server"),{recursive:true});
writeFileSync(join(root,"dist/server/index.js"),server);
console.log("Plan, estación 3D, etiquetas y coordinación empaquetados.");
