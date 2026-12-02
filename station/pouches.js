function pouchRenderer(gl){
  const vertex=`
    attribute vec3 position, normal;
    attribute vec2 uv;
    uniform vec3 eye, right, up, back, offset;
    uniform vec2 lens;
    varying vec2 texcoord;
    varying vec3 surface, view;
    void main(){
      vec3 delta=position+offset-eye;
      float d=-dot(delta,back);
      gl_Position=vec4(lens.x*dot(delta,right),lens.y*dot(delta,up),1.005*d-50.125,d);
      texcoord=uv;
      surface=normal;
      view=-delta;
    }`;
  const fragment=`
    precision mediump float;
    uniform sampler2D film;
    uniform float gloss;
    varying vec2 texcoord;
    varying vec3 surface,view;
    void main(){
      vec4 pixel=texture2D(film,texcoord);
      if(pixel.a<.025)discard;
      vec3 n=normalize(surface),v=normalize(view),light=normalize(vec3(-.37,1.,.58));
      float diffuse=.75+.25*max(0.,dot(n,light));
      float highlight=pow(max(dot(n,normalize(light+v)),0.),24.)*.16;
      gl_FragColor=vec4(pixel.rgb*diffuse+vec3(highlight*gloss),pixel.a);
    }`;
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const uniforms=Object.fromEntries(['eye','right','up','back','offset','lens','gloss'].map(key=>[key,gl.getUniformLocation(program,key)]));
  const attributes=['position','normal','uv'].map(key=>gl.getAttribLocation(program,key));
  const bodies=new Map(), labels=new Map();

  function texture(canvas){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }

  function surface(product,side,rise,area,steps){
    const liquid=product.style==='liquid', small=product.size==='100 g';
    const width=liquid?1.05:small?.95:1.13;
    const height=liquid?1.54:small?1.25:1.44;
    const thickness=liquid?.25:small?.19:.29;
    const rowOrigin=small?-.111:-.016;
    const point=(u,v)=>{
      const [x,y,z]=pouchArt.bagPoint(product,side,u,v,rise);
      return [x*product.width/width,product.height*(.5+z/(2*(.008+thickness))),-(y-rowOrigin)*product.length/height];
    };
    const mesh=pouchArt.makeMesh(point,(u,v)=>pouchArt.unitNormal(point,side,u,v),steps,area);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
    return {buffer,size:mesh.length/8};
  }

  function bodyFor(sku){
    if(!bodies.has(sku)){
      const product=products[sku], area=pouchArt.stickerUV;
      bodies.set(sku,{
        tex:texture(pouchArt.bagTexture(product)),
        back:surface(product,-1,0,undefined,26),
        front:surface(product,1,0,undefined,26),
        sticker:surface(product,1,.010,area,19),
        printed:surface(product,1,.0025,area,19)
      });
    }
    return bodies.get(sku);
  }

  function labelFor(item){
    if(!labels.has(item.ticket)){
      const [medium,kind]=item.mark.split('-');
      const sticker=medium==='sticker';
      const ctx=pouchArt.sheet(498,324);
      if(!sticker)ctx.translate(-pouchArt.sheetWidth*pouchArt.stickerUV[0],-pouchArt.sheetHeight*pouchArt.stickerUV[1]);
      pouchArt.drawPanel(ctx,pouchMarker(products[item.sku],item.ticket,kind),kind,sticker);
      labels.set(item.ticket,texture(ctx.canvas));
    }
    return labels.get(item.ticket);
  }

  function draw(part,tex,shine){
    gl.uniform1f(uniforms.gloss,shine);
    gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);
    [.0,12,24].forEach((offset,index)=>{
      gl.enableVertexAttribArray(attributes[index]);
      gl.vertexAttribPointer(attributes[index],index===2?2:3,gl.FLOAT,false,32,offset);
    });
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.drawArrays(gl.TRIANGLES,0,part.size);
  }

  function display(camera,visible){
    gl.useProgram(program);
    for(const [key,value] of Object.entries(camera)){
      if(key==='lens')gl.uniform2fv(uniforms[key],value);
      else gl.uniform3fv(uniforms[key],value);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    for(const {item,position} of visible){
      gl.uniform3fv(uniforms.offset,position);
      const body=bodyFor(item.sku);
      draw(body.back,body.tex,1);
      draw(body.front,body.tex,1);
      if(item.mark!=='plain'){
        draw(item.mark.startsWith('sticker-')?body.sticker:body.printed,labelFor(item),0);
      }
    }
    gl.disable(gl.BLEND);
  }

  function release(ticket){
    if(!labels.has(ticket))return;
    gl.deleteTexture(labels.get(ticket));
    labels.delete(ticket);
  }
  return {display,release};
}
