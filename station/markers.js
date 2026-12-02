const qrSize=21;
const qrFormat=0x5412; // QR version 1, ECC M, mask 0.

function qrMultiply(a,b){
  let result=0;
  while(b){
    if(b&1)result^=a;
    a=(a<<1)^((a&128)?0x11d:0);
    b>>=1;
  }
  return result;
}

function qrData(value){
  const bits=[];
  const append=(number,size)=>{
    for(let i=size-1;i>=0;i--)bits.push((number>>i)&1);
  };
  append(4,4);
  append(value.length,8);
  for(const character of value)append(character.charCodeAt(0),8);
  append(0,4);
  const data=[];
  for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((n,b)=>(n<<1)|b,0));
  for(let i=0;data.length<16;i++)data.push(i%2?17:236);
  let divisor=[1],root=1;
  for(let i=0;i<10;i++){
    const next=[...divisor,0];
    divisor.forEach((n,index)=>next[index+1]^=qrMultiply(n,root));
    divisor=next;
    root=qrMultiply(root,2);
  }
  const parity=[...data,...Array(10).fill(0)];
  for(let offset=0;offset<data.length;offset++){
    const factor=parity[offset];
    divisor.forEach((n,index)=>parity[offset+index]^=qrMultiply(n,factor));
  }
  return [...data,...parity.slice(16)];
}

function qrMatrix(value){
  const modules=Array.from({length:qrSize},()=>Array(qrSize).fill(null));
  for(const [row,column] of [[0,0],[0,14],[14,0]]){
    for(let r=-1;r<=7;r++)for(let c=-1;c<=7;c++){
      if(r+row<0||r+row>=qrSize||c+column<0||c+column>=qrSize)continue;
      const inside=r>=0&&r<=6&&c>=0&&c<=6;
      modules[row+r][column+c]=inside&&
        (r===0||r===6||c===0||c===6||(r>=2&&r<=4&&c>=2&&c<=4))?1:0;
    }
  }
  for(let i=8;i<13;i++){
    modules[i][6]=(i+1)%2;
    modules[6][i]=(i+1)%2;
  }
  for(let i=0;i<15;i++){
    const bit=(qrFormat>>i)&1;
    modules[i<6?i:i<8?i+1:6+i][8]=bit;
    modules[8][i<8?20-i:i===8?7:14-i]=bit;
  }
  modules[13][8]=1;
  const words=qrData(value);
  let bit=0,up=true;
  for(let column=20;column>0;column-=2){
    if(column===6)column--;
    for(let index=0;index<qrSize;index++){
      const row=up?20-index:index;
      for(const c of [column,column-1])if(modules[row][c]===null){
        modules[row][c]=((words[bit>>3]>>(7-bit%8))&1)^Number((row+c)%2===0);
        bit++;
      }
    }
    up=!up;
  }
  return modules.map(row=>row.join(''));
}

function codeBars(value){
  const words=[104,...[...value].map(char=>char.charCodeAt(0)-32)];
  const checksum=words.reduce((sum,word,index)=>sum+word*Math.max(1,index),0)%103;
  return [...words,checksum,106].flatMap(word=>code128Patterns[word]);
}

function pouchMarker(product,ticket,kind){
  const serial=ticket;
  return kind==='qr'?{...product,serial,qr:qrMatrix(serial)}:{...product,serial,bars:codeBars(serial)};
}
