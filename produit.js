/* Product page for Mon Panier Informatique. Each product has its own shareable URL. */
(() => {
"use strict";
const $=selector=>document.querySelector(selector);
const $id=id=>document.getElementById(id);
const names={laptops:"PC portables",desktops:"PC de bureau",accessories:"Accessoires"};
const demo=Array.isArray(window.MONPANIER_DEMO_PRODUCTS)?window.MONPANIER_DEMO_PRODUCTS:[];
const params=new URL(location.href).searchParams;
const id=params.get("produit")||params.get("id");
const cfg=window.MONPANIER_SUPABASE||{};
const db=cfg.url&&cfg.anonKey&&window.supabase?window.supabase.createClient(cfg.url,cfg.anonKey):null;
const money=n=>new Intl.NumberFormat("fr-DZ").format(Number(n))+" DA";
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const productSpecial={
  "thinkpad-i5-5":{id:"thinkpad-i5-5",name:"Lenovo ThinkPad – Intel Core i5 (5e génération)",category:"laptops",
    specs:"Intel Core i5 (5e génération) • 8 Go RAM • SSD 120 Go",price:32000,
    image_url:"./images/lenovo-thinkpad-i5-5e.svg",inquiryOnly:true,stock:null,
    note:"Prix indiqué sur la photo fournie par le vendeur. Disponibilité et état à confirmer."},
  "celeron-n2840":{id:"celeron-n2840",name:"PC portable 14 pouces – Intel Celeron N2840",category:"laptops",
    specs:"Écran 14 pouces • Intel Celeron N2840 • 4 Go RAM • SSD 120 Go • Windows 10 64 bits",
    price:null,image_url:"./images/pc-portable-celeron-n2840.webp",inquiryOnly:true,stock:null,
    note:"Batterie faible. Chargeur d'origine inclus. Prix sur demande."}
};
let current=null,photos=[],active=0,phone="213560283892";
function validImage(url){
 return typeof url==="string"&&(
   /^https:\/\//i.test(url) ||
   /^\.\/images\/[a-z0-9._\/-]+$/i.test(url)
 );
}
function galleryOf(p){
 const all=[p.image_url,...(Array.isArray(p.image_urls)?p.image_urls:[])];
 return [...new Set(all.filter(validImage))].slice(0,12);
}
function fallbackIllustration(category){
 const icon=category==="laptops"?"💻":category==="desktops"?"🖥️":"🎧";
 return '<div class="placeholder" role="img" aria-label="Visuel illustratif, pas de photo réelle">'+
 '<div><div style="font-size:84px;line-height:1.3">'+icon+'</div>'+
 '<span>Aucune photo réelle disponible pour ce produit</span></div></div>';
}
function renderPhoto(){
 const hero=$id("hero-photo"),thumbs=$id("thumbs");
 if(!photos.length){
   if(!zoom.hidden)closeZoom();
   hero.innerHTML=fallbackIllustration(current.category);
   thumbs.innerHTML="";
   $id("photo-count").textContent="Photo du produit non disponible";
   $id("previous").hidden=true;$id("next").hidden=true;
   return;
 }
 const url=photos[active];
 hero.innerHTML='<img src="'+safe(url)+'" alt="'+safe(current.name)+' — photo '+(active+1)+'" loading="eager" fetchpriority="high" decoding="async">';
 hero.querySelector("img")?.addEventListener("error",()=>{const failed=photos.indexOf(url);if(failed<0)return;photos.splice(failed,1);active=Math.min(active,Math.max(0,photos.length-1));renderPhoto()},{once:true});
 if(!zoom.hidden){$id("zoom-image").src=url;$id("zoom-image").alt=current.name+" — photo "+(active+1)}
 thumbs.innerHTML=photos.map((u,i)=>'<button type="button" class="thumb'+(i===active?" active":"")+'" data-photo="'+i+'" aria-label="Voir la photo '+(i+1)+'"><img loading="lazy" decoding="async" src="'+safe(u)+'" alt=""></button>').join("");
 $id("photo-count").textContent=photos.length===1?"1 photo disponible":"Photo "+(active+1)+" sur "+photos.length;
 $id("previous").hidden=photos.length<=1;
 $id("next").hidden=photos.length<=1;
}
let touchStartX=null;
$id("hero-photo").addEventListener("touchstart",e=>{touchStartX=e.changedTouches[0]?.screenX??null},{passive:true});
$id("hero-photo").addEventListener("touchend",e=>{if(touchStartX==null||photos.length<2)return;const delta=(e.changedTouches[0]?.screenX??touchStartX)-touchStartX;touchStartX=null;if(Math.abs(delta)>55)choosePhoto(active+(delta<0?1:-1))},{passive:true});
function choosePhoto(i){
 if(!photos.length)return;
 active=(i+photos.length)%photos.length;
 renderPhoto();
}
$id("previous").addEventListener("click",()=>choosePhoto(active-1));
$id("next").addEventListener("click",()=>choosePhoto(active+1));
$id("thumbs").addEventListener("click",e=>{
 const node=e.target.closest("[data-photo]");if(node)choosePhoto(Number(node.dataset.photo));
});
const zoom=$id("zoom");
$id("hero-photo").addEventListener("click",e=>{
 if(!photos.length||!e.target.closest("img"))return;
 $id("zoom-image").src=photos[active];
 $id("zoom-image").alt=current.name;
 zoom.hidden=false;document.body.style.overflow="hidden";
});
function closeZoom(){zoom.hidden=true;document.body.style.overflow="";}
$id("close-zoom").addEventListener("click",closeZoom);
zoom.addEventListener("click",e=>{if(e.target===zoom||e.target.tagName==="IMG")closeZoom()});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!zoom.hidden)closeZoom();
 if(e.key==="ArrowRight"&&photos.length>1&&zoom.hidden===false)choosePhoto(active+1);
 if(e.key==="ArrowLeft"&&photos.length>1&&zoom.hidden===false)choosePhoto(active-1);
});

function isComputerCategory(category){return ["laptops","desktops"].includes(category)}
function readComputerSpecs(p){
 const raw=String(p?.specs||"");
 const result={description:raw,generation:"",ram:"",storage:""};
 if(!isComputerCategory(p?.category))return result;
 const parts=raw.split("•").map(v=>v.trim()).filter(Boolean),description=[];
 const labels={"génération":"generation","ram":"ram","stockage":"storage"};
 for(const part of parts){
  const m=part.match(/^(Génération|RAM|Stockage)\s*:\s*(.+)$/i);
  if(m){result[labels[m[1].toLowerCase()]]=m[2].trim();continue}
  description.push(part);
 }
 result.description=description.join(" • ");
 const generation=raw.match(/\b(\d{1,2}\s*(?:ème|eme|ᵉ|e|ère|re)?\s*génération)/i);
 const ram=raw.match(/\b(\d+(?:[.,]\d+)?\s*(?:Go|GB)\s+(?:de\s+)?RAM\b)/i)||raw.match(/\bRAM\s+(\d+(?:[.,]\d+)?\s*(?:Go|GB)\b)/i);
 const storage=raw.match(/\b((?:SSD|HDD|NVMe)\s+\d+(?:[.,]\d+)?\s*(?:Go|GB|To|TB)\b)/i)||raw.match(/\b(\d+(?:[.,]\d+)?\s*(?:Go|GB|To|TB)\s+(?:SSD|HDD|NVMe)\b)/i);
 if(!result.generation&&generation)result.generation=generation[1];
 if(!result.ram&&ram)result.ram=ram[1].replace(/\s+(?:de\s+)?RAM$/i,"");
 if(!result.storage&&storage)result.storage=storage[1];
 return result;
}

function computerSpecsHTML(p){
 if(!isComputerCategory(p.category))return "";
 const s=readComputerSpecs(p);
 return '<dl class="computer-specs" style="display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:10px 0 0;padding:0;font-size:12px;line-height:1.4">'+
 [["Génération",s.generation],["RAM",s.ram],["Stockage",s.storage]].map(([label,value])=>'<div style="display:grid;grid-template-columns:minmax(0,0.85fr) minmax(0,1.15fr);align-items:center;gap:8px;min-width:0;padding:9px 10px;background:#fff7ef;border:1px solid #f0e1d4;border-radius:12px"><dt style="color:#78665a;overflow-wrap:anywhere">'+label+'</dt><dd style="margin:0;font-weight:700;text-align:right;overflow-wrap:anywhere;min-width:0">'+safe(value||"Non renseigné")+'</dd></div>').join("")+'</dl>';
}
function productHTML(p){
 current=p;photos=galleryOf(p);active=0;
 $id("loading").hidden=true;
 $id("error").hidden=true;
 $id("product").hidden=false;
 $id("crumb-category").textContent=names[p.category]||"Produits";
 $id("crumb-name").textContent=p.name;
 $id("product-category").textContent=names[p.category]||"Produits";
 $id("product-name").textContent=p.name;
 document.title=p.name+" | Mon Panier Informatique";
 $id("product-price").textContent=p.price==null?"Prix sur demande":money(p.price);
 if((p.old_price||p.oldPrice)&&Number(p.old_price||p.oldPrice)>Number(p.price)){
   const old=document.createElement("span");old.className="old-price";
   old.textContent=" "+money(p.old_price||p.oldPrice);$id("product-price").appendChild(old);
 }
 $id("product-notice").textContent=p.note||"Prix et disponibilité à confirmer auprès du vendeur.";
 const available=p.stock==null?null:Number(p.stock);
 if(available===0){$id("product-notice").textContent="Rupture de stock — contactez le magasin pour une prochaine disponibilité."}
 else if(available>0&&!p.inquiryOnly){$id("product-notice").textContent="Produit en catalogue · Stock indiqué : "+available+" unité(s). Disponibilité à confirmer avant la commande."}
 const specList=readComputerSpecs(p).description.split("•").map(s=>s.trim()).filter(Boolean);
 $id("product-specs").innerHTML=specList.length?specList.map(v=>"<li>"+safe(v)+"</li>").join(""):"<li>Caractéristiques sur demande</li>";
 $id("computer-specs-detail")?.remove();
 if(isComputerCategory(p.category)){
  const section=document.createElement("section");section.id="computer-specs-detail";
  section.style.marginTop="18px";
  section.innerHTML='<h2 style="font-size:18px;margin:0 0 8px">Configuration du PC</h2>'+computerSpecsHTML(p);
  $id("product-specs").insertAdjacentElement("afterend",section);
 }
 const wa="Bonjour, je souhaite des informations sur "+p.name+(p.price!=null?" — prix affiché : "+money(p.price):"")+". Est-il disponible ?";
 $id("whatsapp").href="https://wa.me/"+phone+"?text="+encodeURIComponent(wa);
 const add=$id("add-cart");
 add.hidden=!!p.inquiryOnly||p.price==null||available===0;
 renderPhoto();
}
async function fetchProduct(id){
 if(Object.prototype.hasOwnProperty.call(productSpecial,id))return productSpecial[id];
 if(db){
   try{
     const {data,error}=await db.from("products").select("*").eq("id",id).eq("is_active",true).maybeSingle();
     if(error)throw error;
     if(data)return data;
   }catch(e){
     console.warn("Unable to read current Supabase product",e);
   }
 }
 const sample=demo.find(x=>x.id===id);
 // When the live database is active, demo items are previews, never real orders.
 return sample?(db?{...sample,inquiryOnly:true,note:"Catalogue de démonstration : produit et prix indicatifs. Demandez confirmation au magasin."}:sample):null;
}
async function fetchRelated(p){
 const related=$id("related"),grid=$id("related-grid");
 let options=[];
 if(db){
  try{
   const {data,error}=await db.from("products").select("id,name,price,image_url,category,is_active").eq("is_active",true).eq("category",p.category).neq("id",p.id).limit(4);
   if(!error&&Array.isArray(data))options=data;
  }catch(e){console.warn(e)}
 }
 if(!options.length&&!db)options=demo.filter(x=>x.category===p.category&&x.id!==p.id).slice(0,4);
 if(!options.length){related.hidden=true;return}
 related.hidden=false;
 grid.innerHTML=options.map(x=>{
  const photo=validImage(x.image_url)?'<img loading="lazy" decoding="async" src="'+safe(x.image_url)+'" alt="'+safe(x.name)+'">': '<div class="placeholder" aria-label="Illustration">💻</div>';
  return '<a class="related-item" href="./produit.html?produit='+encodeURIComponent(x.id)+'"><div class="related-thumb">'+photo+'</div><b>'+safe(x.name)+'</b><span>'+money(x.price)+'</span></a>';
 }).join("");
}
async function load(){
 if(!id||id.length>140){$id("loading").hidden=true;$id("error").hidden=false;return}
 const settingsPromise=db?Promise.resolve(db.from("shop_settings").select("whatsapp").eq("id",1).maybeSingle()).catch(e=>{console.warn(e);return null}):Promise.resolve(null);
 const [p,settings]=await Promise.all([fetchProduct(id),settingsPromise]);
 const data=settings?.data;
 if(data&&/^\d{9,15}$/.test(String(data.whatsapp||"")))phone=String(data.whatsapp);
 if(!p){$id("loading").hidden=true;$id("error").hidden=false;return}
 productHTML(p);
 await fetchRelated(p);
}
$id("add-cart").addEventListener("click",()=>{
 if(!current||current.inquiryOnly||current.price==null||current.stock===0)return;
 try{
  let cart;try{cart=JSON.parse(localStorage.getItem("monpanier-cart")||"{}")}catch{cart={}}
  if(!cart||typeof cart!=="object"||Array.isArray(cart))cart={};
  const qty=Math.max(0,Math.floor(Number(cart[current.id])||0));
  const limit=current.stock==null?99:Math.min(99,Math.max(0,Number(current.stock)||0));
  if(qty>=limit){alert("Quantité maximale disponible atteinte.");return}
  cart[current.id]=qty+1;
  localStorage.setItem("monpanier-cart",JSON.stringify(cart));
  location.href="./index.html?panier=1";
 }catch(e){alert("Impossible d'ajouter au panier sur cet appareil.")}
});
load().catch(e=>{$id("loading").hidden=true;$id("error").hidden=false;console.error(e)});
})();
