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
 function decideExact(hits,values){
  const unique=[...new Map(hits.map(hit=>[JSON.stringify([hit.row.reference,hit.row.brand,hit.row.model]),hit])).values()];
  if(!unique.length)return null;
  if(unique.length>1)return {rows:unique.map(hit=>hit.row)};
  const hit=unique[0],ref=normalizeReference(hit.row.reference);
  const observations=values.filter(value=>window.MonPanierVision.candidates([value]).some(c=>c.explicit&&c.literal===ref)).length;
  // Auto-select only after at least two labeled readings agree; a bare barcode can be a serial.
  return {row:hit.row,ready:hit.score>=120&&observations>=2};
 }
 async function verifiedScan(values){
  const library=window.MonPanierPCModels;
  if(!library?.catalogIndex)throw Error("Bibliothèque PC indisponible.");
  const directValues=[...new Set(window.MonPanierVision.candidates(values).map(candidate=>candidate.literal))];
  const direct=directValues.length<=60?await library.exact(directValues):[];
  if(direct.length){
   const result=decideExact(window.MonPanierVision.match(values,direct.map(hit=>hit.row)).filter(hit=>hit.kind==="exact"),values);
   if(result)return result;
  }
  const catalog=await library.catalogIndex();
  if(!catalog.length)throw Error("Bibliothèque PC vide.");
  const index=window.MonPanierVision.match(values,catalog);
  const result=decideExact(index.filter(hit=>hit.kind==="exact"),values);
  if(result)return result;
  const names=recognizedNames(values).filter(n=>n.confidence!==110);
  const rows=matchNames(names,catalog);
  if(rows.length)return {rows};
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
  btn.textContent='▥  Scanner la référence PC';field.after(btn);
  btn.onclick=()=>{
   if(field.disabled)return;
   const dlg=document.createElement('dialog');dlg.className='mp-reader';dlg.setAttribute('aria-label','Scanner la référence');
   dlg.innerHTML='<button type="button" data-close aria-label="Fermer le scanner">×</button><strong>Identifier le PC</strong><p dir="rtl">صوّر اسم الحاسوب أو رقم الموديل (Type / MTM) بوضوح. نحاول إظهار اسم الحاسوب مباشرة، دون عرض الأرقام العشوائية.</p><label class="mp-file-control" data-photo>Prendre une photo<input type="file" accept="image/*" capture="environment" aria-label="Prendre une photo"></label><label class="mp-file-control" data-file>Choisir une image<input type="file" accept="image/*" aria-label="Choisir une image"></label><img alt="Étiquette à lire" hidden><p role="status">Code-barres, QR ou texte imprimé. Lecture sur cet appareil.</p><div data-options></div><button type="button" data-ocr hidden>Lire le texte</button><button type="button" data-manual>Saisie manuelle</button>';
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
    dlg.close();field.value=ref;
    if(admin&&row&&typeof window.MonPanierPCModels?.acceptScan==="function"){
     window.MonPanierPCModels.acceptScan(row);
    }else field.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:{pcModel:row}}));
    if(!admin)document.getElementById('resultsHint')?.scrollIntoView({block:'center'});
   }
   async function choices(values,rawValues=values,matches=null,verified=null){
    const id=job;
    options.replaceChildren();
    if(admin){
     try{
      const result=verified||await verifiedScan(rawValues);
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
     const ocrLibrary=load('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js');
     ocrLibrary.catch(()=>{});
     let codeValues=[],ocrBusy=false;
     ocr.onclick=async()=>{
      if(ocrBusy||id!==job)return;ocrBusy=true;const raw=[...codeValues];
      ocr.hidden=true;status.textContent='Lecture du texte… Le premier chargement peut prendre un moment.';
      try{
       await bounded(ocrLibrary,20000);
       if(id!==job)return;
       const starting=window.Tesseract.createWorker('eng',1,{logger:m=>{if(id===job&&m.status==='recognizing text')status.textContent='Analyse du modèle · '+Math.round(m.progress*100)+' %'}});
       let w;
       try{w=await bounded(starting,45000)}catch(err){starting.then(late=>late.terminate()).catch(()=>{});throw err}if(id!==job){w.terminate();return}
       worker=w;await w.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});const result=await bounded(w.recognize(window.MonPanierVision.imageVariant(c,{mode:"gray",target:1800})),40000);
       if(id===job){
        raw.push(result.data.text);
        const first=recognizedNames(raw);
        // Never stop at a weak isolated token; try enlarged label regions first.
        const exact=admin?[]:await exactModels(raw);
        if(id!==job)return;
        const firstVerified=admin?await verifiedScan(raw).catch(()=>({})):null;
        if(admin?firstVerified.ready:(exact.length||first.some(n=>n.confidence>=75))){if(id===job)await choices([],raw,exact,firstVerified);return}
        for(const variant of [{mode:"sharpen",target:2000},{x:.1,y:.32,w:.8,h:.66,mode:"adaptive",target:2000}]){
         if(id!==job)return;
         status.textContent="Analyse avancée de l’étiquette…";
         const enhanced=window.MonPanierVision.imageVariant(c,variant);
         const second=await bounded(w.recognize(enhanced),24000);
         if(id!==job)return;
         if(second)raw.push(second.data.text);
         const exactNow=admin?[]:await exactModels(raw);
         if(id!==job)return;
         const nextVerified=admin?await verifiedScan(raw).catch(()=>({})):null;
         if(admin?nextVerified.ready:(exactNow.length||recognizedNames(raw).some(n=>n.confidence>=75))){if(id===job)await choices([],raw,exactNow,nextVerified);return}
         if(admin&&nextVerified.row&&!nextVerified.ready){if(id===job)await choices([],raw,null,nextVerified);return}
        }
        if(id===job){
         for(const degrees of [90,270]){
          if(id!==job)return;
          status.textContent="Lecture de l’étiquette tournée…";
          const rotated=window.MonPanierVision.rotate(c,degrees);
          const rotatedResult=await bounded(w.recognize(window.MonPanierVision.imageVariant(rotated,{mode:"gray",target:2000})),24000);
          if(id!==job)return;
          raw.push(rotatedResult.data.text);
          const rotationVerified=admin?await verifiedScan(raw).catch(()=>({})):null;
          const rotationExact=admin?null:await exactModels(raw);
          if(admin?rotationVerified.ready:rotationExact.length){if(id===job)await choices([],raw,rotationExact,rotationVerified);return}
         }
         await choices([],raw);
        }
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
     if(admin?(matches.ready||matches.row):refs.length>0){const resolved=await choices(refs,codeValues,null,admin?matches:null);if(!resolved&&id===job&&dlg.open)await ocr.onclick()}
     else await ocr.onclick();
    }catch(e){if(id===job)status.textContent='Impossible de lire la photo. '+(e?.message||'Essayez une photo JPG.')+' Vous pouvez réessayer ou saisir le modèle.'}
   }
   dlg.querySelectorAll('input[type=file]').forEach(input=>{
    input.addEventListener('change',()=>{const file=input.files?.[0];if(file){input.value='';read(file)}else status.textContent='Aucune photo sélectionnée. Réessayez.'});
    input.addEventListener('cancel',()=>{status.textContent='Capture annulée. Vous pouvez réessayer.'});
   });
   dlg.showModal();
   // Preload OCR while the user chooses or takes a picture.
   load('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js').catch(()=>{});
  };
 };
 const referenceField=document.getElementById('pc-library-search');
 if(referenceField)window.mpScan(referenceField,true);
})();