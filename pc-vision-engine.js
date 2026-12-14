(()=>{
"use strict";
const canonical=s=>String(s??"").normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g,"");
const normalize=s=>String(s??"").normalize("NFKC").toUpperCase().replace(/[‐‑‒–—−]/g,"-");
const confusions=["O0Q","I1L","S5","B8","Z2","G6"];
const substitutions=new Map(confusions.flatMap(group=>[...group].map(c=>[c,group.replace(c,"")])));
function candidates(values){
 const result=new Map();
 function add(v,explicit=false){const key=canonical(v);if(key.length<4||key.length>28||!/[A-Z]/.test(key)||!/\d/.test(key))return;result.set(key,{key,explicit:explicit||!!result.get(key)?.explicit})}
 for(const raw of values){
  const t=normalize(raw).replace(/\b(?:SERIAL(?:\s*(?:NUMBER|NO))?|S\/N|SNID|IMEI)\s*[:#=.-]?\s*[A-Z0-9_-]+/g," ");
  for(const m of t.matchAll(/\b(?:MTM|M\/T|MACHINE\s*TYPE|TYPE|MODEL(?:\s*(?:NO|NUMBER))?|MODELE|MODÈLE|PRODUCT\s*(?:NO|NUMBER|ID)|P\/N)\s*[:#=.-]?\s*([A-Z0-9][A-Z0-9-]{2,27}(?:\s+[A-Z0-9-]{2,12})?)/g)){
   add(m[1],true);add(m[1].split(/\s+/)[0],true);
  }
  for(const m of t.matchAll(/\b[A-Z0-9][A-Z0-9-]{3,27}\b/g))add(m[0]);
 }
 return [...result.values()];
}
function match(values,rows){
 const tokens=candidates(values),index=new Map();
 for(const r of rows){const key=canonical(r.reference);if(!index.has(key))index.set(key,[]);index.get(key).push(r)}
 const found=new Map();function add(r,score,kind){const id=r.reference+"|"+r.brand+"|"+r.model;const old=found.get(id);if(!old||old.score<score)found.set(id,{row:r,score,kind})}
 for(const token of tokens){const key=token.key;for(const row of index.get(key)||[])add(row,token.explicit?120:100,"exact");
  // Only repair one known OCR substitution in a labeled, sufficiently long model code.
  if(token.explicit&&key.length>=7)for(let i=0;i<key.length;i++)for(const ch of substitutions.get(key[i])||""){
   const alt=key.slice(0,i)+ch+key.slice(i+1);for(const row of index.get(alt)||[])add(row,75,"ocr_correction");
  }
 }
 return [...found.values()].sort((a,b)=>b.score-a.score);
}
function imageVariant(source,{x=0,y=0,w=1,h=1,mode="gray",target=1900}={}){
 const sx=Math.round(source.width*x),sy=Math.round(source.height*y),sw=Math.max(1,Math.round(source.width*w)),sh=Math.max(1,Math.round(source.height*h));
 const scale=Math.min(3,target/Math.max(sw,sh)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(source,sx,sy,sw,sh,0,0,canvas.width,canvas.height);if(mode==="original")return canvas;
 const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data,n=d.length/4,gray=new Uint8Array(n),hist=new Uint32Array(256);
 for(let i=0,j=0;i<d.length;i+=4,j++){const v=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;gray[j]=v;hist[v]++}
 let low=0,high=255,sum=0;while(low<255&&(sum+=hist[low])<n*.02)low++;sum=0;while(high>0&&(sum+=hist[high])<n*.02)high--;
 const range=Math.max(35,high-low);for(let i=0;i<n;i++)gray[i]=Math.max(0,Math.min(255,(gray[i]-low)*255/range));
 const W=canvas.width,H=canvas.height;
 // Contrast normalization plus local threshold for text engraved on unevenly lit surfaces.
 let integral;if(mode==="adaptive"){integral=new Float64Array((W+1)*(H+1));for(let y=1;y<=H;y++){let acc=0;for(let x=1;x<=W;x++){acc+=gray[(y-1)*W+x-1];integral[y*(W+1)+x]=integral[(y-1)*(W+1)+x]+acc}}}
 const radius=Math.max(7,Math.round(W/90));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x;let v=gray[j];
  if(integral){const l=Math.max(0,x-radius),r=Math.min(W,x+radius+1),t=Math.max(0,y-radius),b=Math.min(H,y+radius+1),stride=W+1,mean=(integral[b*stride+r]-integral[t*stride+r]-integral[b*stride+l]+integral[t*stride+l])/((r-l)*(b-t));v=v<mean-9?0:255}
  else if(mode==="sharpen"&&x>0&&x<W-1&&y>0&&y<H-1)v=Math.max(0,Math.min(255,5*v-gray[j-1]-gray[j+1]-gray[j-W]-gray[j+W]));
  d[j*4]=d[j*4+1]=d[j*4+2]=v;
 }
 ctx.putImageData(img,0,0);return canvas;
}
window.MonPanierVision={candidates,match,imageVariant};
})();