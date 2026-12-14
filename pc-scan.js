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
  const candidates=new Set();
  for(const value of values){
   let text=normalizeReference(value);
   try{text=normalizeReference(decodeURIComponent(value))}catch{}
   if(manual)candidates.add(text);
   else for(const candidate of tokens(text).flatMap(token=>[token,...token.split(/[./?&]/)]))candidates.add(candidate);
  }
  return await window.MonPanierPCModels?.exact([...candidates])||[];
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
    ["Acer",/\b(?:Aspire|TravelMate|Swift|Nitro|Predator|Extensa)\s+(?:[A-Z0-9]+[- ]?){1,3}/gi],
    ["HP",/\b(?:EliteBook|ProBook|ZBook)\s+\d{3,4}(?:\s+G\d{1,2})?\b/gi],
    ["Dell",/\b(?:Latitude|Precision|Inspiron|Vostro|XPS)\s+\d{2,4}\b/gi],
    ["ASUS",/\b(?:VivoBook|ZenBook|ExpertBook|TUF Gaming|ROG Strix)\s+[A-Z0-9-]{3,20}\b/gi]
   ])for(const m of t.matchAll(pattern)){const model=m[0].trim();if(/\d/.test(model))add(brand,model,85)}
  }
  const rows=[...out.values()].sort((a,b)=>b.confidence-a.confidence);
  return rows.filter((r,i)=>!rows.slice(0,i).some(x=>x.brand===r.brand&&x.model.toLowerCase().startsWith(r.model.toLowerCase()+" ")));
 }
 function tentativeRow(name){
  return {reference:name.model,brand:name.brand,model:name.model,reference_kind:"recognized_name",battery:null,screen:null,keyboard:null,source:"",scan_confidence:name.confidence};
 }
 function displayName(row){return window.MonPanierPCModels?.fullName(row)||row.brand+" "+row.model}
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
  btn.textContent='▥  Identifier le PC (V8)';field.after(btn);
  btn.onclick=()=>{
   if(field.disabled)return;
   const dlg=document.createElement('dialog');dlg.className='mp-reader';dlg.setAttribute('aria-label','Scanner la référence');
   dlg.innerHTML='<button type="button" data-close aria-label="Fermer le scanner">×</button><strong>Identifier le PC</strong><p dir="rtl">صوّر اسم الحاسوب أو رقم الموديل (Type / MTM) بوضوح. نحاول إظهار اسم الحاسوب مباشرة، دون عرض الأرقام العشوائية.</p><button type="button" data-photo>Prendre une photo</button><button type="button" data-file>Choisir une image</button><input type="file" accept="image/*" capture="environment"><input type="file" accept="image/*"><img alt="Étiquette à lire" hidden><p role="status">Code-barres, QR ou texte imprimé. Lecture sur cet appareil.</p><div data-options></div><button type="button" data-ocr hidden>Lire le texte</button><button type="button" data-manual>Saisie manuelle</button>';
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
    matches=matches||await exactModels(rawValues);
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
     for(const m of matches){const btn=document.createElement("button");btn.type="button";btn.textContent=m.name+" · "+m.ref;btn.onclick=()=>apply(m.ref,m.row);options.append(btn)}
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
    status.textContent='Lecture du code…';
    try{
     url=URL.createObjectURL(file);img.src=url;await img.decode();if(job!==id)return;
     img.hidden=false;
     const c=document.createElement('canvas'),scale=Math.min(1,3200/Math.max(img.naturalWidth,img.naturalHeight));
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
       if(id===job){
        const raw=[result.data.text,...codeValues];
        const first=recognizedNames(raw);
        // Never stop at a weak isolated token; try enlarged label regions first.
        const exact=await exactModels(raw);
        if(id!==job)return;
        if(exact.length||first.some(n=>n.confidence>=75)){await choices([],raw,exact);return}
        for(const [x,y,ww,hh] of [[0,0,1,1],[0.1,0.35,0.8,0.65],[0.15,0.48,0.7,0.45]]){
         if(id!==job)return;
         status.textContent="Analyse du texte agrandi…";
         const sx=Math.round(c.width*x),sy=Math.round(c.height*y),sw=Math.max(1,Math.round(c.width*ww)),sh=Math.max(1,Math.round(c.height*hh));
         const enhanced=document.createElement("canvas"),factor=Math.min(3,Math.max(1,2200/sw));
         enhanced.width=Math.round(sw*factor);enhanced.height=Math.round(sh*factor);
         const ctx=enhanced.getContext("2d");ctx.filter="grayscale(1) contrast(2)";ctx.drawImage(c,sx,sy,sw,sh,0,0,enhanced.width,enhanced.height);
         await w.setParameters({tessedit_pageseg_mode:"11"}).catch(()=>{});
         const second=await bounded(w.recognize(enhanced),22000).catch(()=>null);
         if(id!==job)return;
         if(second)raw.push(second.data.text);
         if(recognizedNames(raw).some(n=>n.confidence>=75))break;
        }
        if(id===job)await choices([],raw);
       }
      }catch{
       if(id===job){
        const candidates=codeValues.filter(valid);
        if(candidates.length)await choices([],codeValues);
        else status.textContent='Lecture indisponible. Saisissez le modèle manuellement.';
       }
      }
      finally{if(id===job){worker?.terminate();worker=null;ocr.hidden=false}}
     };
     codeValues=await bounded(codes(c),5000).catch(()=>[]);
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
 const referenceField=document.getElementById('pc-library-search');
 if(referenceField)window.mpScan(referenceField,true);
})();