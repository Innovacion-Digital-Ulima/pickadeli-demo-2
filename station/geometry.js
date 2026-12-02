"use strict";
const station=[], stillFields=[], liveFields=[], guides=[];
const P={
  steel:[.65,.73,.72], edge:[.45,.53,.52], post:[.53,.63,.62],
  dark:[.11,.18,.17], rubber:[.17,.24,.22], black:[.045,.072,.072],
  lens:[.22,.41,.47], lime:[.71,.84,.29], blue:[.39,.69,.86],
  green:[.26,.59,.41], pad:[.68,.83,.72], plate:[.74,.8,.73],
  floor:[.85,.9,.87], wall:[.92,.95,.92], grid:[.77,.83,.8]
};
function face(out, corners, normal, color) {
  for(const i of [0,1,2,0,2,3])out.push(...corners[i],...normal,...color);
}
function box(out,lo,hi,color) {
  const [x,y,z]=lo,[X,Y,Z]=hi;
  const a=[x,y,z],b=[X,y,z],c=[X,Y,z],d=[x,Y,z],e=[x,y,Z],f=[X,y,Z],g=[X,Y,Z],h=[x,Y,Z];
  face(out,[a,d,c,b],[0,0,-1],color); face(out,[e,f,g,h],[0,0,1],color);
  face(out,[a,e,h,d],[-1,0,0],color); face(out,[b,c,g,f],[1,0,0],color);
  face(out,[a,b,f,e],[0,-1,0],color); face(out,[d,h,g,c],[0,1,0],color);
}
function line(out,a,b,color) {out.push(...a,0,0,0,...color,...b,0,0,0,...color)}
function dashed(out,a,b,color) {
  const steps=Math.ceil(Math.hypot(...b.map((v,i)=>v-a[i]))/22);
  for(let i=0;i<steps;i++){
    const point=t=>a.map((v,k)=>v+(b[k]-v)*t/steps);
    line(out,point(i),point(i+.6),color);
  }
}
function cylinder(out,axis,center,length,radius,color) {
  const steps=22;
  const direction=[0,0,0];direction[axis]=1;
  const point=(i,offset,r)=>{
    const pt=center.slice(), radians=i*2*Math.PI/steps;
    pt[axis]+=offset;pt[(axis+1)%3]+=Math.cos(radians)*r;pt[(axis+2)%3]+=Math.sin(radians)*r;
    return pt;
  };
  for(let i=0;i<steps;i++){
    const lo=point(i,-length/2,radius),nextLo=point(i+1,-length/2,radius);
    const hi=point(i,length/2,radius),nextHi=point(i+1,length/2,radius);
    const n=point(i+.5,0,1).map((v,k)=>v-center[k]);
    face(out,[lo,nextLo,nextHi,hi],n,color);
    const hiMid=point(i,length/2,0),loMid=point(i,-length/2,0);
    out.push(...hiMid,...direction,...color,...hi,...direction,...color,...nextHi,...direction,...color);
    const reverse=direction.map(n=>-n);
    out.push(...loMid,...reverse,...color,...nextLo,...reverse,...color,...lo,...reverse,...color);
  }
}
const add=(lo,hi,color)=>box(station,lo,hi,color);
const normal=v=>{const length=Math.hypot(...v);return v.map(n=>n/length);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function cameraBody(origin,target,accent){
  const parts=[];
  box(parts,[-32,-33,-93],[32,33,-19],P.dark);
  box(parts,[-34,32,-83],[34,36,-27],accent);
  cylinder(parts,2,[0,0,-16],22,28,P.black);
  cylinder(parts,2,[0,0,-3],9,20,P.lens);
  cylinder(parts,2,[0,0,2],3,12,[.075,.14,.16]);
  const forward=normal(target.map((v,i)=>v-origin[i]));
  const plane=Math.abs(forward[1])>.95?[0,0,1]:[0,1,0];
  const right=normal(cross(plane,forward)), up=cross(forward,right);
  for(let i=0;i<parts.length;i+=9){
    for(let j=0;j<3;j++)station.push(origin[j]+parts[i]*right[j]+parts[i+1]*up[j]+parts[i+2]*forward[j]);
    for(let j=0;j<3;j++)station.push(parts[i+3]*right[j]+parts[i+4]*up[j]+parts[i+5]*forward[j]);
    station.push(...parts.slice(i+6,i+9));
  }
}
function floorOval(cx,cz,w,d,y,colors) {
  const N=40, rim=(i,s)=>[cx+Math.cos(i*2*Math.PI/N)*w*s,y,cz+Math.sin(i*2*Math.PI/N)*d*s];
  for(let i=0;i<N;i++){
    for(const [from,to,c] of colors)face(station,[rim(i,from),rim(i+1,from),rim(i+1,to),rim(i,to)],[0,1,0],c);
  }
}
// Floor and wall hints keep the station readable from orbit.
add([-3600,-7,-3600],[3600,-1,3600],P.floor);
for(let coord=-3300;coord<=3300;coord+=420){
  line(guides,[coord,0,-3400],[coord,0,3400],P.grid);
  line(guides,[-3400,0,coord],[3400,0,coord],P.grid);
}
floorOval(-35,-65,1020,490,1,[[0,.75,[.72,.8,.75]],[.75,.91,[.765,.83,.79]],[.91,1,[.80,.86,.82]]]);
// Stainless preparation table and the two work surfaces.
add([-785,871,-377],[785,900,377],P.steel);
add([-778,838,-370],[778,870,370],P.edge);
add([-746,652,-324],[746,662,-301],P.post);
add([-746,677,297],[-718,871,331],P.edge);
add([718,677,297],[746,871,331],P.edge);
for(const x of [-732,732])for(const z of [-324,324]){
  add([x-25,41,z-25],[x+25,841,z+25],P.post);
  add([x-33,8,z-32],[x+33,43,z+32],P.rubber);
  add([x-27,782,z-27],[x+27,835,z+27],P.edge);
}
for(const x of [-732,732])add([x-19,260,-303],[x+19,284,305],P.edge);
add([-710,263,-310],[710,282,-279],P.post);
for(const x of [-82,522])for(const z of [-99,299]){
  add([x-17,900,z-15],[x+17,911,z+15],P.rubber);
}
add([-98,911,-113],[538,932,313],P.dark);
add([-110,934,-120],[550,platformY,320],P.plate);
add([-108,932,-118],[548,935,318],P.edge);
add([-85,918,313],[525,926,315],P.steel);
add([-65,920,315],[-40,924,316],P.lime);
add([-515,900,-35],[-165,903,225],P.plate);
const rim=[
  [-53,mouthY, -71],[492,mouthY, -71],[492,mouthY,271],[-53,mouthY,271]
];
// Overhead camera centered on the opening.
const topCamera=[220,1560,100];
const obliqueCamera=[958,1389,209];
const overheadStart=station.length;
add([169,901,-326],[273,913,-208],P.edge);
add([196,913,-286],[244,1665,-237],P.post);
add([195,1617,-286],[245,1665,136],P.post);
add([195,1617,-228],[245,1634,-162],P.edge);
add([93,1630,35],[346,1652,164],P.dark);
add([105,1622,47],[334,1631,151],[.89,.92,.71]);
cameraBody(topCamera,[220,mouthY,100],P.lime);
const overhead=station.splice(overheadStart);
// Outboard mounting keeps the QR in view along with the mouth.
add([660,901,-324],[766,915,-205],P.edge);
add([696,915,-281],[743,1474,-234],P.post);
add([705,1428,-277],[1007,1474,-230],P.post);
add([957,1428,-267],[1007,1474,242],P.post);
add([971,1420,184],[1000,1444,245],P.edge);
cameraBody(obliqueCamera,[410,mouthY-16,130],P.blue);
// Readout raised above the work area and facing the operator.
add([-751,901,-292],[-562,914,-182],P.edge);
add([-677,913,-255],[-642,1098,-215],P.post);
add([-779,1046,-257],[-510,1232,-212],P.dark);
add([-765,1060,-212],[-524,1218,-209],[.077,.17,.13]);
add([-747,1198,-209],[-624,1204,-206],[.19,.38,.26]);
add([-747,1074,-209],[-680,1079,-206],[.18,.34,.25]);
add([-530,1050,-212],[-518,1054,-209],P.lime);
for(const x of [184,255,681,752])for(const z of [-304,-219])cylinder(station,1,[x,913,z],6,8,P.dark);
const cratePosition=[220,platformY,100];
const crateGeometry=Object.fromEntries(Object.entries(crateMeshes).map(([id,meshes])=>[
  id, meshes.flatMap(({vertices})=>vertices.map((n,i)=>i%9<3?n+cratePosition[i%9]:n))
]));

const gloveColor=[.26,.59,.82],gloveShadow=[.18,.44,.67];
const gloves=[];
box(gloves,[-34,28,15],[39,56,89],gloveColor);
box(gloves,[-27,31,84],[34,56,177],gloveShadow);
for(const [i,length] of [42,54,48,35].entries()){
  const x=-33+i*18;
  box(gloves,[x,28,17-length],[x+15,44,23],gloveColor);
}
box(gloves,[-58,23,37],[-26,42,52],gloveColor);
const oppositeGlove=gloves.map((value,index)=>[0,2,3,5].includes(index%9)?-value:value);

const qrTarget=[518.58,platformY+123,184];
const viewportAnchors={
  anchorA:[173,1637,163],anchorB:[1004,1452,262],anchorC:[145,mouthY+29,278],screenOverlay:[-649,1144,-205]
};
function sensorFields(lines,active) {
  const downColor=active?[.46,.59,.11]:[.51,.62,.30];
  const sideColor=active?[.04,.48,.70]:[.34,.62,.71];
  const planeColor=active?[.65,.78,.19]:[.52,.62,.36];
  for(const [i,point] of rim.entries()){
    dashed(lines,topCamera,point,downColor);
    if(i!==0)dashed(lines,obliqueCamera,point,sideColor);
    dashed(lines,point,rim[(i+1)%4],planeColor);
  }
  dashed(lines,obliqueCamera,qrTarget,sideColor);
}
sensorFields(stillFields,false);
sensorFields(liveFields,true);
