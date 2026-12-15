(() => {
 "use strict";
 const host=document.getElementById("pc-library-host");
 if(!host||typeof db==="undefined"||!db)return;
 const panel=document.createElement("section");
 panel.className="pc-model-library";
 panel.innerHTML=`
  <label for="pc-library-search">Modèle, marque ou référence</label>
  <div class="pc-search-field"><input id="pc-library-search" type="search" maxlength="80" placeholder="Ex. Acer Aspire 5, A514-33, 20L60016GE" autocomplete="off"></div>
  <div class="pc-search-actions"><button type="button" data-search>Rechercher</button><button type="button" data-clear>Effacer</button></div>
  <p role="status" aria-live="polite">Saisissez au moins 2 caractères ou scannez une étiquette.</p>
  <ul aria-label="Résultats de recherche"></ul>
  <div data-pc-model-details hidden></div>`;
 host.append(panel);
 const search=panel.querySelector("input");
 const status=panel.querySelector('[role="status"]');
 const results=panel.querySelector("ul");
 const details=panel.querySelector("[data-pc-model-details]");
 const columns="reference,brand,model,reference_kind,battery,screen,keyboard,carcasse,source";
 const partFields=[["battery","Batterie"],["screen","Écran"],["keyboard","Clavier"],["carcasse","Carcasse"]];
 let version=0,timer,indexPromise=null,indexTime=0;
 async function catalogIndex(){if(indexPromise&&Date.now()-indexTime<300000)return indexPromise;indexTime=Date.now();indexPromise=(async()=>{const rows=[];for(let start=0;start<20000;start+=500){const {data,error}=await db.from("pc_model_references").select(columns).order("reference").order("brand").order("model").range(start,start+499).abortSignal(AbortSignal.timeout(8000));if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)break;}return rows})().catch(e=>{indexPromise=null;throw e});return indexPromise}
 async function resolveOCR(values){try{return window.MonPanierVision.match(values,await catalogIndex())}catch{return []}}
 const fullName=row=>row.model.toLowerCase().startsWith(row.brand.toLowerCase()+" ")?row.model:row.brand+" "+row.model;
 const normalize=value=>String(value??"").normalize("NFKC").trim().toUpperCase().replace(/[‐‑‒–—−]/g,"-");
 const exactCache=new Map();
 async function exact(references){
  const codes=[...new Set(references.map(normalize))].filter(ref=>/^[A-Z0-9][A-Z0-9-]{2,64}$/.test(ref)).sort().slice(0,60);
  if(!codes.length)return [];
  const key=codes.join("|"),now=Date.now(),cached=exactCache.get(key);
  if(cached&&cached.until>now)return cached.promise;
  if(exactCache.size>=150)exactCache.delete(exactCache.keys().next().value);
  const entry={until:now+30000,promise:null};
  entry.promise=(async()=>{
   const {data,error}=await db.from("pc_model_references").select(columns).in("reference",codes).abortSignal(AbortSignal.timeout(6000));
   if(error)throw error;
   const rows=(data||[]).map(row=>({ref:row.reference,name:fullName(row),row}));
   entry.until=Date.now()+(rows.length?30000:3000);
   return rows;
  })().catch(()=>{if(exactCache.get(key)===entry)exactCache.delete(key);return []});
  exactCache.set(key,entry);
  return entry.promise;
 }
 function show(row){
  details.replaceChildren();details.hidden=!row;
  if(!row)return;
  const title=document.createElement("strong");title.textContent=fullName(row);details.append(title);if(row.reference&&row.reference_kind!=="recognized_name"){const technical=document.createElement("details"),summary=document.createElement("summary"),code=document.createElement("p");summary.textContent="Référence technique";code.textContent=row.reference;technical.append(summary,code);details.append(technical)}
  const warning=document.createElement("p");
  warning.textContent=row.reference_kind==="recognized_name"?(row.scan_confidence<75?"Nom probable détecté sur la photo. Confirmez le modèle sur l’étiquette. Les références des pièces ne sont pas vérifiées.":"Nom détecté sur la photo. Configuration exacte et références de pièces non confirmées.") : row.reference_kind==="series"?"Série : options indicatives, non garanties pour chaque variante. Vérifiez la pièce avant achat.":"Configuration identifiée : caractéristiques d’origine disponibles, pas forcément les numéros FRU exacts.";
  details.append(warning);
  const specs=document.createElement("dl");
  for(const [key,name] of partFields){
   const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=name;
   dd.textContent=row[key]||"Non documenté — vérifier la référence sur la pièce";
   specs.append(dt,dd);
  }
  details.append(specs);
  const form=document.createElement("form");
  form.innerHTML='<h3>Ajouter les pièces au stock</h3><p>Cochez uniquement les pièces présentes. Confirmez la référence fabricant exacte sur chaque pièce, puis indiquez le prix public et la quantité. Le prix saisi remplace le prix public existant de la même référence.</p><div data-batch-rows></div><p data-batch-total></p><button class="primary" type="submit">Enregistrer les pièces sélectionnées</button><p role="status" data-batch-status></p>';
  const rows=form.querySelector("[data-batch-rows]");
  for(const [key,type] of [["screen","Dalle"],["keyboard","Clavier"],["battery","Batterie"],["carcasse","Carcasse"]]){
   const box=document.createElement("fieldset");box.style.cssText="border:1px solid #edc6a6;border-radius:10px;margin:10px 0;padding:12px";
   box.innerHTML='<legend><label style="display:flex;align-items:center"><input type="checkbox" style="width:auto" data-selected> '+type+'</label></legend><p data-spec></p><div class="fields"><label>Référence fabricant<input data-ref maxlength="150" placeholder="P/N ou FRU exact"></label><label>Quantité<input data-qty type="number" min="1" max="1000000" step="1" value="1"></label><label>Prix unitaire (DA)<input data-price type="number" min="0" max="9999999999.99" step=".01"></label></div>';
   box.dataset.type=type;box.querySelector("[data-spec]").textContent=row[key]||"À vérifier sur la pièce";rows.append(box);
   const check=box.querySelector("[data-selected]");
   const fields=box.querySelectorAll("input:not([data-selected])");
   const sync=()=>fields.forEach(x=>{x.disabled=!check.checked;x.required=check.checked});
   check.onchange=sync;sync();
  }
  const getItems=()=>Array.from(rows.children).filter(b=>b.querySelector("[data-selected]").checked).map(b=>({part_type:b.dataset.type,name:b.dataset.type+" "+fullName(row),reference:b.querySelector("[data-ref]").value.trim(),compatible_models:fullName(row),quantity:Number(b.querySelector("[data-qty]").value),price_dzd:b.querySelector("[data-price]").value===""?null:Number(b.querySelector("[data-price]").value),description:b.querySelector("[data-spec]").textContent}));
  const total=()=>{const items=getItems();form.querySelector("[data-batch-total]").textContent="Total : "+items.reduce((a,p)=>a+p.quantity,0)+" pièce(s) · "+new Intl.NumberFormat("fr-DZ").format(items.reduce((a,p)=>a+p.quantity*(p.price_dzd||0),0))+" DA (valeur de vente)";};
  form.addEventListener("input",total);form.addEventListener("change",total);total();
  let saving=false;
  form.onsubmit=async e=>{e.preventDefault();if(saving)return;const items=getItems(),msg=form.querySelector("[data-batch-status]"),button=form.querySelector("button[type=submit]");if(!items.length||items.some(p=>!p.reference||p.price_dzd===null||!Number.isInteger(p.quantity)||p.quantity<1)){msg.textContent="Sélectionnez et complétez les pièces.";return}if(!confirm("Ajouter ces pièces au stock et publier leurs prix ?"))return;saving=true;button.disabled=true;try{const {data,error}=await db.rpc("add_reseller_batch",{p_items:items});if(error||data!==items.length)throw error||Error("Enregistrement non confirmé");msg.textContent=data+" type(s) de pièces enregistré(s) et publié(s).";for(const b of rows.children){const c=b.querySelector("[data-selected]");c.checked=false;c.onchange()}total();await window.MonPanierResellerAdmin?.load()}catch(err){msg.textContent=err.message||"Enregistrement impossible. Vérifiez le stock avant de réessayer."}finally{saving=false;button.disabled=false}};
  details.append(form);
  if(/^https:\/\//i.test(row.source)){
   const link=document.createElement("a");link.href=row.source;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Consulter la fiche source";details.append(link);
  }else if(row.source){
   const source=document.createElement("small");source.textContent="Source : "+row.source;details.append(source);
  }
  if(partFields.some(([key])=>!row[key])){
   const missing=document.createElement("p");missing.textContent="Fiche incomplète : aucune référence de pièce n’est inventée.";details.append(missing);
  }
 }
 const nameKey=s=>String(s||"").normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g,"");
 function matchScannedRow(row,index){
  const brand=nameKey(row.brand),model=nameKey(row.model),ref=nameKey(row.reference),full=nameKey(fullName(row));
  const sameBrand=index.filter(r=>nameKey(r.brand)===brand);
  const exact=sameBrand.filter(r=>ref&&nameKey(r.reference)===ref);
  const byName=sameBrand.filter(r=>nameKey(r.model)===model||nameKey(fullName(r))===full||nameKey(r.reference)===model);
  return [...new Set([...exact,...byName])];
 }
 function listConfigurations(matches,selected){
  for(const match of matches){
   if(match===selected)continue;
   const li=document.createElement("li"),b=document.createElement("button");
   b.type="button";
   b.textContent=fullName(match)+" — "+match.reference+" · "+(match.reference_kind==="series"?"Série":"Configuration");
   b.onclick=()=>choose(match);li.append(b);results.append(li);
  }
 }
 async function choose(row){
  const id=++version;clearTimeout(timer);search.value=fullName(row);results.replaceChildren();details.hidden=true;
  status.textContent="Recherche des pièces dans la bibliothèque PC…";
  if(row.reference_kind!=="recognized_name"){show(row);status.textContent="Modèle sélectionné depuis la bibliothèque.";return}
  try{
   const index=await catalogIndex();if(id!==version)return;
   const matches=matchScannedRow(row,index);
   const series=matches.filter(r=>r.reference_kind==="series");
   if(series.length===1){
    show(series[0]);listConfigurations(matches,series[0]);
    status.textContent=matches.length>1?"Série retrouvée — choisissez la configuration exacte ci-dessus pour ses pièces.":"Série retrouvée — vérifiez les variantes.";return;
   }
   if(matches.length===1&&nameKey(matches[0].reference)===nameKey(row.reference)){show(matches[0]);status.textContent="Référence retrouvée.";return}
   if(matches.length){
    show(row);
    status.textContent="Modèle reconnu. Confirmez la configuration pour afficher les pièces.";
    listConfigurations(matches,null);return;
   }
   show(row);status.textContent="Nom reconnu, mais aucune fiche de pièces correspondante dans la bibliothèque.";
  }catch(e){if(id===version){show(row);status.textContent="Bibliothèque indisponible. Réessayez."}}
 }
 const literalName=value=>normalize(value).replace(/\s+/g," ");
 function findCatalog(term,rows){
  const q=nameKey(term),literal=literalName(term);if(q.length<2)return {rows:[],exact:false,total:0};
  const pack=(found,exact=false)=>({rows:found.slice(0,50),exact:exact&&found.length===1,total:found.length});
  const strict=rows.filter(row=>literalName(row.reference)===literal);
  if(strict.length)return pack(strict,true);
  const byName=rows.filter(row=>literalName(fullName(row))===literal||literalName(row.model)===literal);
  if(byName.length)return pack(byName);
  // Formatting or punctuation variants are suggestions, not confirmed references.
  const near=rows.filter(row=>nameKey(row.reference)===q||nameKey(fullName(row))===q||nameKey(row.model)===q);
  if(near.length)return pack(near);
  return pack(rows.filter(row=>nameKey(row.reference).includes(q)||nameKey(fullName(row)).includes(q)));
 }
 async function lookup(term){
  const direct=await exact([term]);
  const rows=direct.map(hit=>hit.row);
  if(rows.length)return {rows,exact:rows.length===1,total:rows.length};
  return findCatalog(term,await catalogIndex());
 }
 async function run(term,id){
  try{
   const found=await lookup(term);
   if(id!==version)return;
   const rows=found.rows;
   status.textContent=found.total?found.total+" résultat(s)"+(found.total>rows.length?" — affinez la recherche.":"."):"Aucun modèle trouvé. Vérifiez la référence ou essayez un nom de série.";
   if(found.exact){choose(rows[0]);return}
   if(rows.length===1&&(literalName(fullName(rows[0]))===literalName(term)||literalName(rows[0].model)===literalName(term))){choose(rows[0]);return}
   listConfigurations(rows,null);
  }catch{if(id===version)status.textContent="Bibliothèque temporairement indisponible. Réessayez ou vérifiez votre connexion."}
 }
 function schedule(immediate=false){
  const id=++version;clearTimeout(timer);results.replaceChildren();show(null);
  const term=search.value.trim();
  if(term.length<2){status.textContent="Saisissez au moins 2 caractères ou scannez une étiquette.";return}
  status.textContent="Recherche…";
  if(immediate)run(term,id);else timer=setTimeout(()=>run(term,id),180);
 }
 search.addEventListener("input",event=>{if(event.detail?.pcModel)choose(event.detail.pcModel);else schedule()});
 search.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();schedule(true)}});
 panel.querySelector("[data-search]").onclick=()=>schedule(true);
 panel.querySelector("[data-clear]").onclick=()=>{search.value="";schedule();search.focus()};
 window.MonPanierPCModels={exact,show,fullName,resolveOCR,catalogIndex,lookup,acceptScan:choose};
})();