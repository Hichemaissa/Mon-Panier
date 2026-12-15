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
 style.textContent='.mp-scan-btn,.mp-reader button{background:#27212a;color:white;border:0;border-radius:12px;padding:10px 15px;font:600 14px system-ui;cursor:pointer;min-height:44px;max-width:100%;overflow-wrap:anywhere}.mp-scan-btn{margin-top:10px}.mp-reader{box-sizing:border-box;width:min(440px,94vw);max-height:90dvh;overflow:auto;border:none;border-radius:20px;padding:22px;background:#fff9f4;color:#27212a;font:15px/1.55 system-ui;margin:auto}.mp-reader::backdrop{background:#241606aa}.mp-reader button{margin:4px 5px 4px 0}.mp-reader [data-photo]{background:#ff8b2a;color:#211c17}.mp-reader img{width:100%;max-height:180px;object-fit:contain;border-radius:10px}.mp-reader [data-close]{float:right;margin:0;padding:8px 14px}.mp-reader p{margin:12px 0}.mp-reader [data-options] button{background:white;border:1px solid #e3c9b0;color:#27212a}.mp-reader .mp-file-control{display:inline-flex;position:relative;overflow:hidden;align-items:center;justify-content:center;min-height:44px;margin:4px 5px 4px 0;padding:10px 15px;border-radius:12px;background:#27212a;color:white;font:600 14px system-ui;cursor:pointer}.mp-reader .mp-file-control[data-photo]{background:#ff8b2a;color:#211c17}.mp-reader .mp-file-control input{position:absolute;inset:0;display:block!important;width:100%;height:100%;opacity:0;cursor:pointer;margin:0;padding:0;border:0}';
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
  const candidates=new Set();
  for(const value of values){
   let text=normalizeReference(value);
   try{text=normalizeReference(decodeURIComponent(value))}catch{}
   if(manual)candidates.add(text);
   else for(const candidate of tokens(text).flatMap(token=>[token,...token.split(/[./?&]/)]))candidates.add(candidate);
  }
  const verified=await window.MonPanierPCModels?.exact([...candidates])||[];
  if(verified.length)return verified;
  const fallback=[];
  for(const ref of candidates){
   const names=modelCatalog.get(normalizeReference(ref));
   if(!names)continue;
   for(const name of names){
    const brand=name.split(" ")[0],model=name.slice(brand.length+1).trim();
    if(!model)continue;
    const row={...tentativeRow({brand,model,confidence:100}),reference:ref};
    fallback.push({ref,name:displayName(row),row});
   }
  }
  return fallback;
 }
 const machineTypes={"21BV":"ThinkPad T16 Gen 1","21BW":"ThinkPad T16 Gen 1","21CJ":"ThinkPad T16 Gen 1","21K8":"ThinkPad T16 Gen 2","21HJ":"ThinkPad T16 Gen 2","21MN":"ThinkPad T16 Gen 3","21MQ":"ThinkPad T16 Gen 3"};
 function recognizedNames(values){
  const out=new Map();
  function add(brand,model,confidence){
   const key=(brand+" "+model).toUpperCase();if(!out.has(key)||out.get(key).confidence<confidence)out.set(key,{brand,model,confidence});
  }
  for(const value of values){
   const t=String(value||"").normalize("NFKC").replace(/[‐‑‒–—−]/g,"-");
   const lenovo=/\b(?:lenovo|think\s*pad|thinkpad)\b/i.test(t);
   for(const m of t.toUpperCase().matchAll(/\b(21[A-Z0-9]{2})(?:[A-Z0-9]{6})?\b/g)){
    const model=machineTypes[m[1]];if(model)add("Lenovo",model,110);
   }
   for(const m of t.matchAll(/\bthink\s*pad[\s:.-]*(?:([TELPXW]\s*(?:\d{2,3})(?:s|i)?)(?:\s*(?:gen(?:eration)?\.?|génération)\s*([1-9]\d?))?|((?:X1|P1)\s+(?:Carbon|Yoga|Extreme))(?:\s*Gen\s*(\d+))?)/gi)){
    const model=(m[1]||m[3]).replace(/([A-Z])\s+(?=\d)/gi,"$1").replace(/\s+/g," ");const gen=m[2]||m[4];
    add("Lenovo","ThinkPad "+model+(gen?" Gen "+gen:""),100);
   }
   if(lenovo)for(const m of t.matchAll(/\b([TELPXW]\s*(?:1[3456]|[2-9]\d{2})(?:s|i)?)(?:\s*Gen(?:eration)?\.?\s*([1-9]\d?))?\b/gi)){
    const model=m[1].replace(/\s+/g,"").toUpperCase();add("Lenovo","ThinkPad "+model+(m[2]?" Gen "+m[2]:""),75);
   }
   // A standalone T16 is only a tentative hint, not a verified configuration.
   if(!lenovo&&/\bT16\b/i.test(t))add("Lenovo","ThinkPad T16",40);
   for(const m of t.matchAll(/\b(?:ideapad|thinkbook|legion|yoga)\s+(?:[A-Z0-9][A-Z0-9-]*\s*){1,3}/gi)){
    const model=m[0].trim().replace(/\s+/g," ");if(/\d/.test(model))add("Lenovo",model,70);
   }
   for(const [brand,pattern] of [
    ["Acer",/\b(?:Aspire|TravelMate|Swift|Nitro|Predator|Extensa)\s+(?:[A-Z0-9]*\d[A-Z0-9]*(?:-[A-Z0-9]+)*)(?:\s+\(?[A-Z]{1,3}\d{2,4}(?:-[A-Z0-9]+)+\)?)?/gi],
    ["HP",/\b(?:EliteBook|ProBook|ZBook)\s+\d{3,4}(?:\s+G\d{1,2})?\b/gi],
    ["Dell",/\b(?:Latitude|Precision|Inspiron|Vostro|XPS)\s+\d{2,4}\b/gi],
    ["ASUS",/\b(?:VivoBook|ZenBook|ExpertBook|TUF Gaming|ROG Strix)\s+[A-Z0-9-]{3,20}\b/gi]
   ])for(const m of t.matchAll(pattern)){const model=m[0].trim();if(/\d/.test(model))add(brand,model,85)}
  }
  const rows=[...out.values()].sort((a,b)=>b.confidence-a.confidence);
  return rows.filter((r,i)=>!rows.slice(0,i).some(x=>x.brand===r.brand&&x.model.toLowerCase().startsWith(r.model.toLowerCase()+" ")));
 }

 const nameKey=value=>String(value||"").normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const baseName=value=>String(value||"").replace(/\s*\((?:Intel|AMD)\)\s*$/i,"");
 function matchNames(names,catalog){
  const matches=[];
  for(const n of names){
   const model=nameKey(n.model),brand=nameKey(n.brand);
   const rows=catalog.filter(r=>{
    if(nameKey(r.brand)!==brand)return false;
    const actual=String(r.model||"").replace(new RegExp("^"+r.brand.replace(/[^A-Za-z0-9]/g,"")+"\\s+","i"),"");
    return nameKey(actual)===model||nameKey(baseName(actual))===model;
   });
   if(rows.length)matches.push({name:n,rows});
  }
  if(!matches.length)return [];
  const score=Math.max(...matches.map(x=>x.name.confidence));
  return [...new Set(matches.filter(x=>x.name.confidence===score).flatMap(x=>x.rows))];
 }
 async function verifiedScan(values){
  const library=window.MonPanierPCModels;
  if(!library?.catalogIndex)throw Error("Bibliothèque PC indisponible.");
  const catalog=await library.catalogIndex();
  if(!catalog.length)throw Error("Bibliothèque PC vide.");
  const index=window.MonPanierVision.match(values,catalog);
  const exact=index.filter(x=>x.kind==="exact");
  if(exact.length){
   const top=exact.filter(x=>x.score===exact[0].score).map(x=>x.row);
   if(top.length===1)return {row:top[0],ready:true};
   return {rows:top};
  }
  const names=recognizedNames(values).filter(n=>n.confidence!==110);
  const rows=matchNames(names,catalog);
  if(rows.length){
   const groups=new Set(rows.map(row=>nameKey(displayName(row))));
   if(groups.size===1&&rows.length===1&&names.some(n=>n.confidence>=75&&nameKey(n.brand)===nameKey(rows[0].brand)&&nameKey(n.model)===nameKey(rows[0].model)))return {row:rows[0],ready:rows[0].reference_kind==="series"};
   return {rows};
  }
  const corrected=index.filter(x=>x.kind==="ocr_correction").map(x=>x.row);
  if(corrected.length)return {rows:corrected,corrected:true};
  return {};
 }
 function tentativeRow(name){
  return {reference:name.model,brand:name.brand,model:name.model,reference_kind:"recognized_name",battery:null,screen:null,keyboard:null,carcasse:null,source:"",scan_confidence:name.confidence};
 }
 function displayName(row){return window.MonPanierPCModels?.fullName(row)||row.brand+" "+row.model}
 async function codes(canvas){return await window.MonPanierVision.readCodes(canvas)}
 window.mpScan=function(field,admin=false){
  if(field.parentElement.querySelector('.mp-scan-btn'))return;
  const btn=document.createElement('button');btn.type='button';btn.className='mp-scan-btn';
  btn.textContent='▥  Identifier le PC (Vision V16)';field.after(btn);
  btn.onclick=()=>{
   if(field.disabled)return;
   const dlg=document.createElement('dialog');dlg.className='mp-reader';dlg.setAttribute('aria-label','Scanner la référence');
   dlg.innerHTML='<button type="button" data-close aria-label="Fermer le scanner">×</button><strong>Identifier le PC</strong><p dir="rtl">صوّر اسم الحاسوب أو رقم الموديل (Type / MTM) بوضوح. نحاول إظهار اسم الحاسوب مباشرة، دون عرض الأرقام العشوائية.</p><button type="button" data-live>Caméra guidée</button><label class="mp-file-control" data-photo>Prendre une photo<input type="file" accept="image/*" capture="environment" aria-label="Prendre une photo"></label><div data-camera hidden style="position:relative;margin-top:10px"><video autoplay playsinline muted style="width:100%;display:block;border-radius:10px"></video><div aria-hidden="true" style="position:absolute;inset:25% 6% 25%;border:2px solid #ff8b2a;border-radius:8px;box-shadow:0 0 0 100vmax #0005;pointer-events:none;clip-path:inset(-100px -100px)"></div></div><button type="button" data-capture hidden>Lire la zone cadrée</button><button type="button" data-torch hidden>Lampe</button><label class="mp-file-control" data-file>Choisir une image<input type="file" accept="image/*" aria-label="Choisir une image"></label><img alt="Étiquette à lire" hidden><p role="status">Code-barres, QR ou texte imprimé. Lecture sur cet appareil.</p><div data-options></div><button type="button" data-ocr hidden>Lire le texte</button><button type="button" data-manual>Saisie manuelle</button>';
   document.body.append(dlg);
   const get=s=>dlg.querySelector(s),status=get('[role=status]'),options=get('[data-options]'),img=get('img'),ocr=get('[data-ocr]');
   let url,job=0,worker,stream,torch=false;
   const camera=get("[data-camera]"),video=camera.querySelector("video"),capture=get("[data-capture]"),lamp=get("[data-torch]");
   function closeCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;camera.hidden=capture.hidden=lamp.hidden=true;torch=false}
   get("[data-live]").onclick=async()=>{stop();closeCamera();const id=job;try{if(!navigator.mediaDevices?.getUserMedia)throw Error("camera");const incoming=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}}});if(id!==job||!dlg.open){incoming.getTracks().forEach(t=>t.stop());return}stream=incoming;video.srcObject=stream;camera.hidden=capture.hidden=false;const track=stream.getVideoTracks()[0];lamp.hidden=!track.getCapabilities?.()?.torch;status.textContent="Placez uniquement le texte du modèle dans le cadre orange.";}catch{status.textContent="Caméra indisponible. Prenez une photo ou choisissez une image.";}};
   lamp.onclick=async()=>{try{const track=stream?.getVideoTracks()[0];if(!track)return;await track.applyConstraints({advanced:[{torch:!torch}]});torch=!torch}catch{lamp.hidden=true}};
   capture.onclick=()=>{if(!video.videoWidth)return;const canvas=document.createElement("canvas"),w=video.videoWidth,h=video.videoHeight;canvas.width=Math.round(w*.88);canvas.height=Math.round(h*.5);canvas.getContext("2d").drawImage(video,w*.06,h*.25,w*.88,h*.5,0,0,canvas.width,canvas.height);const captureJob=job;closeCamera();canvas.toBlob(blob=>{if(blob&&dlg.open&&captureJob===job)read(blob)},"image/jpeg",.95)};
   function stop(){closeCamera();job++;if(url)URL.revokeObjectURL(url);worker?.terminate();worker=null}
   dlg.onclose=()=>{stop();dlg.remove()};
   get('[data-close]').onclick=()=>dlg.close();
   get('[data-manual]').onclick=()=>{dlg.close();field.focus()};
   function apply(ref,row){
    if(!field.isConnected||field.disabled)return dlg.close();
    if(!admin&&field.value.trim()&&field.value.trim()!==ref&&!confirm('Remplacer la référence actuelle par '+ref+' ?'))return;
    dlg.close();field.value=ref;
    if(admin&&row&&typeof window.MonPanierPCModels?.acceptScan==="function"){
     window.MonPanierPCModels.acceptScan(row);
    }else field.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:{pcModel:row}}));
    if(!admin)document.getElementById('resultsHint')?.scrollIntoView({block:'center'});
   }
   async function choices(values,rawValues=values,matches=null){
    const id=job;
    options.replaceChildren();
    if(admin){
     try{
      const result=await verifiedScan(rawValues);
      if(id!==job||!dlg.open)return false;
      if(result.row&&result.ready){apply(result.row.reference,result.row);return true}
      if(result.rows?.length){
       status.textContent=result.corrected?"Référence proche détectée — vérifiez le code sur l’étiquette.":"Modèles vérifiés dans la bibliothèque — sélectionnez la configuration exacte.";
       for(const row of result.rows){
        const b=document.createElement("button");b.type="button";b.textContent=displayName(row)+" — "+row.reference;b.onclick=()=>apply(row.reference,row);options.append(b);
       }
       return true;
      }
      if(result.row){
       status.textContent="Modèle présent dans la bibliothèque — confirmez son nom sur l’étiquette.";
       const b=document.createElement("button");b.type="button";b.textContent=displayName(result.row);b.onclick=()=>apply(result.row.reference,result.row);options.append(b);return true;
      }
      status.textContent=result.ambiguous?"Plusieurs modèles vérifiés possibles. Photographiez le champ Type / MTM seul.":"Aucun modèle vérifié dans la bibliothèque. Photographiez le nom ou le Type / MTM de près, sans reflet.";
      return false;
     }catch{
      if(id===job&&dlg.open)status.textContent="Bibliothèque PC indisponible. Réessayez avant de sélectionner un modèle.";
      return false;
     }
    }
    matches=matches||await exactModels(rawValues);
    const indexed=await window.MonPanierPCModels?.resolveOCR(rawValues)||[];
    if(!matches.length&&indexed.length){const top=indexed.filter(x=>x.score===indexed[0].score);if(top[0].kind==="exact")matches=top.map(x=>({ref:x.row.reference,name:displayName(x.row),row:x.row}));else if(top.length===1){if(id!==job||!dlg.open)return false;status.textContent="Référence proche reconnue — confirmez le modèle.";const row=top[0].row,b=document.createElement("button");b.type="button";b.textContent=displayName(row);b.onclick=()=>apply(row.reference,row);options.append(b);return true}}
    if(id!==job||!dlg.open)return false;
    if(matches.length===1){apply(matches[0].ref,matches[0].row);return true}
    const names=recognizedNames(rawValues);
    if(matches.length>1){
     const unique=[...new Set(matches.map(m=>m.name.toLowerCase()))];
     if(unique.length===1){
      const row={...tentativeRow({brand:matches[0].row.brand,model:matches[0].row.model,confidence:100}),reference_kind:"recognized_name"};
      apply(row.reference,row);return true;
     }
     status.textContent="Plusieurs modèles possibles. Sélectionnez uniquement le nom du PC.";
     for(const m of matches){const btn=document.createElement("button");btn.type="button";btn.textContent=m.name;btn.onclick=()=>apply(m.ref,m.row);options.append(btn)}
     return true;
    }
    if(names.length){
     const best=names[0],sameRank=names.filter(n=>n.confidence===best.confidence);
     if(sameRank.length===1&&best.confidence>=75){
      const row=tentativeRow(best);
      apply(row.reference,row);return true;
     }
     status.textContent=sameRank.length===1?"Nom probable — confirmez le nom du PC sur l’étiquette.":"Plusieurs noms de PC reconnus. Choisissez le bon modèle.";
     for(const name of sameRank){const row=tentativeRow(name),btn=document.createElement("button");btn.type="button";btn.textContent=displayName(row);btn.onclick=()=>apply(row.reference,row);options.append(btn)}
     return true;
    }
    status.textContent="Aucun nom de PC identifiable. Photographiez le nom du modèle ou le champ Type / MTM, de près et sans reflet.";
    return false;
   }
   async function bounded(task,ms){
    let timer;
    try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("timeout")),ms)})])}
    finally{clearTimeout(timer)}
   }
   async function read(file){
    if(!file)return;
    stop();const id=job;options.replaceChildren();ocr.hidden=true;img.hidden=true;
    status.textContent='Photo reçue. Préparation de l’image…';
    try{
     if(file.size>35*1024*1024)throw Error("Photo trop volumineuse (35 Mo maximum).");
     url=URL.createObjectURL(file);
     let source=img,bitmap;
     try{
      await bounded(new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;if(img.complete&&img.naturalWidth)resolve()}),15000);
     }catch(e){if(!window.createImageBitmap)throw e;bitmap=await bounded(createImageBitmap(file),15000);source=bitmap}
     if(job!==id){bitmap?.close();return}
     img.hidden=source!==img;
     const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
     if(!width||!height)throw Error("Image vide.");
     const c=document.createElement('canvas'),scale=Math.min(1,3200/Math.max(width,height));
     c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));c.getContext('2d').drawImage(source,0,0,c.width,c.height);bitmap?.close();
     status.textContent="Photo chargée. Lecture du code et du texte…";
     let codeValues=[],ocrBusy=false;
     ocr.onclick=async()=>{
      if(ocrBusy||id!==job)return;ocrBusy=true;const raw=[...codeValues];
      ocr.hidden=true;status.textContent='Lecture du texte… Le premier chargement peut prendre un moment.';
      try{
       await bounded(load('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'),20000);
       if(id!==job)return;
       const starting=window.Tesseract.createWorker('eng',1,{logger:m=>{if(id===job&&m.status==='recognizing text')status.textContent='Analyse du modèle · '+Math.round(m.progress*100)+' %'}});
       let w;
       try{w=await bounded(starting,45000)}catch(err){starting.then(late=>late.terminate()).catch(()=>{});throw err}if(id!==job){w.terminate();return}
       worker=w;await w.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});const result=await bounded(w.recognize(window.MonPanierVision.imageVariant(c,{mode:"gray",target:2400})),40000);
       if(id===job){
        raw.push(result.data.text);
        const first=recognizedNames(raw);
        // Never stop at a weak isolated token; try enlarged label regions first.
        const exact=admin?[]:await exactModels(raw);
        if(id!==job)return;
        if(admin? (await verifiedScan(raw).catch(()=>({}))).ready : (exact.length||first.some(n=>n.confidence>=75))){if(id===job)await choices([],raw,exact);return}
        for(const variant of [{mode:"sharpen",target:2200},{x:.1,y:.32,w:.8,h:.66,mode:"adaptive",target:2000},{x:.1,y:.32,w:.8,h:.66,mode:"sharpen",target:2200}]){
         if(id!==job)return;
         status.textContent="Analyse avancée de l’étiquette…";
         const enhanced=window.MonPanierVision.imageVariant(c,variant);
         const second=await bounded(w.recognize(enhanced),24000);
         if(id!==job)return;
         if(second)raw.push(second.data.text);
         const exactNow=admin?[]:await exactModels(raw);
         if(id!==job)return;
         if(admin? (await verifiedScan(raw).catch(()=>({}))).ready : (exactNow.length||recognizedNames(raw).some(n=>n.confidence>=75))){if(id===job)await choices([],raw,exactNow);return}
        }
        if(id===job)await choices([],raw);
       }
      }catch{
       if(id===job){
        if(raw.length)await choices([],raw);
        else status.textContent='Lecture indisponible. Saisissez le modèle manuellement.';
       }
      }
      finally{ocrBusy=false;if(id===job){worker?.terminate();worker=null;ocr.hidden=false}}
     };
     codeValues=await bounded(codes(c),15000).catch(()=>[]);
     if(id!==job)return;
     const refs=[...new Set(codeValues.flatMap(v=>valid(v)?[v]:tokens(v)))];
     const matches=admin&&codeValues.length?await verifiedScan(codeValues).catch(()=>({})):{};
     if(id!==job||!dlg.open)return;
     ocr.hidden=false;
     if(admin?matches.ready:refs.length>0){const resolved=await choices(refs,codeValues);if(!resolved&&id===job&&dlg.open)await ocr.onclick()}
     else await ocr.onclick();
    }catch(e){if(id===job)status.textContent='Impossible de lire la photo. '+(e?.message||'Essayez une photo JPG.')+' Vous pouvez réessayer ou saisir le modèle.'}
   }
   dlg.querySelectorAll('input[type=file]').forEach(input=>{
    input.addEventListener('change',()=>{const file=input.files?.[0];if(file){input.value='';read(file)}else status.textContent='Aucune photo sélectionnée. Réessayez.'});
    input.addEventListener('cancel',()=>{status.textContent='Capture annulée. Vous pouvez réessayer.'});
   });
   dlg.showModal();
  };
 };
 const referenceField=document.getElementById('pc-library-search');
 if(referenceField)window.mpScan(referenceField,true);
})();