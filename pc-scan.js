(()=>{
 const scripts=new Map();
 function load(url){
  if(!scripts.has(url))scripts.set(url,new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src=url;s.onload=ok;
   s.onerror=()=>{scripts.delete(url);fail(Error('library'))};document.head.append(s);
  }));
  return scripts.get(url);
 }
 const style=document.createElement("style");
 style.textContent='.mp-scan-btn,.mp-reader button{background:#27212a;color:white;border:0;border-radius:12px;padding:10px 15px;font:600 14px system-ui;cursor:pointer;min-height:44px;max-width:100%;overflow-wrap:anywhere}.mp-scan-btn{margin-top:10px}.mp-reader{box-sizing:border-box;width:min(440px,94vw);max-height:90dvh;overflow:auto;border:none;border-radius:20px;padding:22px;background:#fff9f4;color:#27212a;font:15px/1.55 system-ui;margin:auto}.mp-reader::backdrop{background:#241606aa}.mp-reader button{margin:4px 5px 4px 0}.mp-reader [data-photo]{background:#ff8b2a;color:#211c17}.mp-reader img{width:100%;max-height:180px;object-fit:contain;border-radius:10px}.mp-reader [data-close]{float:right;margin:0;padding:8px 14px}.mp-reader p{margin:12px 0}.mp-reader [data-options] button{background:white;border:1px solid #e3c9b0;color:#27212a}.mp-reader input[type=file]{display:none}';
 document.head.append(style);
 const valid=x=>x.length>=3&&x.length<=65&&/^[a-z0-9][a-z0-9 ._+/-]*$/i.test(x)&&/\d/.test(x)&&!x.includes('://');
 function tokens(text){
  text=text.replace(/\b(?:serial(?:\s+(?:no|number))?|s\/n|snid|sn|imei)\s*[:#=.-]?\s*[a-z0-9_-]+/gi,' ');
  return [...new Set(text.split(/[\s,;:=|()[\]{}]+/).map(x=>x.replace(/^[^a-z0-9]+|[^a-z0-9]+$/ig,'')).filter(valid))].sort((a,b)=>Number(/[a-z]/i.test(b))-Number(/[a-z]/i.test(a))).slice(0,30);
 }
 const normalizeReference=value=>value.trim().normalize('NFKC').toUpperCase().replace(/[‐‑‒–—−]/g,'-');
 const modelCatalog=new Map([['20L60016GE',new Set(['Lenovo ThinkPad T480'])]]);
 for(const [name] of window.acerDB?.data||[]){
  const code=/\(([A-Z0-9]+(?:-[A-Z0-9]+)*)\)\s*$/i.exec(name)?.[1];
  if(!code||code.length<4||!/[A-Z]/i.test(code)||!/\d/.test(code))continue;
  const ref=normalizeReference(code);
  if(!modelCatalog.has(ref))modelCatalog.set(ref,new Set());
  modelCatalog.get(ref).add('Acer '+name);
 }
 function savedModels(){
  const saved=new Map();
  if(typeof store==="undefined"||typeof readComputerSpecs!=="function")return saved;
  for(const product of store.products){
   const ref=normalizeReference(readComputerSpecs(product).pcRef||"");
   if(!/^[A-Z0-9][A-Z0-9-]{3,64}$/.test(ref)||!/[A-Z]/.test(ref)||!/\d/.test(ref)||!product.name?.trim())continue;
   if(!saved.has(ref))saved.set(ref,new Set());
   saved.get(ref).add(product.name.trim());
  }
  return saved;
 }
 async function exactModels(values, manual=false){
  const saved=savedModels();
  const candidates=new Set();
  for(const value of values){
   let text=normalizeReference(value);
   try{text=normalizeReference(decodeURIComponent(value))}catch{}
   if(manual)candidates.add(text);
   else for(const candidate of tokens(text).flatMap(token=>[token,...token.split(/[./?&]/)]))candidates.add(candidate);
  }
  const remote=await window.MonPanierPCModels?.exact([...candidates])||[];
  const catalogRefs=new Set(remote.map(match=>match.ref));
  for(const ref of candidates){
   if(catalogRefs.has(ref))continue;
   const names=modelCatalog.get(ref)||saved.get(ref);
   for(const name of names||[])remote.push({ref,name});
  }
  return remote;
 }
 async function codes(canvas){
  if(window.BarcodeDetector)try{
   const hits=await new BarcodeDetector().detect(canvas);
   if(hits.length)return hits.map(h=>h.rawValue.trim());
  }catch{}
  await load('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js');
  const z=window.ZXing;
  const {width,height}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const gray=new Uint8ClampedArray(width*height);
  for(let j=0,k=0;j<gray.length;j++,k+=4)gray[j]=(pixels[k]+2*pixels[k+1]+pixels[k+2])>>2;
  const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(gray,width,height)));
  try{return [new z.MultiFormatReader().decode(bitmap).getText().trim()]}catch{return []}
 }
 window.mpScan=function(field,admin=false){
  if(field.parentElement.querySelector('.mp-scan-btn'))return;
  const btn=document.createElement('button');btn.type='button';btn.className='mp-scan-btn';
  btn.textContent='▥  Scanner la référence';field.after(btn);
  btn.onclick=()=>{
   if(field.disabled)return;
   const dlg=document.createElement('dialog');dlg.className='mp-reader';dlg.setAttribute('aria-label','Scanner la référence');
   dlg.innerHTML='<button type="button" data-close aria-label="Fermer le scanner">×</button><strong>Scanner la référence</strong><p dir="rtl">صوّر رقم الموديل أو الباركود بوضوح. ما تستعملش الرقم التسلسلي S/N.</p><button type="button" data-photo>Prendre une photo</button><button type="button" data-file>Choisir une image</button><input type="file" accept="image/*" capture="environment"><input type="file" accept="image/*"><img alt="Étiquette à lire" hidden><p role="status">Code-barres, QR ou texte imprimé. Lecture sur cet appareil.</p><div data-options></div><button type="button" data-ocr hidden>Lire le texte</button><button type="button" data-manual>Saisie manuelle</button>';
   document.body.append(dlg);
   const get=s=>dlg.querySelector(s),status=get('[role=status]'),options=get('[data-options]'),img=get('img'),ocr=get('[data-ocr]');
   let url,job=0,worker;
   function stop(){job++;if(url)URL.revokeObjectURL(url);worker?.terminate();worker=null}
   dlg.onclose=()=>{stop();dlg.remove()};
   get('[data-close]').onclick=()=>dlg.close();
   get('[data-manual]').onclick=()=>{dlg.close();field.focus()};
   function apply(ref,row){
    if(!field.isConnected||field.disabled)return dlg.close();
    if(!admin&&field.value.trim()&&field.value.trim()!==ref&&!confirm('Remplacer la référence actuelle par '+ref+' ?'))return;
    dlg.close();field.value=ref;field.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:{pcModel:row}}));
    if(!admin)document.getElementById('resultsHint')?.scrollIntoView({block:'center'});
   }
   async function choices(values,rawValues=values,matches=null){
    const id=job;
    options.replaceChildren();
    if(admin){
     matches=matches||await exactModels(rawValues);
     if(id!==job||!dlg.open)return;
     if(matches.length===1)return apply(matches[0].ref,matches[0].row);
     if(matches.length>1)values=[...new Set(matches.map(match=>match.ref))];
    }
    status.textContent=values.length?'Choisissez la référence du modèle (pas le numéro de série).':'Aucune référence lisible. Recadrez la photo ou saisissez le modèle.';
    for(const v of values){
     const b=document.createElement('button');b.type='button';b.textContent=v;b.onclick=()=>apply(v);options.append(b);
    }
   }
   async function bounded(task,ms){
    let timer;
    try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("timeout")),ms)})])}
    finally{clearTimeout(timer)}
   }
   async function read(file){
    if(!file)return;
    stop();const id=job;options.replaceChildren();ocr.hidden=true;img.hidden=true;
    status.textContent='Lecture du code…';
    try{
     url=URL.createObjectURL(file);img.src=url;await img.decode();if(job!==id)return;
     img.hidden=false;
     const c=document.createElement('canvas'),scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
     c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
     let codeValues=[];
     ocr.onclick=async()=>{
      ocr.hidden=true;status.textContent='Lecture du texte… Le premier chargement peut prendre un moment.';
      try{
       await bounded(load('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'),20000);
       if(id!==job)return;
       const starting=Tesseract.createWorker('eng');
       let w;
       try{w=await bounded(starting,45000)}catch(err){starting.then(late=>late.terminate()).catch(()=>{});throw err}if(id!==job){w.terminate();return}
       worker=w;const result=await bounded(w.recognize(c),40000);
       if(id===job)await choices([...new Set([...tokens(result.data.text),...codeValues.filter(valid)])],[result.data.text,...codeValues]);
      }catch{
       if(id===job){
        const candidates=codeValues.filter(valid);
        if(candidates.length)await choices(candidates,codeValues);
        else status.textContent='Lecture indisponible. Saisissez le modèle manuellement.';
       }
      }
      finally{if(id===job){worker?.terminate();worker=null;ocr.hidden=false}}
     };
     codeValues=await bounded(codes(c),15000).catch(()=>[]);
     if(id!==job)return;
     const refs=[...new Set(codeValues.flatMap(v=>valid(v)?[v]:tokens(v)))];
     const matches=admin&&codeValues.length?await exactModels(codeValues):[];
     if(id!==job||!dlg.open)return;
     ocr.hidden=false;
     if(admin?matches.length>0:refs.length>0)await choices(refs,codeValues,matches);
     else await ocr.onclick();
    }catch{if(id===job)status.textContent='Image illisible. Essayez une photo JPG ou une saisie manuelle.'}
   }
   dlg.querySelectorAll('input').forEach((input,i)=>{
    get(i?'[data-file]':'[data-photo]').onclick=()=>input.click();
    input.onchange=()=>{read(input.files[0]);input.value=''};
   });
   dlg.showModal();
  };
 };
 const adminField=document.getElementById('p-pc-ref');
 if(adminField){
  const productName=document.getElementById('p-name');
  const notice=document.createElement('small');
  notice.style.display='block';
  notice.setAttribute('role','status');
  adminField.parentElement.append(notice);
  let automaticName='', inputVersion=0, lookupTimer;
  const library=window.MonPanierPCModels;
  adminField.addEventListener('input',event=>{
   const version=++inputVersion;
   clearTimeout(lookupTimer);
   const ref=normalizeReference(adminField.value);
   const selected=event.detail?.pcModel;
   library?.show(null);
   notice.textContent='';
   if(productName&&automaticName&&productName.value===automaticName)productName.value='';
   automaticName='';
   if(!/^[A-Z0-9][A-Z0-9-]{2,64}$/.test(ref))return;
   const identify=async()=>{
    const matches=selected?[{name:library.fullName(selected),row:selected}]:await exactModels([ref],true);
    if(version!==inputVersion||normalizeReference(adminField.value)!==ref)return;
    if(matches.length!==1){
     notice.textContent=matches.length?'Plusieurs modèles correspondent. Ouvrez la bibliothèque pour vérifier.':'Référence inconnue. Essayez une recherche dans la bibliothèque.';
     return;
    }
    const [match]=matches;
    if(productName&&!productName.value.trim()){
     productName.value=match.name;
     automaticName=match.name;
    }
    notice.textContent='Modèle identifié : '+match.name;
    if(match.row)library.show(match.row);
   };
   if(selected)identify();
   else lookupTimer=setTimeout(identify,220);
  });
  document.getElementById('product-form')?.addEventListener('reset',()=>{
   ++inputVersion;
   clearTimeout(lookupTimer);
   automaticName='';
   notice.textContent='';
  });
  window.mpScan(adminField,true);
 }
})();