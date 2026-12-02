const marks={
  'sticker-qr':'Adhesivo QR',
  'sticker-bars':'Adhesivo de barras',
  'print-qr':'QR impreso',
  'print-bars':'Barras impresas',
  plain:'Sin código'
};
const tare=1550;
const gap=6;
const platformY=943;
const mouthY=platformY+210;
const basket={left:-53,right:492,back:-71,front:271,floor:platformY+19,top:mouthY-6};
const number=count=>String(count).padStart(2,'0');
const crateIds=['J-024','J-025','J-026'];
const readSource=source=>source==='ambas'||source==='oblicua';
const normalizePack=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');

function canScan(version,code){
  const product=products[code];
  const line=version?.lines?.find(row=>normalizePack(row.code)===normalizePack(code));
  return Boolean(product&&line&&normalizePack(line.presentation)===normalizePack(product.size)&&
    ['bolsa','bolsas','unidad','unidades','und','un'].includes(normalizePack(line.unit)));
}

function isManualCrate(version,bin){
  return Boolean(version?.binCounts?.some(row=>row.bin===bin)&&!version.events?.some(event=>event.bin===bin));
}

function crateState(version,bin){
  const physical=new Map(),recognized=new Map();
  for(const event of version?.events??[]){
    if(event.bin!==bin||!event.ticket)continue;
    if(event.delta===1){
      physical.set(event.ticket,{sku:event.code,mark:event.mark,ticket:event.ticket,position:event.position});
      if(readSource(event.source))recognized.set(event.ticket,event.code);
    }else{
      physical.delete(event.ticket);
      if(readSource(event.source))recognized.delete(event.ticket);
    }
  }
  return {items:[...physical.values()],recognized};
}

function bounds(item){
  const {width,length,height}=products[item.sku];
  const [x,y,z]=item.position;
  return {left:x-width/2,right:x+width/2,back:z-length/2,front:z+length/2,bottom:y,top:y+height};
}

function overlap(a,b,space=0){
  return a.left<b.right+space && b.left<a.right+space && a.back<b.front+space && b.back<a.front+space;
}

function hasSpace(sku,items){
  const {width,length,height}=products[sku];
  const placed=items.map(bounds);
  const levels=[{...basket,top:basket.floor},...placed.toSorted((a,b)=>a.top-b.top)];
  for(const level of levels){
    if(level.top+height>basket.top)continue;
    const xs=new Set([level.left,level.right-width]);
    const zs=new Set([level.front-length,level.back]);
    for(const other of placed){
      xs.add(other.left-width-gap); xs.add(other.right+gap);
      zs.add(other.front+gap); zs.add(other.back-length-gap);
    }
    for(const z of Array.from(zs).sort((a,b)=>a-b))for(const x of Array.from(xs).sort((a,b)=>a-b)){
      const next={left:x,right:x+width,back:z,front:z+length,bottom:level.top};
      if(next.left<level.left||next.right>level.right||next.back<level.back||next.front>level.front)continue;
      if(!placed.some(other=>other.top>next.bottom&&overlap(next,other,gap))){
        return [x+width/2,level.top,z+length/2];
      }
    }
  }
  return null;
}

function removable(items,sku,mark){
  return items.findLast(item=>{
    if(item.sku!==sku||item.mark!==mark)return false;
    const base=bounds(item);
    return !items.some(other=>other!==item&&other.position[1]>item.position[1]&&overlap(base,bounds(other)));
  });
}

function movementPosition({item,delta},progress){
  const inside=item.position;
  const high=[inside[0],mouthY+74,inside[2]],outside=[-54,mouthY+82,449];
  const path=delta>0?[outside,high,inside]:delta<0?[inside,high,outside]:[outside,high,[470,mouthY+82,449]];
  const breakpoint=.54;
  const leg=progress<breakpoint?0:1;
  const p=leg===0?progress/breakpoint:(progress-breakpoint)/(1-breakpoint);
  const smooth=p*p*(3-2*p);
  return path[leg].map((n,i)=>n+(path[leg+1][i]-n)*smooth);
}

function classifyPosition(position){
  const [x,y,z]=position;
  if(x>basket.left&&x<basket.right&&z>basket.back&&z<basket.front&&y<mouthY-5)return 'in';
  if(y>mouthY+18)return 'out';
  return 'edge';
}

function observeMovement(event){
  if(event.visibility==='both')return null;
  const track=[];
  for(let i=0;i<=100;i++){
    const place=classifyPosition(movementPosition(event,i/100));
    if(place!=='edge'&&track.at(-1)!==place)track.push(place);
  }
  if(track[0]==='out'&&track.at(-1)==='in')return 1;
  if(track[0]==='in'&&track.at(-1)==='out')return -1;
  return 0;
}

function contentWeight(items){
  return items.reduce((sum,item)=>sum+products[item.sku].grams,0);
}
