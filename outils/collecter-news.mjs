// =========================================================
// Commo : collecte automatique des news (gratuite)
//
// Ce script est lancé toutes les heures par GitHub Actions
// (voir .github/workflows/news.yml). Il :
//   1. lit des flux RSS gratuits (presse énergie, agricole, maritime)
//   2. interroge GDELT, une base mondiale gratuite d'articles de presse
//   3. range chaque article par commodité et par lieu (Ormuz, Suez...)
//   4. calcule un « signal de tension » pour chaque passage et point chaud
//   5. écrit le tout dans data/news.json, que le site lit
//
// On garde les articles des 7 derniers jours.
// Pour le lancer soi-même (Node.js 20 ou plus) :  node outils/collecter-news.mjs
// =========================================================

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DOSSIER = path.dirname(fileURLToPath(import.meta.url));
const FICHIER = path.join(DOSSIER, "..", "data", "news.json");
const SEPT_JOURS = 7 * 24 * 3600 * 1000;
const MAX_ARTICLES = 800;


// ---------- Les sources ----------

// Flux RSS gratuits. Si l'un ne marche pas, il est simplement ignoré.
const FLUX_RSS = [
  { nom: "OilPrice.com", url: "https://oilprice.com/rss/main" },
  { nom: "EIA (Today in Energy)", url: "https://www.eia.gov/rss/todayinenergy.xml" },
  { nom: "Rigzone", url: "https://www.rigzone.com/news/rss/rigzone_latest.aspx" },
  { nom: "gCaptain", url: "https://gcaptain.com/feed/" },
  { nom: "Hellenic Shipping News", url: "https://www.hellenicshippingnews.com/feed/" },
  { nom: "Brownfield Ag News", url: "https://www.brownfieldagnews.com/feed/" },
  { nom: "farmdoc daily", url: "https://farmdocdaily.illinois.edu/feed" },
  { nom: "USDA", url: "https://www.usda.gov/rss/latest-releases.xml" },
  { nom: "Connaissance des Énergies", url: "https://www.connaissancedesenergies.org/rss.xml" },
  { nom: "Terre-net", url: "https://www.terre-net.fr/rss/actualites.xml" }
];

// Recherches GDELT (anglais et français, dernières 48 heures)
const RECHERCHES_GDELT = [
  '(oil OR crude OR OPEC OR "natural gas" OR LNG OR refinery OR "coal prices")',
  '(wheat OR corn OR soybean OR "palm oil" OR "sugar prices" OR "coffee prices" OR fertilizer OR "grain exports")',
  '("Strait of Hormuz" OR "Red Sea" OR "Suez Canal" OR "Panama Canal" OR Bosphorus OR "Black Sea" OR "Strait of Malacca" OR "Bab el-Mandeb")',
  '(pétrole OR "gaz naturel" OR GNL OR OPEP OR raffinerie OR charbon)',
  '(blé OR maïs OR soja OR "huile de palme" OR engrais OR récolte OR céréales)'
];


// ---------- Les mots-clés ----------

// Les commodités (mêmes identifiants que data/commodites.js)
const MOTS_COMMODITES = {
  "petrole-brut": /\b(crude|brent|wti|opec\+?|barrels?|oilfield|shale|pétrole|brut|baril|opep)\b|(?<!(palm|soybean|soy|vegetable|olive|cooking|edible) )\boil\b/i,
  "produits-raffines": /\b(diesel|gasoline|petrol|jet fuel|kerosene|refiner(y|ies)|fuel oil|gazole|essence|kérosène|raffinerie)\b/i,
  "gnl": /\b(lng|liquefied natural gas|gnl|gaz naturel liquéfié|méthanier)\b/i,
  "gaz-naturel": /\b(natural gas|gas|henry hub|ttf|gaz|gazoduc)\b/i,
  "charbon": /\b(coal|charbon)\b/i,
  "ble": /\b(wheat|blé)\b/i,
  "mais": /\b(corn|maize|maïs)\b/i,
  "soja": /\b(soybeans?|soymeal|soy|soja)\b/i,
  "huile-de-palme": /\b(palm oil|huile de palme)\b/i,
  "sucre": /\b(sugar|sucre)\b/i,
  "cafe": /\b(coffee|arabica|robusta|café)\b/i,
  "engrais": /\b(fertili[sz]ers?|urea|potash|phosphates?|ammonia|engrais|urée|potasse|ammoniac)\b/i
};

// Les lieux suivis : passages (mêmes "id" que data/passages.js) et points chauds
const MOTS_LIEUX = {
  "ormuz": /hormuz|ormuz/i,
  "bab-el-mandeb": /bab[ -]el[ -]mandeb|red sea|mer rouge|houthi/i,
  "suez": /suez/i,
  "panama": /panama canal|canal de panama/i,
  "bosphore": /bosphorus|bosphore|turkish straits|détroits turcs/i,
  "malacca": /malacca/i,
  "cap": /cape of good hope|bonne[- ]espérance/i,
  "detroits-danois": /danish straits|détroits danois|shadow fleet|flotte fantôme|baltic sea|mer baltique|primorsk|ust-luga/i,
  "gibraltar": /gibraltar/i,
  "mississippi": /mississippi/i,
  "mer-noire": /black sea|mer noire|odesa|odessa|novorossiysk|novorossiisk/i,
  "iran": /\biran/i,
  "russie-sanctions": /russia\w* (oil|crude|sanction)|sanctions? (on|against) russia|pétrole russe|sanctions contre la russie/i
};

// Les mots qui signalent un risque (attaque, fermeture, sécheresse...)
const MOTS_RISQUE = /attack|strike[sd]?\b|missile|drone|seiz|hijack|blockade|closure|closed|shut|disrupt|halt|suspend|explosion|sanction|war\b|conflict|threat|low water|drought|restrict|attaqu|frappe|saisi|blocus|fermetur|fermé|perturb|suspen|sécheresse|guerre|menace/i;

// Seuils du signal de tension : nombre d'articles « à risque » sur 7 jours
const SEUILS = { surveille: 3, tendu: 10 };


// ---------- Outils ----------

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function nettoyer(texte) {
  return (texte || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#8217;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ").trim();
}

function balise(bloc, nom) {
  const m = bloc.match(new RegExp(`<${nom}[^>]*>([\\s\\S]*?)</${nom}>`, "i"));
  return m ? nettoyer(m[1]) : "";
}

async function lire(url) {
  const reponse = await fetch(url, {
    headers: { "User-Agent": "Commo/1.0 (projet etudiant, non commercial)" },
    signal: AbortSignal.timeout(20000)
  });
  if (!reponse.ok) throw new Error("code " + reponse.status);
  return reponse.text();
}

// Lit un flux RSS (ou Atom) et renvoie une liste d'articles
async function lireRSS(source) {
  const xml = await lire(source.url);
  const blocs = xml.match(/<item[\s\S]*?<\/item>|<entry[\s\S]*?<\/entry>/gi) || [];
  return blocs.map((b) => {
    let lien = balise(b, "link");
    if (!lien) { const m = b.match(/<link[^>]*href="([^"]+)"/i); lien = m ? m[1] : ""; }
    const date = balise(b, "pubDate") || balise(b, "updated") || balise(b, "published") || balise(b, "dc:date");
    return {
      titre: balise(b, "title"),
      resume: balise(b, "description").slice(0, 300),
      url: lien,
      source: source.nom,
      date: date ? new Date(date).toISOString() : new Date().toISOString()
    };
  });
}

// Interroge GDELT (gratuit, sans clé)
async function lireGDELT(requete) {
  const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=" +
    encodeURIComponent(requete + " (sourcelang:english OR sourcelang:french)") +
    "&mode=ArtList&format=json&timespan=2d&maxrecords=75&sort=DateDesc";
  const texte = await lire(url);
  const donnees = JSON.parse(texte);
  return (donnees.articles || []).map((a) => {
    const d = a.seendate || ""; // format 20261209T221500Z
    const iso = d.length >= 15 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:00Z` : new Date().toISOString();
    return { titre: nettoyer(a.title), resume: "", url: a.url, source: a.domain, date: iso };
  });
}

// Ajoute les commodités, les lieux et le drapeau « risque » à un article
function classer(article) {
  const texte = article.titre + " " + article.resume;
  article.commodites = Object.keys(MOTS_COMMODITES).filter((id) => MOTS_COMMODITES[id].test(texte));
  article.lieux = Object.keys(MOTS_LIEUX).filter((id) => MOTS_LIEUX[id].test(texte));
  article.risque = MOTS_RISQUE.test(texte);
  return article;
}


// ---------- Le programme ----------

let anciens = [];
try { anciens = JSON.parse(fs.readFileSync(FICHIER, "utf8")).articles || []; } catch { /* premier lancement */ }

const nouveaux = [];
const bilan = [];

for (const source of FLUX_RSS) {
  try {
    const articles = await lireRSS(source);
    nouveaux.push(...articles);
    bilan.push(`RSS ${source.nom} : ${articles.length}`);
  } catch (e) {
    bilan.push(`RSS ${source.nom} : ÉCHEC (${e.message})`);
  }
}

for (const requete of RECHERCHES_GDELT) {
  // GDELT limite le nombre de demandes : on attend entre chaque, et on réessaie une fois
  for (let essai = 1; essai <= 2; essai++) {
    try {
      const articles = await lireGDELT(requete);
      nouveaux.push(...articles);
      bilan.push(`GDELT ${requete.slice(0, 40)}… : ${articles.length}`);
      break;
    } catch (e) {
      if (essai === 2) bilan.push(`GDELT ${requete.slice(0, 40)}… : ÉCHEC (${e.message})`);
      await pause(20000);
    }
  }
  await pause(12000);
}

// On fusionne avec les articles déjà connus, sans doublons, sur 7 jours
const maintenant = Date.now();
const parUrl = new Map();
const titresVus = new Set();
for (const a of [...nouveaux, ...anciens]) {
  if (!a.url || !a.titre) continue;
  const t = new Date(a.date).getTime();
  if (!(t > maintenant - SEPT_JOURS) || t > maintenant + 3600 * 1000) continue;
  const cleTitre = a.titre.toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûùüÿœ]/g, "").slice(0, 80);
  if (parUrl.has(a.url) || titresVus.has(cleTitre)) continue;
  const classe = classer({ titre: a.titre, resume: a.resume || "", url: a.url, source: a.source, date: a.date });
  if (classe.commodites.length === 0 && classe.lieux.length === 0) continue; // hors sujet
  parUrl.set(a.url, classe);
  titresVus.add(cleTitre);
}

const articles = [...parUrl.values()]
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, MAX_ARTICLES);

// Le signal de tension de chaque lieu
const signaux = {};
for (const id of Object.keys(MOTS_LIEUX)) {
  const liste = articles.filter((a) => a.lieux.includes(id));
  const aRisque = liste.filter((a) => a.risque);
  const niveau = aRisque.length >= SEUILS.tendu ? "tendu" : aRisque.length >= SEUILS.surveille ? "surveille" : "calme";
  signaux[id] = { niveau, articles_risque: aRisque.length, articles_total: liste.length };
}

fs.writeFileSync(FICHIER, JSON.stringify({
  mis_a_jour: new Date().toISOString(),
  sources: bilan,
  signaux,
  articles
}, null, 0));

console.log(bilan.join("\n"));
console.log(`${articles.length} articles gardés.`);
console.log(Object.entries(signaux).map(([id, s]) => `${id} : ${s.niveau} (${s.articles_risque}/${s.articles_total})`).join("\n"));
