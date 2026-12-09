// =========================================================
// Commo : le code de la carte d'accueil
//
// Ce fichier :
//   1. crée la carte du monde
//   2. prépare le système de filtres (couches + commodités)
//   3. dessine les routes, les sites, les passages et les points chauds
//   4. affiche la fiche d'un élément quand on clique dessus
//
// La météo et les catastrophes en direct sont dans js/direct.js.
// Les données viennent des fichiers du dossier data/.
// =========================================================


// ---------- 1. La carte ----------

const carte = L.map("carte", {
  center: [28, 20],   // latitude, longitude du centre au démarrage
  zoom: 2,
  minZoom: 2,
  worldCopyJump: true,
  zoomSnap: 0.5
});

// Le fond de carte : tuiles sombres gratuites d'Esri (sans clé, usage non commercial)
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/";
L.tileLayer(ESRI + "World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
  attribution: "Fond de carte &copy; Esri, HERE, Garmin, &copy; OpenStreetMap",
  maxZoom: 16
}).addTo(carte);
// Les noms des pays et des villes, par-dessus
L.tileLayer(ESRI + "World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 16
}).addTo(carte);


// ---------- 2. Le système de filtres ----------
//
// Chaque élément dessiné (un port, une route...) est rangé dans une « couche »
// (passages, routes, site-petrole, meteo...). On garde aussi la liste des
// commodités qu'il concerne, pour pouvoir filtrer.

const ELEMENTS = [];          // tous les éléments de la carte
const COUCHES = {};           // une couche Leaflet par nom de couche
const commoditesChoisies = new Set();   // vide = on montre tout

// Renvoie la couche qui porte ce nom (et la crée si besoin)
function couche(nom) {
  if (!COUCHES[nom]) {
    COUCHES[nom] = L.layerGroup().addTo(carte);
  }
  return COUCHES[nom];
}

// Les commodités peuvent être écrites "ble" ou { id: "ble", pourquoi: "..." }
function identifiants(commodites) {
  return (commodites || []).map(function (c) {
    return typeof c === "string" ? c : c.id;
  });
}

// Ajoute un élément sur la carte, dans la bonne couche
function ajouterElement(nomCouche, objetLeaflet, commodites) {
  ELEMENTS.push({ couche: nomCouche, objet: objetLeaflet, ids: identifiants(commodites) });
  couche(nomCouche);
  rafraichir();
}

// Un élément est visible si aucune commodité n'est choisie,
// ou s'il concerne au moins une des commodités choisies
function estVisible(element) {
  if (commoditesChoisies.size === 0) return true;
  return element.ids.some(function (id) { return commoditesChoisies.has(id); });
}

// Remet à jour ce qui est affiché et les compteurs à côté des cases
function rafraichir() {
  const comptes = {};
  for (const el of ELEMENTS) {
    const groupe = COUCHES[el.couche];
    if (estVisible(el)) {
      if (!groupe.hasLayer(el.objet)) groupe.addLayer(el.objet);
      comptes[el.couche] = (comptes[el.couche] || 0) + 1;
    } else if (groupe.hasLayer(el.objet)) {
      groupe.removeLayer(el.objet);
    }
  }
  for (const nom in COUCHES) {
    const span = document.getElementById("compte-" + nom);
    if (span) span.textContent = comptes[nom] || 0;
  }
}


// ---------- Petits outils pour écrire les fiches ----------

const COULEURS_TENSION = { calme: "#3fb27f", surveille: "#f29d38", tendu: "#e5534b" };
const NOMS_TENSION = { calme: "Calme", surveille: "À surveiller", tendu: "Tendu" };

// Protège un texte venu de l'extérieur (sites web) avant de l'afficher
function texte(valeur) {
  return String(valeur === undefined || valeur === null ? "" : valeur)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// La liste HTML des commodités touchées, avec un lien vers leur division
function listeCommodites(commodites) {
  let html = '<ul class="liste-commodites">';
  for (const c of commodites) {
    const id = typeof c === "string" ? c : c.id;
    const info = COMMODITES[id];
    if (!info) continue; // identifiant inconnu : on l'ignore
    const division = DIVISIONS[info.division];
    html += `<li><a href="${division.page}#${id}">${info.nom}</a>
      <span class="division">· ${division.nom}</span>
      ${c.pourquoi ? "<br>" + c.pourquoi : ""}</li>`;
  }
  return html + "</ul>";
}

const fiche = document.getElementById("fiche");

function ouvrirFiche(html) {
  document.getElementById("contenu-fiche").innerHTML = html;
  fiche.hidden = false;
  fiche.scrollTop = 0;
}

function fermerFiche() { fiche.hidden = true; }

document.getElementById("fermer-fiche").addEventListener("click", fermerFiche);
document.addEventListener("keydown", function (e) { if (e.key === "Escape") fermerFiche(); });


// ---------- 3a. Les routes maritimes ----------

// Une route qui traverse le Pacifique passe la « ligne de changement de date » :
// on la coupe en deux morceaux pour qu'elle ne traverse pas toute la carte.
function couperAuPacifique(trace) {
  const morceaux = [[trace[0]]];
  for (let i = 1; i < trace.length; i++) {
    if (Math.abs(trace[i][1] - trace[i - 1][1]) > 180) morceaux.push([]);
    morceaux[morceaux.length - 1].push(trace[i]);
  }
  return morceaux;
}

// Style des traits : les routes principales sont plus épaisses
const STYLE_ROUTES = {
  principale: { weight: 2.6, opacity: 0.75 },
  secondaire: { weight: 1.2, opacity: 0.4 }
};

for (const r of ROUTES) {
  const couleur = TYPES_SITES[r.type].couleur;
  const style = STYLE_ROUTES[r.importance];
  const trait = L.polyline(couperAuPacifique(r.trace), {
    color: couleur, weight: style.weight, opacity: style.opacity
  });

  trait.bindTooltip(r.nom, { sticky: true });
  trait.on("mouseover", function () { trait.setStyle({ weight: 4.5, opacity: 1 }); trait.bringToFront(); });
  trait.on("mouseout", function () { trait.setStyle(style); });

  trait.on("click", function () {
    ouvrirFiche(`
      <div class="type"><span class="symbole trait" style="background:${couleur}"></span> Route ${r.importance}</div>
      <h3>${r.nom}</h3>
      <p>${r.description}</p>
      <p><strong>Passe par :</strong> ${r.passe_par}</p>
      <h4>Commodités transportées</h4>
      ${listeCommodites(r.commodites)}
      <p class="source">Tracé : réseau maritime Eurostat (searoute). Flux : EIA, IEA, USDA.</p>
    `);
  });

  ajouterElement(r.importance === "principale" ? "routes-principales" : "routes-secondaires", trait, r.commodites);
}

// Les routes principales passent au-dessus des secondaires
couche("routes-principales").eachLayer(function (trait) { trait.bringToFront(); });


// ---------- 3b. Les sites (ports, terminaux, mines) ----------

// On crée une case à cocher par type de site, dans le panneau de gauche
const listeTypes = document.getElementById("liste-types-sites");
for (const type in TYPES_SITES) {
  const t = TYPES_SITES[type];
  listeTypes.insertAdjacentHTML("beforeend", `
    <label class="couche"><input type="checkbox" data-couche="site-${type}" checked>
      <span class="symbole point" style="background:${t.couleur}"></span> ${t.nom}
      <span class="compte" id="compte-site-${type}"></span></label>`);
}

for (const s of SITES) {
  const t = TYPES_SITES[s.type];
  const point = L.circleMarker([s.lat, s.lng], {
    radius: 5,
    color: "#0b1118",
    weight: 1,
    fillColor: t.couleur,
    fillOpacity: 0.95
  });

  point.bindTooltip(`${s.nom} <span style="opacity:.6">· ${s.pays}</span>`, { direction: "top", offset: [0, -4] });

  point.on("click", function () {
    ouvrirFiche(`
      <div class="type"><span class="symbole point" style="background:${t.couleur}"></span> ${t.nom}</div>
      <h3>${s.nom}</h3>
      <p class="source">${s.pays}</p>
      <p>${s.description}</p>
      <h4>Commodités</h4>
      ${listeCommodites(s.commodites)}
    `);
  });

  ajouterElement("site-" + s.type, point, s.commodites);
}


// ---------- 3c. Les points de passage (détroits et canaux) ----------

// Les news (data/news.json) sont chargées par js/direct.js et rangées ici
let NEWS = null;
const ORDRE_TENSION = ["calme", "surveille", "tendu"];

// Le niveau affiché : le plus inquiétant entre le niveau saisi et celui des news
function tensionEffective(p) {
  const signal = NEWS && NEWS.signaux[p.id];
  if (!signal) return p.tension;
  return ORDRE_TENSION.indexOf(signal.niveau) > ORDRE_TENSION.indexOf(p.tension) ? signal.niveau : p.tension;
}

// Le bloc « Dans l'actualité » d'une fiche : signal + 5 derniers articles
function blocNews(id) {
  if (!NEWS) return "";
  const signal = NEWS.signaux[id];
  const articles = NEWS.articles.filter(function (a) { return a.lieux.includes(id); }).slice(0, 5);
  if (!signal || articles.length === 0) {
    return `<h4>Dans l'actualité</h4><p class="source">Aucun article ces 7 derniers jours.</p>`;
  }
  const liste = articles.map(function (a) {
    return `<li><a href="${texte(a.url)}" target="_blank" rel="noopener">${texte(a.titre)}</a>
      <span class="division">· ${texte(a.source)}, ${dateCourte(a.date)}</span></li>`;
  }).join("");
  return `<h4>Dans l'actualité (7 jours)</h4>
    <p class="source">${signal.articles_total} article(s), dont ${signal.articles_risque} parlant d'attaques, de fermetures ou de perturbations.</p>
    <ul class="liste-commodites">${liste}</ul>
    <p class="source"><a href="news.html#${id}">Toutes les news sur ce lieu</a></p>`;
}

function dateCourte(iso) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function iconePassage(couleur) {
  return L.divIcon({
    className: "",
    html: `<div class="marqueur-passage" style="border-color:${couleur}"></div>`,
    iconSize: [14, 14]
  });
}

for (const p of PASSAGES) {
  const point = L.marker([p.lat, p.lng], { icon: iconePassage(COULEURS_TENSION[p.tension]), zIndexOffset: 1000 });
  p.marqueur = point; // gardé pour recolorer le point quand les news arrivent

  // Le nom reste affiché à côté du point
  point.bindTooltip(p.nom, { permanent: true, direction: "right", offset: [8, 0], className: "nom-passage" });

  point.on("click", function () {
    const tension = tensionEffective(p);
    const parLesNews = tension !== p.tension ? " <span class=\"source\">(relevé par l'actualité)</span>" : "";
    ouvrirFiche(`
      <div class="type">Point de passage</div>
      <h3>${p.nom}</h3>
      <span class="etiquette" style="background:${COULEURS_TENSION[tension]}">${NOMS_TENSION[tension]}</span>${parLesNews}
      <p>${p.resume}</p>
      <p><strong>En ce moment :</strong> ${p.situation}</p>
      <h4>Commodités touchées</h4>
      ${listeCommodites(p.commodites)}
      ${blocNews(p.id)}
      <p class="source">Source : ${p.source}</p>
    `);
  });

  ajouterElement("passages", point, p.commodites);
}

// Appelée par js/direct.js quand les news sont chargées
function appliquerNews(donnees) {
  NEWS = donnees;
  for (const p of PASSAGES) {
    p.marqueur.setIcon(iconePassage(COULEURS_TENSION[tensionEffective(p)]));
  }
}


// ---------- 3d. Les points chauds géopolitiques ----------

const iconeLosange = L.divIcon({ className: "", html: '<div class="losange"></div>', iconSize: [11, 11] });

for (const g of POINTS_CHAUDS) {
  const point = L.marker([g.lat, g.lng], { icon: iconeLosange, zIndexOffset: 500 });
  point.bindTooltip(g.nom, { direction: "top", offset: [0, -6] });

  point.on("click", function () {
    const sources = g.sources.map(function (s) {
      return `<a href="${s.url}" target="_blank" rel="noopener">${s.titre}</a>`;
    }).join(" · ");
    ouvrirFiche(`
      <div class="type"><span class="symbole losange-mini"></span> Point chaud · ${g.type}</div>
      <h3>${g.nom}</h3>
      <p>${g.description}</p>
      <h4>Commodités touchées</h4>
      ${listeCommodites(g.commodites)}
      ${blocNews(g.id)}
      <p class="source">Sources : ${sources}<br>Fiche rédigée le ${MISE_A_JOUR_GEOPOLITIQUE}</p>
    `);
  });

  ajouterElement("geopolitique", point, g.commodites);
}


// ---------- 4. Les cases à cocher des couches ----------

document.getElementById("filtres").addEventListener("change", function (e) {
  const nom = e.target.dataset.couche;
  if (!nom) return;
  const groupe = couche(nom);
  if (e.target.checked) carte.addLayer(groupe);
  else carte.removeLayer(groupe);
});


// ---------- 5. Le filtre par commodité ----------

// Les « puces » de commodités, rangées par division
const listeCommoditesFiltre = document.getElementById("liste-commodites");
for (const division in DIVISIONS) {
  let puces = "";
  for (const id in COMMODITES) {
    if (COMMODITES[id].division === division) {
      // on raccourcit le nom affiché : "Gaz naturel liquéfié (GNL)" devient "Gaz naturel liquéfié"
      puces += `<button class="puce" data-id="${id}">${COMMODITES[id].nom.replace(/ \(.*\)/, "")}</button>`;
    }
  }
  listeCommoditesFiltre.insertAdjacentHTML("beforeend",
    `<div class="groupe-commodites"><h3>${DIVISIONS[division].nom}</h3><div class="puces">${puces}</div></div>`);
}

function idsDeLaDivision(division) {
  return Object.keys(COMMODITES).filter(function (id) { return COMMODITES[id].division === division; });
}

function mettreAJourBoutons() {
  for (const puce of document.querySelectorAll(".puce")) {
    puce.classList.toggle("active", commoditesChoisies.has(puce.dataset.id));
  }
  for (const b of document.querySelectorAll(".raccourci")) {
    const division = b.dataset.division;
    let actif;
    if (division === "toutes") {
      actif = commoditesChoisies.size === 0;
    } else {
      const ids = idsDeLaDivision(division);
      actif = ids.length === commoditesChoisies.size && ids.every(function (id) { return commoditesChoisies.has(id); });
    }
    b.classList.toggle("actif", actif);
  }
}

// Clic sur une commodité : on l'ajoute ou on la retire du filtre
listeCommoditesFiltre.addEventListener("click", function (e) {
  const id = e.target.dataset.id;
  if (!id) return;
  if (commoditesChoisies.has(id)) commoditesChoisies.delete(id);
  else commoditesChoisies.add(id);
  mettreAJourBoutons();
  rafraichir();
});

// Clic sur « Toutes », « Énergie » ou « Agriculture »
for (const bouton of document.querySelectorAll(".raccourci")) {
  bouton.addEventListener("click", function () {
    commoditesChoisies.clear();
    if (bouton.dataset.division !== "toutes") {
      for (const id of idsDeLaDivision(bouton.dataset.division)) commoditesChoisies.add(id);
    }
    mettreAJourBoutons();
    rafraichir();
  });
}


// ---------- 6. Sur téléphone : le bouton « Filtres » ouvre le panneau ----------

document.getElementById("bouton-filtres").addEventListener("click", function () {
  document.getElementById("filtres").classList.toggle("ouvert");
});
