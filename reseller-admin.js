(function(){
"use strict";
const host=document.getElementById("rs-admin");if(!host)return;
const types=["Dalle","Clavier","Batterie","Carcasse"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
host.innerHTML=`<style>#rs-admin .rs-summary{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0}#rs-admin .rs-summary span{padding:12px;border:1px solid #ddd;border-radius:10px}#rs-admin .rs-table{overflow-x:auto}#rs-admin .rs-table table{min-width:670px}#rs-admin .rs-preview{padding:12px;background:#fff3e5;border-radius:10px;overflow-wrap:anywhere;margin:10px 0}#rs-admin .rs-actions{display:flex;flex-wrap:wrap;gap:5px}#rs-admin input[type=checkbox]{width:auto}#rs-admin .fields>label{min-width:0}</style>
<div class="rs-summary" id="rs-by-type">${types.map((t,i)=>`<span><strong>${t}</strong> : <b id="rs-type-count-${i}">—</b> restantes<br><small id="rs-type-flow-${i}">Entrées : — · Sorties : —</small></span>`).join("")}</div><div class="rs-summary"><span id="rs-count">Références : —</span><span id="rs-qty">Stock restant : —</span><span id="rs-in">Entrées : —</span><span id="rs-out">Sorties : —</span><span id="rs-pub">Publiées : —</span></div>
<form id="rs-form"><h3 id="rs-heading">Ajouter une pièce</h3><p>Même type et référence fabricant exacte : la quantité est additionnée au stock existant. Les informations de la fiche existante sont conservées.</p><div class="fields">
<label>Nom de la pièce<input id="rs-name" required maxlength="150" placeholder="Ex. Batterie Lenovo"></label>
<label>Type<select id="rs-type">${types.map(t=>'<option>'+t+'</option>').join("")}</select></label>
<div style="grid-column:1/-1;border:1px solid #edc6a6;border-radius:12px;padding:12px"><h3>Scanner une pièce</h3><p>Choisissez le type de pièce ci-dessus, puis photographiez son étiquette fabricant.</p><div class="flex"><label>Caméra<input id="rs-scan-file" type="file" accept="image/*" capture="environment"></label><label>Photo existante<input id="rs-scan-gallery" type="file" accept="image/*"></label></div><p id="rs-scan-status" role="status">Aucune photo analysée.</p><select id="rs-scan-candidates"><option value="">Référence détectée</option></select><button id="rs-scan-use" type="button" disabled>Utiliser cette référence (+1)</button><p id="rs-scan-match" role="status"></p><details><summary>Texte OCR pour vérification</summary><pre id="rs-scan-raw" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details></div><label>Référence (P/N, FRU)<input id="rs-ref" required maxlength="150" placeholder="Référence exacte fabricant"></label>
<label>Modèles compatibles<input id="rs-models" maxlength="500"></label>
<label>Quantité en stock<input id="rs-stock" type="number" min="0" max="1000000" step="1" required value="1"></label>
<label>Prix public (DA, facultatif)<input id="rs-price" type="number" min="0" max="9999999999.99" step=".01" disabled></label>
<label>Image HTTPS (facultative)<input id="rs-image" type="url" placeholder="https://"></label>
<label>Description<textarea id="rs-desc" maxlength="1000" rows="3"></textarea></label>
</div><p><label><input type="checkbox" id="rs-show-price"> Afficher le prix (sinon sur demande)</label> &nbsp; <label><input type="checkbox" id="rs-visible"> Publier sur Espace Revendeur (sinon, stock privé)</label></p>
<div class="rs-preview" id="rs-preview"></div><div class="flex"><button id="rs-save" type="submit">Enregistrer</button><button id="rs-cancel" type="button">Nouveau / annuler</button></div></form>
<p id="rs-msg" role="status"></p><h3>Pièces enregistrées</h3><div class="flex"><select id="rs-filter-type"><option value="">Tous les types</option>${types.map(t=>`<option>${t}</option>`).join("")}</select><input id="rs-filter" type="search" placeholder="Chercher nom, référence, modèle"><button id="rs-refresh" type="button">Actualiser</button></div>
<div class="rs-table"><table><thead><tr><th>Pièce / Type</th><th>Référence / PC</th><th>Entrées</th><th>Sorties</th><th>Restant</th><th>Prix public</th><th>Visibilité</th><th>Actions</th></tr></thead><tbody id="rs-rows"></tbody></table></div>
<section style="margin:20px 0"><h3>Journal des mouvements</h3><p id="rs-stock-value"></p><div class="flex"><button type="button" id="rs-history-refresh">Actualiser le journal</button><button type="button" id="rs-history-next">Page suivante</button><button type="button" id="rs-history-prev">Page précédente</button></div><p id="rs-history-status" role="status"></p><div class="rs-table"><table><thead><tr><th>Date</th><th>Pièce / Référence</th><th>Opération</th><th>Avant</th><th>Après</th><th>Variation</th><th>Prix avant / après (DA)</th></tr></thead><tbody id="rs-history-rows"></tbody></table></div></section><p><a href="./?categorie=espace-revendeur#products" target="_blank" rel="noopener">Voir l’espace public ↗</a></p>`;
const el=id=>document.getElementById("rs-"+id);let rows=[],editing=null,loading=null,busy=false;
const msg=(s,bad=false)=>{el("msg").textContent=s;el("msg").style.color=bad?"#b42318":""};
const money=n=>new Intl.NumberFormat("fr-DZ").format(Number(n))+" DA";
function preview(){el("price").disabled=!el("show-price").checked;el("price").required=el("show-price").checked;el("preview").textContent="Aperçu public : "+(el("name").value||"Nom de la pièce")+" · "+el("type").value+" · "+(el("ref").value||"Référence non renseignée")+" · "+(Number(el("stock").value)>0?"Disponible":"Rupture de stock")+" · "+(el("show-price").checked&&el("price").value!==""?money(el("price").value):"Prix sur demande")+" · "+(el("visible").checked?"Publiée":"Masquée");}
function reset(){editing=null;el("type").disabled=false;el("ref").readOnly=false;el("form").reset();el("heading").textContent="Ajouter une pièce";preview()}
function edit(p){editing=p.id;el("type").disabled=true;el("ref").readOnly=true;el("heading").textContent="Modifier une pièce";for(const [id,key] of [["name","name"],["type","part_type"],["ref","reference"],["models","compatible_models"],["stock","quantity"],["price","price_dzd"],["image","image_url"],["desc","description"]])el(id).value=p[key]??"";el("show-price").checked=p.show_price;el("visible").checked=p.is_published;preview();el("form").scrollIntoView({behavior:"smooth",block:"start"})}
function draw(){const priced=rows.filter(p=>p.price_dzd!=null);el("stock-value").textContent="Valeur du stock au prix public : "+money(priced.reduce((a,p)=>a+Number(p.quantity)*Number(p.price_dzd),0))+" · Sans prix : "+rows.filter(p=>p.price_dzd==null).reduce((a,p)=>a+Number(p.quantity),0)+" pièce(s)";types.forEach((t,i)=>{const items=rows.filter(p=>p.part_type===t);el("type-count-"+i).textContent=items.reduce((sum,p)=>sum+Number(p.quantity),0);el("type-flow-"+i).textContent="Entrées : "+items.reduce((sum,p)=>sum+Number(p.stock_in),0)+" · Sorties : "+items.reduce((sum,p)=>sum+Number(p.stock_out),0)});el("in").textContent="Entrées : "+rows.reduce((s,p)=>s+Number(p.stock_in),0);el("out").textContent="Sorties : "+rows.reduce((s,p)=>s+Number(p.stock_out),0);el("count").textContent="Références : "+rows.length;el("qty").textContent="Stock restant : "+rows.reduce((s,p)=>s+p.quantity,0);el("pub").textContent="Publiées : "+rows.filter(p=>p.is_published).length;const q=el("filter").value.trim().toLowerCase();const type=el("filter-type").value;const list=rows.filter(p=>(!type||p.part_type===type)&&[p.name,p.part_type,p.reference,p.compatible_models].join(" ").toLowerCase().includes(q));el("rows").innerHTML=list.length?list.map(p=>`<tr><td><strong>${esc(p.name)}</strong><br>${esc(p.part_type)}</td><td>${esc(p.reference||"—")}<br>${esc(p.compatible_models||"—")}</td><td>${p.stock_in}</td><td>${p.stock_out}</td><td><strong>${p.quantity}</strong></td><td>${p.show_price?money(p.price_dzd):"Sur demande"}</td><td>${p.is_published?"Publiée":"Masquée"}</td><td><div class="rs-actions"><button type="button" data-rs="edit" data-id="${p.id}">Modifier</button><button type="button" data-rs="toggle" data-id="${p.id}">${p.is_published?"Masquer":"Publier"}</button><button type="button" data-rs="plus" data-id="${p.id}">+1 entrée</button><button type="button" data-rs="minus" data-id="${p.id}" ${p.quantity<=0?"disabled":""}>−1 sortie</button></div></td></tr>`).join(""):'<tr><td colspan="8">Aucune pièce enregistrée. Ajoutez votre première pièce.</td></tr>'}
function load(){
 if(!db)return Promise.resolve(false);
 if(!loading)loading=readStock().finally(()=>{loading=null});
 return loading;
}
async function readStock(){msg("Chargement…");try{const all=[];for(let offset=0;;offset+=500){const {data,error}=await db.from("reseller_parts").select("*").in("part_type",types).order("created_at",{ascending:false}).order("id").range(offset,offset+499);if(error)throw error;all.push(...(data||[]));if(!data||data.length<500)break}rows=all;draw();msg("");historyPage=0;void loadHistory();return true}catch(e){rows=[];draw();msg(e.message||"Chargement impossible",true);return false}}
el("form").addEventListener("input",preview);el("form").addEventListener("change",preview);el("cancel").onclick=reset;el("refresh").onclick=load;el("filter").oninput=draw;el("filter-type").onchange=draw;
el("form").onsubmit=async e=>{e.preventDefault();if(busy)return;if(!db){msg("Connexion indisponible.",true);return}const show=el("show-price").checked,price=show?Number(el("price").value):null;const payload={name:el("name").value.trim(),part_type:el("type").value,reference:el("ref").value.trim(),compatible_models:el("models").value.trim(),quantity:Number(el("stock").value),price_dzd:price,show_price:show,image_url:el("image").value.trim(),description:el("desc").value.trim(),is_published:el("visible").checked,updated_at:new Date().toISOString()};if(!types.includes(payload.part_type)||!payload.name||!payload.reference||(!editing&&payload.quantity<1)||!Number.isInteger(payload.quantity)||payload.quantity<0||(show&&(!el("price").value||!Number.isFinite(price)||price<0))||(payload.image_url&&!/^https:\/\//i.test(payload.image_url))){msg("Vérifiez les champs.",true);return}busy=true;el("save").disabled=true;try{const {data,error}=editing?await db.from("reseller_parts").update(payload).eq("id",editing).select("id").single():await db.rpc("add_reseller_stock",{p:payload});if(error||!data)throw error||Error("Enregistrement impossible");reset();
 el("filter").value="";el("filter-type").value="";
 if(loading)await loading;
 const ok=await load();
 const saved=ok&&rows.find(row=>row.id===(data.id??data));
 if(saved){
   msg("Enregistré : "+saved.reference+" · Stock : "+saved.quantity+" · "+(saved.is_published?(saved.quantity>0?"Publiée":"Rupture de stock"):"Privée — utilisez Modifier pour la publier."));
 }else{
   msg("Enregistrement confirmé. Actualisez le stock pour vérifier la quantité. Ne soumettez pas à nouveau.",true);
 }}catch(e){msg(e.message||"Enregistrement impossible",true)}finally{busy=false;el("save").disabled=false}};
el("rows").onclick=async e=>{const b=e.target.closest("[data-rs]");if(!b||busy)return;const p=rows.find(x=>x.id===b.dataset.id);if(!p)return;if(b.dataset.rs==="edit"){edit(p);return}if(b.dataset.rs==="plus"||b.dataset.rs==="minus"){busy=true;b.disabled=true;try{const {data,error}=await db.rpc("adjust_reseller_quantity",{p_id:p.id,p_delta:b.dataset.rs==="plus"?1:-1});if(error||data==null)throw error||Error("Stock insuffisant ou modification impossible");if(editing===p.id)reset();await load();msg("Mouvement enregistré. Stock restant : "+data)}catch(e){msg(e.message||"Mouvement impossible",true)}finally{busy=false;b.disabled=false}return}busy=true;b.disabled=true;try{const query=db.from("reseller_parts").update({is_published:!p.is_published,updated_at:new Date().toISOString()}).eq("id",p.id);const {data,error}=await query.select("id").single();if(error||!data)throw error||Error("Modification impossible");if(editing===p.id)reset();await load();msg("Stock mis à jour.")}catch(e){msg(e.message||"Modification impossible",true)}finally{busy=false;b.disabled=false}};
function extractPartRefs(text){
 const out=new Map();
 const clean=v=>v.trim().replace(/[.,;:]+$/,"").toUpperCase();
 for(const line of String(text||"").split(/\r?\n/)){
  const rx=/(?:\b(?:FRU(?:\s*P\s*\/?\s*N)?|P\s*\/\s*N|PART\s*(?:NO\.?|NUMBER)|SPARE\s*(?:P\s*\/?\s*N|NO\.?|NUMBER)?|SPS|DP\s*\/?\s*N|MODEL(?:\s*(?:NO\.?|NUMBER))?|TYPE|REF(?:ERENCE)?\.?)\s*[:#=]?\s*)([A-Z0-9][A-Z0-9._/-]{3,39})(?=\s|$|[,;])/gi;
  for(const m of line.matchAll(rx)){
   const v=clean(m[1]);if(/\d/.test(v)&&! /^\d{10,}$/.test(v)&&! /^(?:20\d\d[-/.]\d\d|https?)/i.test(v))out.set(v,true);
  }
 }
 return [...out.keys()];
}

let scanBusy=false, scanCandidates=[];
const refKey=v=>String(v||"").trim().toUpperCase();
function scanMessage(value){el("scan-status").textContent=value}
function renderScanCandidates(){
 const select=el("scan-candidates");select.replaceChildren();
 const empty=document.createElement("option");empty.value="";empty.textContent="Choisir la référence vérifiée";select.append(empty);
 for(const candidate of scanCandidates){const opt=document.createElement("option");opt.value=candidate;const hit=rows.find(p=>p.part_type===el("type").value&&refKey(p.reference)===refKey(candidate));opt.textContent=candidate+(hit?" — Stock : "+hit.quantity:" — À vérifier");select.append(opt)}
 if(scanCandidates.length===1)select.value=scanCandidates[0];
 el("scan-use").disabled=!select.value;
 scanMatch();
}
function scanMatch(){
 const val=el("scan-candidates").value;const hit=rows.find(p=>p.part_type===el("type").value&&refKey(p.reference)===refKey(val));
 el("scan-match").textContent=!val?"":hit?"Fiche existante : "+hit.name+" · "+hit.quantity+" en stock. Ajouter 1 → "+(hit.quantity+1):"Aucune fiche correspondante dans le stock chargé. Vérifiez la référence avant de créer la fiche.";
}
function withTimeout(p,ms){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Délai de lecture dépassé")),ms);Promise.resolve(p).then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})})}
let ocrLoading;
function loadPartOCR(){if(window.Tesseract)return Promise.resolve();if(!ocrLoading)ocrLoading=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js";script.onload=resolve;script.onerror=()=>{script.remove();ocrLoading=null;reject(Error("OCR indisponible"))};document.head.append(script)});return ocrLoading}
async function scanPart(file){
 if(!file||scanBusy)return;if(editing){scanMessage("Terminez la modification ou cliquez sur Nouveau avant de scanner.");return}
 scanBusy=true;el("scan-file").disabled=el("scan-gallery").disabled=true;scanCandidates=[];renderScanCandidates();el("scan-raw").textContent="";scanMessage("Lecture de l’étiquette…");let worker,url,abandoned=false;
 try{
  if(!file.type.startsWith("image/")||file.size>25*1024*1024)throw Error("Choisissez une image de moins de 25 Mo.");
  url=URL.createObjectURL(file);const img=new Image();img.src=url;await withTimeout(img.decode(),15000);const canvas=document.createElement("canvas");const scale=Math.min(1,2600/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
  const known=new Set(rows.filter(p=>p.part_type===el("type").value).map(p=>refKey(p.reference)));
  const refs=new Set();try{for(const code of await withTimeout(window.MonPanierVision.readCodes(canvas),15000)){const value=refKey(code);if(known.has(value))refs.add(value);for(const v of extractPartRefs(code))refs.add(v)}}catch(_){}
  let raw="";
  try{
   await withTimeout(loadPartOCR(),20000);
   const pending=window.Tesseract.createWorker("eng",1,{logger:m=>{if(scanBusy&&m.status==="recognizing text")scanMessage("Lecture OCR : "+Math.round(m.progress*100)+" %")}});
   pending.then(w=>{if(abandoned)w.terminate()},()=>{});
   worker=await withTimeout(pending,30000);
   await worker.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});
   for(const pass of [{mode:"gray",angle:0},{mode:"sharpen",angle:0},{mode:"adaptive",angle:0},{mode:"gray",angle:90},{mode:"gray",angle:270},{mode:"gray",angle:180}]){
    const base=pass.angle?window.MonPanierVision.rotate(canvas,pass.angle):canvas;
    const variant=window.MonPanierVision.imageVariant(base,{mode:pass.mode,target:2000});
    const result=await withTimeout(worker.recognize(variant),35000);raw+="\n"+(result.data.text||"");
    for(const v of extractPartRefs(raw))refs.add(v);
    for(const token of raw.toUpperCase().match(/[A-Z0-9][A-Z0-9._/-]{3,39}/g)||[])if(known.has(token))refs.add(token);
    if([...refs].some(v=>known.has(v))||refs.size===1&&pass.mode!=="gray"&&pass.angle===0)break;
   }
  }catch(e){if(!refs.size)throw e}
  el("scan-raw").textContent=raw.trim();scanCandidates=[...refs];renderScanCandidates();
  scanMessage(refs.size?"Référence(s) détectée(s). Vérifiez le P/N ou FRU sur l’étiquette avant de confirmer. Aucun mouvement enregistré.":"Aucune référence fiable détectée. Reprenez la photo ou saisissez la référence exacte.");
 }catch(e){scanMessage(e.message||"Lecture impossible. Saisissez la référence manuellement.")}
 finally{abandoned=true;if(worker)try{await worker.terminate()}catch(_){}if(url)URL.revokeObjectURL(url);scanBusy=false;el("scan-file").disabled=el("scan-gallery").disabled=false;el("scan-file").value=el("scan-gallery").value=""}
}
el("scan-file").onchange=()=>scanPart(el("scan-file").files[0]);
el("scan-gallery").onchange=()=>scanPart(el("scan-gallery").files[0]);
el("scan-candidates").onchange=()=>{el("scan-use").disabled=!el("scan-candidates").value;scanMatch()};
el("type").addEventListener("change",()=>{if(scanCandidates.length)renderScanCandidates()});
el("scan-use").onclick=()=>{
 if(editing||busy)return;const ref=el("scan-candidates").value;if(!ref)return;
 const hit=rows.find(p=>p.part_type===el("type").value&&refKey(p.reference)===refKey(ref));
 el("ref").value=hit?.reference||ref;el("name").value=hit?.name||el("type").value+" "+ref;el("models").value=hit?.compatible_models||"";el("stock").value="1";preview();
 scanMessage(hit?"Fiche retrouvée. Vérifiez puis cliquez sur Enregistrer pour ajouter une pièce.":"Nouvelle référence. Complétez la fiche et cliquez sur Enregistrer.");
 el("ref").focus();
};

let historyPage=0,historyBusy=false;async function loadHistory(){if(historyBusy)return;historyBusy=true;const status=el("history-status");status.textContent="Chargement…";try{const {data,error}=await db.from("reseller_stock_history").select("id,part_type,reference,changed_at,operation,old_quantity,new_quantity,old_price,new_price").order("id",{ascending:false}).range(historyPage*50,historyPage*50+50);if(error)throw error;const list=data||[];el("history-rows").innerHTML=list.slice(0,50).map(p=>`<tr><td>${esc(new Date(p.changed_at).toLocaleString("fr-DZ"))}</td><td>${esc(p.part_type)} · ${esc(p.reference)}</td><td>${esc(p.operation)}</td><td>${esc(p.old_quantity)}</td><td>${esc(p.new_quantity)}</td><td>${Number(p.new_quantity)-Number(p.old_quantity)}</td><td>${p.old_price==null?"—":esc(money(p.old_price))} → ${p.new_price==null?"—":esc(money(p.new_price))}</td></tr>`).join("")||'<tr><td colspan="7">Aucun mouvement enregistré.</td></tr>';el("history-next").disabled=list.length<=50;el("history-prev").disabled=historyPage===0;status.textContent="Page "+(historyPage+1)+" · Historique depuis activation du journal."}catch(e){el("history-rows").replaceChildren();status.textContent=e.message||"Journal indisponible"}finally{historyBusy=false}}el("history-refresh").onclick=()=>{historyPage=0;loadHistory()};el("history-next").onclick=()=>{if(!historyBusy){historyPage++;loadHistory()}};el("history-prev").onclick=()=>{if(!historyBusy&&historyPage>0){historyPage--;loadHistory()}};reset();window.MonPanierResellerAdmin={load,newEntry(){if(!busy){reset();msg("")}}};if(!document.getElementById("view-reseller").classList.contains("hidden"))load();
})();