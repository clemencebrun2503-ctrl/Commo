// =========================================================
// Commo : collecte automatique des news (gratuite)
//
// Ce script est lancé toutes les heures par GitHub Actions
// (voir .github/workflows/news.yml). Il :
//   1. lit des flux RSS gratuits (presse énergie, agricole, maritime)
//   2. interroge GDELT, une base mondiale gratuite d'articles de presse
//   3. range chaque article par commodité et par lieu (Ormuz, Suez...)
//   4. calcule un « signal de tension » pour chaque passage et point chaud
//      (uniquement avec les sources fiables)
//   5. repère les « rumeurs » : une même histoire racontée par au moins
//      deux sites moins sûrs
//   6. écrit le tout dans data/news.json, que le site lit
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
// (les recherches GDELT ramènent 250 articles max : on en garde moins après le filtre des médias)


// ---------- Les sources ----------

// Flux RSS gratuits, uniquement des sources fiables.
// type : "officiel" (agences publiques et internationales),
//        "presse" (grands médias reconnus), "specialise" (référence du secteur)
// Si un flux ne marche pas, il est simplement ignoré (voir le journal de GitHub Actions).
const FLUX_RSS = [
  // Sources officielles
  { nom: "EIA", type: "officiel", url: "https://www.eia.gov/rss/todayinenergy.xml" },
  { nom: "EIA (communiqués)", type: "officiel", url: "https://www.eia.gov/rss/press_rss.xml" },
  { nom: "USDA", type: "officiel", url: "https://www.usda.gov/rss/latest-releases.xml" },
  { nom: "Commission européenne (agriculture)", type: "officiel", url: "https://agriculture.ec.europa.eu/node/2/rss_en" },
  // Grande presse
  { nom: "Financial Times (matières premières)", type: "presse", url: "https://www.ft.com/commodities?format=rss" },
  { nom: "BBC (économie)", type: "presse", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { nom: "Al Jazeera (économie)", type: "presse", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { nom: "Le Monde (économie)", type: "presse", url: "https://www.lemonde.fr/economie/rss_full.xml" },
  { nom: "Les Échos (matières premières)", type: "presse", url: "https://services.lesechos.fr/rss/les-echos-finance-marches.xml" },
  { nom: "Les Échos (industrie et énergie)", type: "presse", url: "https://services.lesechos.fr/rss/les-echos-industrie-services.xml" },
  { nom: "Bloomberg (marchés)", type: "presse", url: "https://feeds.bloomberg.com/markets/news.rss" },
  { nom: "Wall Street Journal (marchés)", type: "presse", url: "https://feeds.a.dj.com/rss/RSSMarketsMain.xml" },
  { nom: "The Guardian (matières premières)", type: "presse", url: "https://www.theguardian.com/business/commodities/rss" },
  { nom: "The Guardian (pétrole)", type: "presse", url: "https://www.theguardian.com/business/oil/rss" },
  { nom: "New York Times (énergie)", type: "presse", url: "https://rss.nytimes.com/services/xml/rss/nyt/EnergyEnvironment.xml" },
  { nom: "CNBC (énergie)", type: "presse", url: "https://www.cnbc.com/id/19836768/device/rss/rss.html" },
  { nom: "Deutsche Welle (économie)", type: "presse", url: "https://rss.dw.com/rdf/rss-en-bus" },
  { nom: "France 24 (éco)", type: "presse", url: "https://www.france24.com/fr/%C3%A9co-tech/rss" },
  // Références spécialisées
  { nom: "farmdoc daily (Univ. de l'Illinois)", type: "specialise", url: "https://farmdocdaily.illinois.edu/feed" },
  { nom: "gCaptain", type: "specialise", url: "https://gcaptain.com/feed/" }
];

// Sources moins sûres : elles ne vont PAS dans les news.
// Elles servent seulement à repérer des « rumeurs », quand au moins
// deux d'entre elles (de sites différents) racontent la même histoire.
const FLUX_SECONDAIRES = [
  { nom: "OilPrice.com", url: "https://oilprice.com/rss/main" },
  { nom: "Rigzone", url: "https://www.rigzone.com/news/rss/rigzone_latest.aspx" },
  { nom: "Hellenic Shipping News", url: "https://www.hellenicshippingnews.com/feed/" },
  { nom: "Brownfield Ag News", url: "https://www.brownfieldagnews.com/feed/" },
  { nom: "Connaissance des Énergies", url: "https://www.connaissancedesenergies.org/rss.xml" },
  { nom: "Terre-net", url: "https://www.terre-net.fr/rss/actualites.xml" }
];

// Pour GDELT, on ne garde dans les news que les articles de ces médias reconnus
const MEDIAS_FIABLES = {
  "reuters.com": "Reuters", "apnews.com": "AP", "bloomberg.com": "Bloomberg", "ft.com": "Financial Times",
  "wsj.com": "Wall Street Journal", "nytimes.com": "New York Times", "theguardian.com": "The Guardian",
  "economist.com": "The Economist", "bbc.com": "BBC", "bbc.co.uk": "BBC", "aljazeera.com": "Al Jazeera",
  "cnbc.com": "CNBC", "spglobal.com": "S&P Global", "argusmedia.com": "Argus", "lloydslist.com": "Lloyd's List",
  "dw.com": "Deutsche Welle", "france24.com": "France 24", "lemonde.fr": "Le Monde", "lesechos.fr": "Les Échos",
  "lefigaro.fr": "Le Figaro", "liberation.fr": "Libération", "latribune.fr": "La Tribune",
  "francetvinfo.fr": "Franceinfo", "rfi.fr": "RFI", "euronews.com": "Euronews", "afp.com": "AFP",
  "nikkei.com": "Nikkei", "asia.nikkei.com": "Nikkei Asia", "scmp.com": "South China Morning Post"
};

function mediaFiable(domaine) {
  const d = (domaine || "").toLowerCase().replace(/^www\./, "");
  for (const cle in MEDIAS_FIABLES) {
    if (d === cle || d.endsWith("." + cle)) return MEDIAS_FIABLES[cle];
  }
  return null;
}

// Recherches GDELT, directement limitées aux grands médias (agences et presse économique).
// GDELT limite le nombre de demandes, donc on en fait peu.
const DOMAINES_GDELT = "(domainis:reuters.com OR domainis:apnews.com OR domainis:bloomberg.com OR domainis:spglobal.com"
  + " OR domainis:argusmedia.com OR domainis:ft.com OR domainis:wsj.com OR domainis:lloydslist.com OR domainis:france24.com)";
const RECHERCHES_GDELT = [
  '(oil OR crude OR OPEC OR "natural gas" OR LNG OR refinery OR coal) ' + DOMAINES_GDELT,
  '(wheat OR corn OR soybean OR "palm oil" OR sugar OR coffee OR fertilizer OR grain) ' + DOMAINES_GDELT,
  '(Hormuz OR "Red Sea" OR Suez OR "Panama Canal" OR Bosphorus OR "Black Sea" OR Malacca OR tanker) ' + DOMAINES_GDELT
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

// Lit une page, en abandonnant au bout de 25 secondes
async function lire(url) {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 25000);
  try {
    const reponse = await fetch(url, {
      headers: { "User-Agent": "Commo/1.0 (projet etudiant, non commercial)" },
      signal: controle.signal
    });
    if (!reponse.ok) throw new Error("code " + reponse.status);
    return await reponse.text();
  } finally {
    clearTimeout(minuteur);
  }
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
      type: source.type,
      date: date ? new Date(date).toISOString() : new Date().toISOString()
    };
  });
}

// Interroge GDELT (gratuit, sans clé)
async function lireGDELT(requete) {
  const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=" +
    encodeURIComponent(requete) +
    "&mode=ArtList&format=json&timespan=3d&maxrecords=250&sort=DateDesc";
  const texte = await lire(url);
  const donnees = JSON.parse(texte);
  return (donnees.articles || []).map((a) => {
    const d = a.seendate || ""; // format 20261209T221500Z
    const iso = d.length >= 15 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:00Z` : new Date().toISOString();
    const fiable = mediaFiable(a.domain);
    // les autres sites partent dans la pile des « rumeurs » possibles
    return { titre: nettoyer(a.title), resume: "", url: a.url, source: fiable, type: "presse", date: iso };
  }).filter((a) => a.source); // sécurité : uniquement les médias de la liste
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
try {
  const precedent = JSON.parse(fs.readFileSync(FICHIER, "utf8"));
  anciens = (precedent.articles || []).concat(precedent.secondaires || []);
} catch { /* premier lancement */ }

const nouveaux = [];
const bilan = [];
const debut = Date.now();
// on affiche chaque ligne du bilan tout de suite, pour suivre la collecte
const noter = (ligne) => { bilan.push(ligne); console.log(`[${Math.round((Date.now() - debut) / 1000)} s] ${ligne}`); };

for (const source of FLUX_RSS) {
  try {
    const articles = await lireRSS(source);
    nouveaux.push(...articles);
    noter(`RSS ${source.nom} : ${articles.length}`);
  } catch (e) {
    noter(`RSS ${source.nom} : ÉCHEC (${e.message})`);
  }
}

for (const source of FLUX_SECONDAIRES) {
  try {
    const articles = (await lireRSS(source)).map((a) => ({ ...a, type: "secondaire" }));
    nouveaux.push(...articles);
    noter(`Secondaire ${source.nom} : ${articles.length}`);
  } catch (e) {
    noter(`Secondaire ${source.nom} : ÉCHEC (${e.message})`);
  }
}

for (const requete of RECHERCHES_GDELT) {
  // GDELT limite le nombre de demandes : on attend entre chaque, et on réessaie une fois
  for (let essai = 1; essai <= 2; essai++) {
    try {
      const articles = await lireGDELT(requete);
      nouveaux.push(...articles);
      noter(`GDELT ${requete.slice(0, 40)}… : ${articles.length}`);
      break;
    } catch (e) {
      if (essai === 2) noter(`GDELT ${requete.slice(0, 40)}… : ÉCHEC (${e.message})`);
      await pause(20000);
    }
  }
  await pause(15000);
}

// On fusionne avec les articles déjà connus, sans doublons, sur 7 jours
const maintenant = Date.now();
const parUrl = new Map();
const titresVus = new Set();
// (les sources fiables passent en premier : en cas de doublon, c'est elles qu'on garde)
const aTrier = [...nouveaux, ...anciens];
const parFiabilite = aTrier.filter((a) => a.type !== "secondaire").concat(aTrier.filter((a) => a.type === "secondaire"));
for (const a of parFiabilite) {
  if (!a.url || !a.titre) continue;
  const t = new Date(a.date).getTime();
  if (!(t > maintenant - SEPT_JOURS) || t > maintenant + 3600 * 1000) continue;
  const cleTitre = a.titre.toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûùüÿœ]/g, "").slice(0, 80);
  if (parUrl.has(a.url) || titresVus.has(cleTitre)) continue;
  if (!a.type) continue; // article d'une ancienne source, retirée de la liste
  const classe = classer({ titre: a.titre, resume: a.resume || "", url: a.url, source: a.source, type: a.type, date: a.date });
  if (classe.commodites.length === 0 && classe.lieux.length === 0) continue; // hors sujet
  parUrl.set(a.url, classe);
  titresVus.add(cleTitre);
}

const tous = [...parUrl.values()].sort((a, b) => b.date.localeCompare(a.date));
const articles = tous.filter((a) => a.type !== "secondaire").slice(0, MAX_ARTICLES);
const secondaires = tous.filter((a) => a.type === "secondaire").slice(0, MAX_ARTICLES);


// ---------- Les rumeurs ----------
// On regroupe les articles des sources secondaires qui parlent de la même chose
// (beaucoup de mots importants en commun dans le titre). Une rumeur = au moins
// 2 sites différents. Si une source fiable raconte la même chose, on le signale.

const MOTS_VIDES = new Set(("the and for with from that this into over after amid says said will could would more than about their have has its are was were been "
  + "dans pour avec plus sont mais leur leurs cette entre selon après comme sous vers")
  .split(" "));

function motsCles(titre) {
  return new Set(titre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter((m) => m.length >= 4 && !MOTS_VIDES.has(m)));
}

function memeHistoire(a, b) {
  let communs = 0;
  for (const m of a) if (b.has(m)) communs++;
  return communs >= 3 && communs / Math.min(a.size, b.size) >= 0.5;
}

function site(article) {
  try { return new URL(article.url).hostname.replace(/^www\./, ""); } catch { return article.source; }
}

const groupes = [];
for (const a of secondaires) {
  const mots = motsCles(a.titre);
  if (mots.size < 3) continue;
  const groupe = groupes.find((g) => memeHistoire(g.mots, mots));
  if (groupe) groupe.articles.push(a);
  else groupes.push({ mots, articles: [a] });
}

const rumeurs = groupes
  .filter((g) => new Set(g.articles.map(site)).size >= 2)
  .filter((g) => g.articles.some((a) => a.commodites.length > 0))
  .map((g) => {
    const confirmation = articles.find((f) => memeHistoire(g.mots, motsCles(f.titre)));
    const premier = g.articles[g.articles.length - 1];
    return {
      titre: g.articles[0].titre,
      date: premier.date,
      commodites: [...new Set(g.articles.flatMap((a) => a.commodites))],
      lieux: [...new Set(g.articles.flatMap((a) => a.lieux))],
      sources: g.articles.map((a) => ({ source: a.source, url: a.url })),
      confirme_par: confirmation ? { source: confirmation.source, url: confirmation.url } : null
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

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
  articles,
  rumeurs,
  // on garde aussi les articles secondaires, pour pouvoir regrouper ceux des heures suivantes
  secondaires
}, null, 0));

console.log(bilan.join("\n"));
console.log(`${articles.length} articles gardés, ${rumeurs.length} rumeur(s).`);
console.log(Object.entries(signaux).map(([id, s]) => `${id} : ${s.niveau} (${s.articles_risque}/${s.articles_total})`).join("\n"));
