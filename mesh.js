'use strict';
// Orthographic preview in a worker. No mesh or camera data leaves this browser.
self.onmessage=async({data:file})=>{
  try{
    if(file.size>160*1024*1024)throw Error();
    const view=new DataView(await file.arrayBuffer());
    const count=view.byteLength>=84?view.getUint32(80,true):0;
    const binary=count&&count*50+84===view.byteLength;
    const vertices=[];
    if(!binary){
      if(file.size>32*1024*1024)throw Error();
      const text=new TextDecoder().decode(view);
      for(const m of text.matchAll(/vertex\s+([+\-.\deE]+)\s+([+\-.\deE]+)\s+([+\-.\deE]+)/gi))
        vertices.push(+m[1],+m[2],+m[3]);
      if(vertices.length<9||vertices.length%9)throw Error();
    }
    const triangles=binary?count:vertices.length/9;
    const size=400,canvas=new OffscreenCanvas(size,size),ctx=canvas.getContext('2d');
    ctx.fillStyle='#f0f3f6';ctx.fillRect(0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size);
    const depth=new Float32Array(size*size).fill(-Infinity);
    const p=new Float64Array(9);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    function project(face){
      for(let j=0;j<9;j+=3){
        const off=96+face*50+j*4,k=face*9+j;
        const x=binary?view.getFloat32(off,true):vertices[k];
        const y=binary?view.getFloat32(off+4,true):vertices[k+1];
        const z=binary?view.getFloat32(off+8,true):vertices[k+2];
        p[j]=.8*x+.6*y;
        p[j+1]=.3*x-.4*y-.866*z;
        p[j+2]=.5196*x-.6928*y+.5*z;
      }
    }
    for(let i=0;i<triangles;i++){
      project(i);
      for(let j=0;j<9;j+=3){
        left=Math.min(left,p[j]);right=Math.max(right,p[j]);
        top=Math.min(top,p[j+1]);bottom=Math.max(bottom,p[j+1]);
      }
    }
    const scale=.86*size/Math.max(right-left,bottom-top);
    if(!Number.isFinite(scale)||scale<=0)throw Error();
    const ox=(size-(right+left)*scale)/2,oy=(size-(top+bottom)*scale)/2;
    let budget=75000000,drawn=false;
    for(let i=0;i<triangles;i++){
      project(i);
      const ax=p[0]*scale+ox,ay=p[1]*scale+oy;
      const bx=p[3]*scale+ox,by=p[4]*scale+oy;
      const cx=p[6]*scale+ox,cy=p[7]*scale+oy;
      const ux=bx-ax,uy=by-ay,uz=(p[5]-p[2])*scale;
      const vx=cx-ax,vy=cy-ay,vz=(p[8]-p[2])*scale;
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,d=ux*vy-uy*vx;
      if(Math.abs(d)<1e-8)continue;
      const light=.53+.48*Math.max(0,Math.sign(d)*(-.4*nx-.65*ny+.64*d)/Math.hypot(nx,ny,d));
      const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.floor(Math.max(ax,bx,cx));
      const y0=Math.ceil(Math.min(ay,by,cy)),y1=Math.floor(Math.max(ay,by,cy));
      budget-=(x1-x0+1)*(y1-y0+1);
      if(budget<0)throw Error();
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const a=((x-ax)*vy-(y-ay)*vx)/d,b=((y-ay)*ux-(x-ax)*uy)/d;
        if(a<0||b<0||a+b>1)continue;
        const index=y*size+x,z=p[2]*scale+a*uz+b*vz;
        if(depth[index]>=z)continue;
        depth[index]=z;
        pixels.data[4*index]=255*light;
        pixels.data[4*index+1]=145*light;
        pixels.data[4*index+2]=80*light;
        drawn=true;
      }
    }
    if(!drawn)throw Error();
    ctx.putImageData(pixels,0,0);
    self.postMessage(await canvas.convertToBlob());
  }catch{self.postMessage(null)}
};
