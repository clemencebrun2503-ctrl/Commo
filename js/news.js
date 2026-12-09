// =========================================================
// Commo : la page News
//
// Lit data/news.json (mis à jour toutes les heures par GitHub Actions,
// voir outils/collecter-news.mjs) et affiche les articles,
// avec des filtres par commodité, par lieu et par mot-clé.
// =========================================================

let ARTICLES = [];
let RUMEURS = [];
let vue = "fiables";   // "fiables" ou "rumeurs"
const NOMS_TYPES = { officiel: "Officiel", presse: "Presse", specialise: "Spécialisé" };
const choix = { commodites: new Set(), lieu: null, recherche: "", risque: false };
let nombreAffiche = 60;

// Les lieux suivis, avec un nom lisible
const NOMS_LIEUX = {};
for (const p of PASSAGES) NOMS_LIEUX[p.id] = p.nom;
for (const g of POINTS_CHAUDS) if (!NOMS_LIEUX[g.id]) NOMS_LIEUX[g.id] = g.nom;
NOMS_LIEUX["mer-noire"] = "Mer Noire";
NOMS_LIEUX["iran"] = "Iran";

// Protège un texte venu de l'extérieur avant de l'afficher
function texte(valeur) {
  return String(valeur === undefined || valeur === null ? "" : valeur)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function quand(iso) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `il y a ${Math.max(minutes, 1)} min`;
  if (minutes < 24 * 60) return `il y a ${Math.round(minutes / 60)} h`;
  return new Date(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}


// ---------- Les filtres ----------

function correspond(a) {
  if (choix.risque && !a.risque) return false;
  if (choix.lieu && !a.lieux.includes(choix.lieu)) return false;
  if (choix.commodites.size > 0 && !a.commodites.some(function (id) { return choix.commodites.has(id); })) return false;
  const sources = a.sources ? a.sources.map(function (x) { return x.source; }).join(" ") : a.source;
  if (choix.recherche && !(a.titre + " " + sources).toLowerCase().includes(choix.recherche)) return false;
  return true;
}

function etiquettes(a) {
  return a.commodites.map(function (id) {
    const c = COMMODITES[id];
    return c ? `<span class="tag ${c.division}">${c.nom.replace(/ \(.*\)/, "")}</span>` : "";
  }).join("") + a.lieux.map(function (id) {
    return NOMS_LIEUX[id] ? `<span class="tag lieu">${texte(NOMS_LIEUX[id])}</span>` : "";
  }).join("");
}

function htmlArticle(a) {
  const type = NOMS_TYPES[a.type] ? `<span class="type-source ${a.type}">${NOMS_TYPES[a.type]}</span> ` : "";
  return `<li class="article${a.risque ? " a-risque" : ""}">
    <div class="meta">${type}${texte(a.source)} · ${quand(a.date)}${a.risque ? ' · <span class="alerte">alerte</span>' : ""}</div>
    <a class="titre" href="${texte(a.url)}" target="_blank" rel="noopener">${texte(a.titre)}</a>
    <div class="tags">${etiquettes(a)}</div>
  </li>`;
}

function htmlRumeur(r) {
  const sources = r.sources.map(function (s) {
    return `<a href="${texte(s.url)}" target="_blank" rel="noopener">${texte(s.source)}</a>`;
  }).join(", ");
  const confirmation = r.confirme_par
    ? `<div class="confirme">Confirmée par <a href="${texte(r.confirme_par.url)}" target="_blank" rel="noopener">${texte(r.confirme_par.source)}</a></div>`
    : `<div class="non-confirme">Non confirmée par une source fiable</div>`;
  return `<li class="article rumeur">
    <div class="meta">${r.sources.length} sites · ${quand(r.date)}</div>
    <div class="titre">${texte(r.titre)}</div>
    <div class="meta">Sources : ${sources}</div>
    ${confirmation}
    <div class="tags">${etiquettes(r)}</div>
  </li>`;
}

function afficher() {
  const enRumeurs = vue === "rumeurs";
  const liste = (enRumeurs ? RUMEURS : ARTICLES).filter(correspond);
  const html = liste.slice(0, nombreAffiche).map(enRumeurs ? htmlRumeur : htmlArticle).join("");
  document.getElementById("liste-news").innerHTML = html || '<li class="vide">Aucun article ne correspond à ces filtres.</li>';
  document.getElementById("voir-plus").hidden = liste.length <= nombreAffiche;
  document.getElementById("avertissement-rumeurs").hidden = !enRumeurs;
  for (const o of document.querySelectorAll(".onglet")) o.classList.toggle("actif", o.dataset.vue === vue);
  mettreAJourBoutons();
}

for (const o of document.querySelectorAll(".onglet")) {
  o.addEventListener("click", function () { vue = o.dataset.vue; nombreAffiche = 60; afficher(); });
}


// ---------- Les boutons de filtre ----------

const zoneCommodites = document.getElementById("liste-commodites");
for (const division in DIVISIONS) {
  let puces = "";
  for (const id in COMMODITES) {
    if (COMMODITES[id].division === division) {
      puces += `<button class="puce" data-id="${id}">${COMMODITES[id].nom.replace(/ \(.*\)/, "")}</button>`;
    }
  }
  zoneCommodites.insertAdjacentHTML("beforeend",
    `<div class="groupe-commodites"><h3>${DIVISIONS[division].nom}</h3><div class="puces">${puces}</div></div>`);
}

const zoneLieux = document.getElementById("liste-lieux");
for (const id in NOMS_LIEUX) {
  zoneLieux.insertAdjacentHTML("beforeend", `<button class="puce" data-lieu="${id}">${NOMS_LIEUX[id]}</button>`);
}

function idsDeLaDivision(division) {
  return Object.keys(COMMODITES).filter(function (id) { return COMMODITES[id].division === division; });
}

function mettreAJourBoutons() {
  for (const puce of zoneCommodites.querySelectorAll(".puce")) {
    puce.classList.toggle("active", choix.commodites.has(puce.dataset.id));
  }
  for (const puce of zoneLieux.querySelectorAll(".puce")) {
    puce.classList.toggle("active", choix.lieu === puce.dataset.lieu);
  }
  for (const b of document.querySelectorAll(".raccourci[data-division]")) {
    const d = b.dataset.division;
    const ids = d === "toutes" ? [] : idsDeLaDivision(d);
    const actif = d === "toutes" ? choix.commodites.size === 0
      : ids.length === choix.commodites.size && ids.every(function (id) { return choix.commodites.has(id); });
    b.classList.toggle("actif", actif);
  }
}

zoneCommodites.addEventListener("click", function (e) {
  const id = e.target.dataset.id;
  if (!id) return;
  if (choix.commodites.has(id)) choix.commodites.delete(id); else choix.commodites.add(id);
  nombreAffiche = 60; afficher();
});

zoneLieux.addEventListener("click", function (e) {
  const id = e.target.dataset.lieu;
  if (!id) return;
  choix.lieu = choix.lieu === id ? null : id;
  history.replaceState(null, "", choix.lieu ? "#" + choix.lieu : location.pathname);
  nombreAffiche = 60; afficher();
});

for (const b of document.querySelectorAll(".raccourci[data-division]")) {
  b.addEventListener("click", function () {
    choix.commodites.clear();
    if (b.dataset.division !== "toutes") for (const id of idsDeLaDivision(b.dataset.division)) choix.commodites.add(id);
    nombreAffiche = 60; afficher();
  });
}

document.getElementById("recherche").addEventListener("input", function (e) {
  choix.recherche = e.target.value.trim().toLowerCase();
  nombreAffiche = 60; afficher();
});

document.getElementById("risque-seulement").addEventListener("change", function (e) {
  choix.risque = e.target.checked;
  afficher();
});

document.getElementById("voir-plus").addEventListener("click", function () {
  nombreAffiche += 60; afficher();
});

document.getElementById("bouton-filtres").addEventListener("click", function () {
  document.getElementById("filtres").classList.toggle("ouvert");
});


// ---------- Les tendances : de quoi parle-t-on le plus depuis 24 h ? ----------

function afficherTendances() {
  const depuis = Date.now() - 24 * 3600 * 1000;
  const comptes = {};
  for (const a of ARTICLES) {
    if (new Date(a.date).getTime() < depuis) continue;
    for (const id of a.commodites) comptes[id] = (comptes[id] || 0) + 1;
  }
  const top = Object.entries(comptes).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
  document.getElementById("tendances").innerHTML = top.length
    ? "<span class=\"source\">Les plus citées depuis 24 h :</span> " + top.map(function ([id, n]) {
        return `<button class="puce" data-tendance="${id}">${COMMODITES[id].nom.replace(/ \(.*\)/, "")} <b>${n}</b></button>`;
      }).join("")
    : "";
}

document.getElementById("tendances").addEventListener("click", function (e) {
  const bouton = e.target.closest("[data-tendance]");
  if (!bouton) return;
  choix.commodites = new Set([bouton.dataset.tendance]);
  nombreAffiche = 60; afficher();
});


// ---------- Chargement ----------

fetch("data/news.json?t=" + Date.now())
  .then(function (r) { if (!r.ok) throw new Error("code " + r.status); return r.json(); })
  .then(function (donnees) {
    ARTICLES = donnees.articles || [];
    RUMEURS = donnees.rumeurs || [];
    document.getElementById("nb-rumeurs").textContent = RUMEURS.length ? "(" + RUMEURS.length + ")" : "";
    if (!donnees.mis_a_jour) {
      document.getElementById("etat-news").textContent = "La première collecte de news est en cours. Revenez dans quelques minutes.";
      return;
    }
    const maj = new Date(donnees.mis_a_jour).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    document.getElementById("etat-news").textContent = `${ARTICLES.length} articles sur 7 jours · mis à jour ${maj}. Mise à jour automatique toutes les heures.`;
    const lieuDemande = location.hash.slice(1);
    if (NOMS_LIEUX[lieuDemande]) choix.lieu = lieuDemande;
    afficherTendances();
    afficher();
  })
  .catch(function (erreur) {
    document.getElementById("etat-news").textContent = "Impossible de charger les news. Sur votre ordinateur, ouvrez plutôt le site en ligne (GitHub Pages).";
    document.getElementById("etat-news").classList.add("erreur");
    console.error(erreur);
  });
