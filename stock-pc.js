(() => {
 const admin = document.querySelector('[data-tab="stock"]');
 const host = admin?.parentElement || document.querySelector('main');
 if (!host) return;
 const title = admin ? 'Stock PC' : 'Service Revendeur';
 const btn = document.createElement('button');
 btn.type='button'; btn.textContent=title; if(admin)host.append(btn);
 else {
  btn.style.cssText="display:block;margin:12px auto;padding:10px 24px;border-radius:24px;background:#272338;color:white;cursor:pointer";
  host.prepend(btn);
 }
 const box=document.createElement('dialog');
 box.id='pc-stock';
 box.innerHTML=`<style>
 #pc-stock{width:min(920px,94vw);height:85vh;max-width:96vw;padding:20px;border:none;border-radius:18px;background:#f6f7fa;color:#242535;font:15px/1.5 system-ui;box-sizing:border-box;overflow:auto}
 #pc-stock::backdrop{background:#11152acc}
 #pc-stock :is(form,article,section){display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:10px 0}
 #pc-stock article,#pc-stock details{background:white;border:1px solid #dedfe6;padding:12px;border-radius:10px;margin-bottom:8px}
 #pc-stock :is(button,input,select){width:auto;max-width:100%;border:1px solid #d8dae2;border-radius:8px;padding:9px;font:inherit;background:white;color:inherit}
 #pc-stock :is(button,summary){cursor:pointer;font-weight:600}
 #pc-stock button[type=submit]{background:#272338;color:white}
 #pc-stock strong{margin-right:auto}
 #pc-stock output{display:block;position:sticky;top:0;background:#fff3df;color:#713b00}
 #pc-stock input[type=number]{width:120px}
 </style><section><strong>${title}</strong><button type="button">Fermer ×</button></section>
 ${admin ? '<form id="pc-new"><input required minlength="2" maxlength="120" list="pc-models" placeholder="Marque et modèle exact" aria-label="Modèle"><input maxlength="100" placeholder="N° série (privé, facultatif)" aria-label="Numéro de série"><button type="submit">Ajouter un PC</button></form><datalist id="pc-models"></datalist><aside id="pc-guide" aria-live="polite"></aside>' : ''}
 <input type="search" aria-label="Filtrer" placeholder="Modèle, pièce, référence…">
 <output role="status"></output><div></div>`;
 document.body.append(box);
 const find=s=>box.querySelector(s), list=box.lastElementChild, msg=find('output'), search=find('[type=search]');
 let client, records=[],version=0;
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const money=p=>p.price?.toLocaleString('fr-FR')+' DA';
 const norm=s=>s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 const statuses=['À vérifier','Disponible','Réservée','Défectueuse','Manquante'];
 const kinds=['Batterie','Écran','Clavier'];
 const modelName='Acer Aspire 5 A515-56';
 const key=m=>['acer aspire 5 a515-56','acer a515-56','a515-56'].includes(norm(m))?norm(modelName):norm(m);
 const source='https://www.ipc-computer.fr/acer/notebook/aspire-serie/5/aspire-5-a515-56/';
 const catalog={
  Batterie:[['AP20CBL · 53 Wh · 11,55 V','batterie-77720410']],
  Écran:[['IPS · 1920 × 1080 · mat · 60 Hz',''],['TN · 1920 × 1080 · mat · 60 Hz','ecran-76975352']],
  Clavier:[['DE avec ou sans rétroéclairage · topcase',''],['US rétroéclairé · topcase','']]
 };
 function verified(model,kind){
  return [...new Set(records.filter(x=>key(x.model)===key(model)).flatMap(x=>x.pc_parts
   .filter(y=>y.kind===kind&&y.review==='Vérifiée'&&y.reference&&y.reference.trim()===y.expected_ref?.trim())
   .map(y=>y.reference)))];
 }
 function guide(model){
  if(!model.trim())return 'Saisissez le modèle exact, par exemple A515-56.';
  const known=key(model)===key(modelName);
  return '<b>'+esc(known?modelName:model)+' · À confirmer sur chaque pièce</b>'+kinds.map(kind=>{
   const refs=verified(model,kind);
   const options=known?catalog[kind].map(([label,path])=>`<a target="_blank" rel="noopener noreferrer" href="${source+path}">${label} ↗</a>`):[];
   if(refs.length)options.push('Déjà contrôlé sur ce modèle : '+refs.map(esc).join(', '));
   return `<p><b>${kind}</b> · ${options.join(' / ')||'Aucune référence vérifiée'}</p>`;
  }).join('');
 }
 function preview(){
  if(admin)find('#pc-guide').innerHTML=guide(find('#pc-new input').value);
 }
 if(admin)find('#pc-new input').oninput=preview;
 function render(){
  if(admin){
   find('#pc-models').innerHTML=[...new Set([modelName,...records.map(x=>x.model)])].map(m=>'<option value="'+esc(m)+'"></option>').join('');
   preview();
  }
  const q=norm(search.value), matches=s=>norm(s).includes(q);
  const opened=new Set([...list.querySelectorAll('details[open]')].map(d=>d.id));
  list.innerHTML=records.map(u=>{
   if(!admin) return matches([u.model,u.kind,u.reference].join(' '))?
    `<article><strong>${esc(u.kind)} · ${esc(u.reference)}</strong>${esc(u.model)} <b>${money(u)}</b></article>`:'';
   const parts=u.pc_parts.filter(p=>matches([u.model,u.serial,p.kind,p.reference,p.state].join(' ')));
   if(q&&!parts.length)return '';
   const sold=parts.filter(p=>p.state==='Vendue');
   const rows=parts.filter(p=>p.state!=='Vendue').map(p=>{
    const refs=verified(u.model,p.kind);
    return `<form data-id="${p.id}"><strong>${esc(p.kind)}</strong>
    <input aria-label="Référence" placeholder="P/N sur la pièce" list="r${p.id}" value="${esc(p.reference)}">
    <datalist id="r${p.id}">${[...refs].map(r=>'<option value="'+esc(r)+'"></option>').join('')}</datalist>
    <input type="number" aria-label="Prix DA" placeholder="Prix DA" min="1" value="${p.price??''}">
    <select aria-label="État">${statuses.map(s=>'<option '+(s===p.state?'selected':'')+'>'+s+'</option>').join('')}</select>
    <details style="width:100%"><summary>Contrôle · ${esc(p.review)}</summary>
    <p>Consultez la fiche constructeur avec le numéro de série si disponible. Sinon, indiquez le document technique utilisé.</p>
    <input name="sourceNote" placeholder="Source et modèle vérifiés" value="${esc(p.source_note)}">
    <input name="expected" placeholder="P/N selon la source" value="${esc(p.expected_ref)}">
    <label>Photo privée de l’étiquette (5 Mo)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
    ${p.label_path?'<button type="button" data-photo="'+esc(p.label_path)+'">Voir la photo</button>':''}
    <select name="review" aria-label="Contrôle">${['À vérifier','Vérifiée','Incompatible'].map(s=>'<option '+(s===p.review?'selected':'')+'>'+s+'</option>').join('')}</select>
    </details>
    <button type="submit">Enregistrer</button>${['Disponible','Réservée'].includes(p.state)?'<button type="submit" value="sell">Vendre</button>':''}</form>`;
   }).join('');
   return `<details id="u${u.id}" ${opened.has('u'+u.id)||q||records.length===1?'open':''}><summary>${esc(u.model)} · ${esc(u.serial||u.id.slice(0,8))} · ${u.pc_parts.filter(p=>p.state==='Disponible').length} disponible(s)</summary>
   <details><summary>Compatibilité et sources</summary>${guide(u.model)}</details>${rows}
   ${sold.length?'<h4>Historique des ventes</h4>':''}${sold.map(p=>'<p>Vendue · '+esc(p.kind)+' · '+esc(p.reference)+' · '+money(p)+' · '+new Date(p.sold_at).toLocaleString('fr-FR')+'</p>').join('')}</details>`;
  }).join('')||'<p>Aucun résultat.</p>';
 }
 async function refresh(){
  const v=++version;
  const {data,error}=await (admin?client.from('pc_units').select('*,pc_parts(*)').order('created_at',{ascending:false}):client.from('pc_offers').select('*').order('kind'));
  if(v!==version||!box.open)return;
  if(error){list.replaceChildren();msg.textContent='Stock indisponible. Réessayez.';return}
  records=data;render();
 }
 search.oninput=render;
 find('button').onclick=()=>box.close();
 let timer;
 box.onclose=()=>{clearInterval(timer);records=[];list.replaceChildren();search.value='';version++};
 btn.onclick=()=>{
  const c=window.MONPANIER_SUPABASE;
  box.showModal();msg.textContent='';list.textContent='Chargement…';
  client=admin?db:(client||window.supabase.createClient(c.url,c.anonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}));
  refresh();if(!admin)timer=setInterval(refresh,15000);
 };
 if(!admin)return;
 list.onclick=async e=>{
  const path=e.target.dataset.photo;
  if(!path)return;
  const {data,error}=await client.storage.from('pc-labels').createSignedUrl(path,60);
  if(error){msg.textContent='Photo inaccessible.';return}
  const img=document.createElement('img');
  img.src=data.signedUrl;img.alt='Étiquette';img.style.maxWidth='100%';
  e.target.replaceWith(img);
 };
 box.onsubmit=async e=>{
  e.preventDefault();
  const f=e.target,[a,b,c]=f.elements,{unit,id}=f.dataset;
  let request,notice='Stock mis à jour.';
  if(f.id==='pc-new'){
   if(!a.value.trim())return;
   request=client.from('pc_units').insert({model:a.value.trim(),serial:b.value.trim()||null});
  }else if(unit){
   request=client.from('pc_parts').insert({unit_id:unit,kind:a.value.trim()});
  }else{
   const part=records.flatMap(u=>u.pc_parts).find(p=>p.id===id);
   const sell=e.submitter?.value==='sell',state=sell?'Vendue':c.value;
   if(['Disponible','Réservée','Vendue'].includes(state)&&(!a.value.trim()||!b.value)){msg.textContent='Précisez la référence et le prix.';return}
   if(sell){
    if(!confirm('Confirmer la vente de '+part.kind+' · '+a.value+' à '+b.value+' DA ?'))return;
    notice=part.kind+' vendue. Retirée du stock et du catalogue.';
   }
   const fields=f.elements, file=fields.photo.files[0],source_note=fields.sourceNote.value.trim(),expected_ref=fields.expected.value.trim();
   let review=fields.review.value,label_path=part.label_path;
   const trading=['Disponible','Réservée','Vendue'].includes(state);
   if(trading&&review!=='Vérifiée'){msg.textContent='Ouvrez Contrôle et vérifiez la pièce avant publication.';return}
   if(review==='Vérifiée'){
    if(!a.value.trim()||expected_ref.toUpperCase()!==a.value.trim().toUpperCase()||source_note.length<5||(!file&&!label_path)){
     msg.textContent='Vérification refusée. Source, photo et deux P/N identiques requis.';return
    }
    if((file||part.review!==review||part.reference!==a.value.trim()||part.expected_ref!==expected_ref||part.source_note!==source_note)&&!confirm('Je confirme avoir comparé le P/N à la source, contrôlé la présence et testé cette pièce.'))return;
   }
   if(file){
    if(f.inert)return;
    if(file.size>5242880||!['image/jpeg','image/png','image/webp'].includes(file.type)){msg.textContent='Photo JPG, PNG ou WebP de 5 Mo maximum.';return}
    label_path=id+'/'+crypto.randomUUID()+'.'+file.type.split('/')[1];
    f.inert=true;
    const upload=await client.storage.from('pc-labels').upload(label_path,file);
    f.inert=false;
    if(upload.error){msg.textContent='Envoi de la photo impossible.';return}
   }
   request=client.from('pc_parts').update({review,label_path,source_note,expected_ref,reference:a.value.trim(),price:Number(b.value)||null,state}).eq('id',id).eq('state',part.state).select('id').single();
  }
  if(f.inert)return;
  f.inert=true;
  const {error}=await request;
  f.inert=false;
  if(error){msg.textContent=error.code==='23505'?'Numéro de série déjà enregistré.':'Échec. Vérifiez les champs ou rechargez le stock.';return}
  f.reset();msg.textContent=notice;await refresh();
 };
})();
