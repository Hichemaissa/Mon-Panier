(() => {
 "use strict";
 const field = document.getElementById("p-pc-ref");
 if (!field || !db) return;

 const panel = document.createElement("section");
 panel.className = "pc-model-library";
 panel.innerHTML = `
  <label for="pc-library-search">Bibliothèque des modèles</label>
  <input id="pc-library-search" type="search" maxlength="80" placeholder="Ex. T480, A514-33, 20L60016GE">
  <p role="status"></p>
  <ul></ul>
  <div data-pc-model-details hidden></div>`;
 document.getElementById("computer-fields").append(panel);

 const search = panel.querySelector("input");
 const status = panel.querySelector('[role="status"]');
 const results = panel.querySelector("ul");
 const details = panel.querySelector("[data-pc-model-details]");
 const columns = "reference,brand,model,reference_kind,battery,screen,keyboard,source";
 const partFields = [["battery", "Batterie"], ["screen", "Écran"], ["keyboard", "Clavier"]];
 let searchVersion = 0;
 let timer;

 const fullName = row => row.model.toLowerCase().startsWith(row.brand.toLowerCase() + " ")
  ? row.model : row.brand + " " + row.model;

 async function exact(references) {
  const codes = [...new Set(references)].filter(ref => /^[A-Z0-9][A-Z0-9-]{2,64}$/.test(ref));
  if (!codes.length) return [];
  try {
   const {data, error} = await db.from("pc_model_references").select(columns)
    .in("reference", codes).abortSignal(AbortSignal.timeout(5000));
   if (error) throw error;
   return data.map(row => ({ref: row.reference, name: fullName(row), row}));
  } catch {
   return [];
  }
 }

 function show(row) {
  details.replaceChildren();
  details.hidden = !row;
  if (!row) return;
  const title = document.createElement("strong");
  title.textContent = fullName(row) + " · " + row.reference;
  details.append(title);
  const label = document.createElement("p");
  label.textContent = row.reference_kind === "series"
   ? "Série : les pièces peuvent varier selon la configuration."
   : "Configuration de référence";
  details.append(label);
  const specs = document.createElement("dl");
  for (const [key, name] of partFields) {
   const term = document.createElement("dt");
   term.textContent = name;
   const value = document.createElement("dd");
   value.textContent = row[key] || "Non documenté";
   specs.append(term, value);
  }
  details.append(specs);
  if (/^https:\/\//i.test(row.source)) {
   const link = document.createElement("a");
   link.href = row.source;
   link.target = "_blank";
   link.rel = "noopener noreferrer";
   link.textContent = "Consulter la fiche source";
   details.append(link);
  }

  if (row.reference_kind === "configuration" && partFields.some(([key]) => row[key])) {
   factoryPartsByModel.set(row.reference, row);
   autofillPcParts();
  }
 }

 search.addEventListener("input", () => {
  const version = ++searchVersion;
  clearTimeout(timer);
  results.replaceChildren();
  const term = search.value.trim();
  status.textContent = term.length < 2 ? "" : "Recherche…";
  if (term.length < 2) return;
  timer = setTimeout(async () => {
   try {
    const {data, error} = await db.rpc("search_pc_model_references", {term})
     .abortSignal(AbortSignal.timeout(6000));
    if (version !== searchVersion) return;
    if (error) throw error;
    status.textContent = data.length ? "" : "Aucun modèle trouvé.";
    for (const row of data) {
     const item = document.createElement("li");
     const button = document.createElement("button");
     button.type = "button";
     button.textContent = row.reference + " · " + fullName(row);
     button.onclick = () => {
      field.value = row.reference;
      field.dispatchEvent(new CustomEvent("input", {bubbles: true, detail: {pcModel: row}}));
      search.value = "";
      search.dispatchEvent(new Event("input"));
     };
     item.append(button);
     results.append(item);
    }
   } catch {
    if (version === searchVersion) status.textContent = "Bibliothèque temporairement indisponible. Réessayez.";
   }
  }, 220);
 });

 document.getElementById("product-form").addEventListener("reset", () => {
  ++searchVersion;
  clearTimeout(timer);
  results.replaceChildren();
  status.textContent = "";
  show(null);
 });
 window.MonPanierPCModels = {exact, show, fullName};
})();
