"use strict";
function createCrate(crateId,QR){
const stripe = [0.12,0.59,0.33];
const plastic = [0.15,0.68,0.38];
const dark = [0.11,0.49,0.28];
const plaque = [0.97,0.98,0.96];
const ink = [0.025,0.035,0.025];
const reliefShade = [0.07,0.31,0.17];
const sideFilm = 298.45, frontFilm = 199.1;
const engraving = {x:299.6, depth:1.5, top:183.5, right:150, cell:2.5};
const engravingBottom = engraving.top-7*engraving.cell;
const engravingLeft = engraving.right-(crateId.length*6-1)*engraving.cell;
const model = [];
function face(target, corners, normal, color) {
 for(const index of [0,1,2,0,2,3]) target.push(...corners[index],...normal,...color);
}
function box(target, low, high, color) {
 const [x,y,z]=low, [X,Y,Z]=high;
 const a=[x,y,z],b=[X,y,z],c=[X,Y,z],d=[x,Y,z],e=[x,y,Z],f=[X,y,Z],g=[X,Y,Z],h=[x,Y,Z];
 face(target,[a,d,c,b],[0,0,-1],color); face(target,[e,f,g,h],[0,0,1],color);
 face(target,[a,e,h,d],[-1,0,0],color); face(target,[b,c,g,f],[1,0,0],color);
 face(target,[a,b,f,e],[0,-1,0],color); face(target,[d,h,g,c],[0,1,0],color);
}
function part(name, color, build) {
 const vertices=[];
 build((low,high,tone=color)=>box(vertices,low,high,tone));
 model.push({name, vertices});
}
part("Cuerpo", plastic, add=>{
 // Floor, feet, side walls and integrated handles.
 add([-286,0,-189],[286,8,189],dark);
 add([-300,8,-200],[300,16,200],stripe);
 for(const x of [-300,269.6]) for(const z of [-200,169]) add([x,16,z],[x+30,194,z+31]);
 for(const z of [-200,191]) {
  add([-270,16,z],[270,36,z+9]);
  add([-270,83,z],[270,95,z+9],stripe);
  if(z<0)add([-270,134,z],[270,146,z+9],stripe);
  else{
   add([-270,134,z],[-225,146,z+9],stripe);
   add([-150,134,z],[270,146,z+9],stripe);
  }
  for(let x=-255;x<=255;x+=51){
   if(z>0&&x>=-205&&x<=-150){
    add([x-5,35,z],[x+5,95,z+9]);
    add([x-5,154,z],[x+5,194,z+9]);
   }else add([x-5,35,z],[x+5,194,z+9]);
  }
 }
 for(const x of [-300,290.6]) {
  add([x,16,-170],[x+9,36,170]);
  add([x,85,-170],[x+9,96,170],stripe);
  if(x<0)add([x,148,-170],[x+9,160,170]);
  else{
   add([x,148,-170],[x+9,160,38]);
   add([x,148,117],[x+9,160,170]);
  }
  for(let z=-150; z<=150; z+=50){
   if(x>0&&(z===50||z===100)){
    add([x,35,z-5],[x+9,94,z+5]);
    add([x,154,z-5],[x+9,158,z+5]);
   }else add([x,35,z-5],[x+9,156,z+5]);
  }
  add([x,157,-170],[x+9,194,-65]);
  if(x<0)add([x,157,65],[x+9,194,170]);
  else{
   // Leave the serial's recessed cells in the same molded rail as the body.
   add([x,157,65],[engraving.x,engravingBottom,170]);
   add([x,engraving.top,65],[engraving.x,194,170]);
   add([x,engravingBottom,65],[engraving.x,engraving.top,engravingLeft]);
   add([x,engravingBottom,engraving.right],[engraving.x,engraving.top,170]);
  }
 }
 add([-300,193,-200],[300,210,-178],stripe);
 add([-300,193,178],[300,210,200],stripe);
 add([-300,193,-178],[-278,210,178],stripe);
 add([277.6,193,-178],[300,210,178],stripe);
 for (const z of [-145,-72,0,72,145]) add([-265,16,z-1.5],[266,18,z+1.5],dark);
 // The white in-mold film follows the face of each recessed pad.
 add([290.6,94,38],[sideFilm,159,117],stripe);
 add([-225,87,191],[-150,158,frontFilm],stripe);
});
const qrGroups=[
 {name:`QR integrado en molde lateral ${crateId}`,vertices:[]},
 {name:`QR integrado en molde frontal ${crateId}`,vertices:[]}
];
function frontPrint(v,u0,v0,u1,v1,z=frontFilm+.12,color=ink) {
 face(v,[[-215+u0,148-v0,z],[-215+u0,148-v1,z],[-215+u1,148-v1,z],[-215+u1,148-v0,z]],[0,0,1],color);
}
function sidePrint(v,u0,v0,u1,v1,x=sideFilm+.12,color=ink) {
 face(v,[[x,151-v0,110-u0],[x,151-v1,110-u0],[x,151-v1,110-u1],[x,151-v0,110-u1]],[1,0,0],color);
}
function markQR(draw, out, x, y, cell) {
 QR.forEach((row, j)=>{
  for(let i=0;i<row.length;i++) if(row[i]==="1")draw(out,x+i*cell,y+j*cell,x+(i+1)*cell,y+(j+1)*cell);
 });
}
// Keep close parallel faces to distinguish background and lettering in the viewer.
sidePrint(qrGroups[0].vertices,-5,-1,67,56,sideFilm+.06,plaque);
frontPrint(qrGroups[1].vertices,-6,-5,60,52,frontFilm+.06,plaque);
markQR(sidePrint,qrGroups[0].vertices,7,7,1.81);
markQR(frontPrint,qrGroups[1].vertices,2,3,1.92);
const glyphs = {
 J:["00111","00010","00010","00010","00010","10010","01100"],
 "-":["00000","00000","00000","11111","00000","00000","00000"],
 0:["01110","10001","10011","10101","11001","10001","01110"],
 2:["01110","10001","00001","00110","01000","10000","11111"],
 4:["00010","00110","01010","10010","11111","00010","00010"],
 5:["11111","10000","11110","00001","00001","10001","01110"],
 6:["00110","01000","10000","11110","10001","10001","01110"]
};
model.push(...qrGroups);
part(`Grabado en bajo relieve ${crateId}`,plastic,add=>{
 for(let row=0;row<7;row++){
  const bits=Array.from(crateId,ch=>glyphs[ch][row]).join("0");
  for(const [column,bit] of Array.from(bits).entries()){
   const y=engraving.top-row*engraving.cell,z=engraving.right-column*engraving.cell;
   const isRecess=bit==="1";
   const surface=isRecess?engraving.x-engraving.depth:engraving.x;
   add([290.6,y-engraving.cell,z-engraving.cell],[surface,y,z],isRecess?reliefShade:plastic);
  }
 }
});
return model;
}
