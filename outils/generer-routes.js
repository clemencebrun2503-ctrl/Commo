// =========================================================
// Outil (facultatif) : recalcule le tracé des routes maritimes.
// Vous n'en avez pas besoin pour faire marcher le site.
//
// Il utilise searoute-js (réseau maritime d'Eurostat, gratuit) pour
// trouver un trajet réaliste en mer entre deux ports, puis écrit
// le résultat dans data/routes.js.
//
// Pour l'utiliser (Node.js requis) :
//   npm install searoute-js@0.1.0
//   node outils/generer-routes.js
// =========================================================

const fs = require("fs");
const path = require("path");
const searoute = require("searoute-js");

// Points intermédiaires d'un arc de grand cercle entre deux points [lng, lat]
function grandCercle(a, b, n) {
  const rad = Math.PI / 180;
  const [l1, p1, l2, p2] = [a[0] * rad, a[1] * rad, b[0] * rad, b[1] * rad];
  const d = Math.acos(Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(l2 - l1));
  const points = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    points.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad]);
  }
  return points;
}

// Les ports de départ et d'arrivée, en [longitude, latitude]
const P = {
  rasTanura: [50.16, 26.64], bassorah: [48.81, 29.68], rasLaffan: [51.58, 25.91],
  ningbo: [122.1, 29.95], qingdao: [120.32, 36.07], qinhuangdao: [119.6, 39.92],
  ulsan: [129.38, 35.5], baieTokyo: [139.85, 35.45], singapour: [103.82, 1.26],
  jamnagar: [69.86, 22.35], kandla: [70.22, 23.0], dahej: [72.55, 21.7], bombay: [72.85, 18.95],
  rotterdam: [4.13, 51.95], zeebrugge: [3.1, 51.45], hambourg: [9.97, 53.54], rouen: [1.08, 49.44],
  fos: [4.88, 43.4], trieste: [13.77, 45.6], augusta: [15.22, 37.2], tarragone: [1.23, 41.1],
  primorsk: [28.5, 60.0], mongstad: [4.0, 60.5], hammerfest: [23.6, 70.69], sabetta: [72.07, 71.27],
  novorossiisk: [37.79, 44.72], odessa: [30.74, 46.49], ceyhan: [35.93, 36.88], mersin: [34.63, 36.8],
  alexandrie: [29.87, 31.2], alger: [3.06, 36.77], arzew: [-0.3, 35.85], esSider: [18.35, 30.63],
  jorfLasfar: [-8.63, 33.1], lagos: [3.4, 6.43], bonny: [7.16, 4.42], angola: [13.0, -8.5],
  richardsBay: [32.08, -28.8],
  corpusChristi: [-97.40, 27.81], houston: [-95.27, 29.73], sabinePass: [-93.87, 29.74],
  nouvelleOrleans: [-90.06, 29.95], hamptonRoads: [-76.33, 36.95], veracruz: [-96.13, 19.2],
  columbia: [-122.85, 46.0], vancouver: [-123.1, 49.29], puertoBolivar: [-71.95, 12.25],
  guyana: [-57.0, 8.0], santos: [-46.30, -23.98], saoSebastiao: [-45.4, -23.8],
  paranagua: [-48.52, -25.5], rosario: [-60.64, -32.95],
  kozmino: [133.0, 42.73], newcastle: [151.78, -32.92], hayPoint: [149.3, -21.28],
  gladstone: [151.24, -23.77], botany: [151.2, -33.97], kwinana: [115.75, -32.2],
  kalimantan: [118.0, -0.8], dumai: [101.45, 1.68], bintulu: [113.08, 3.27],
  jakarta: [106.88, -6.1], hoChiMinh: [106.75, 10.75]
};

// Pour les routes qui traversent le Pacifique, le réseau maritime utilisé ne sait pas
// passer la ligne de changement de date : on trace la traversée nous-mêmes,
// en arc de grand cercle, entre des points en pleine mer.
const PANAMA = [[-79.6, 6.5], "grand-cercle", [-85, 5], "grand-cercle", [-120, 20], "grand-cercle", [145, 33]];
const PACIFIQUE_NORD = [[-125.5, 46.5], "grand-cercle", [145, 36]];
// Sortie de l'Arctique russe : golfe de l'Ob, mer de Kara, détroit de Kara, mer de Barents
const ARCTIQUE = ["grand-cercle", [72.8, 72.8], "grand-cercle", [66, 72.5], "grand-cercle", [58.5, 70.4], "grand-cercle", [45, 71], "grand-cercle", [30, 71]];

// Les grands flux réels (sources : EIA, IEA, USDA, Kpler et presse spécialisée pour les ordres de grandeur).
// importance : "principale" (les très gros flux) ou "secondaire"
// type : la couleur du trait (mêmes types que data/sites.js)
const FLUX = [
  // ---------- Pétrole brut ----------
  { nom: "Brut du Golfe vers la Chine", de: P.rasTanura, vers: P.ningbo, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Ormuz, Malacca",
    description: "Le plus gros flux pétrolier du monde : Arabie saoudite, Irak, Émirats, Koweït et Iran vers les raffineries chinoises." },
  { nom: "Brut du Golfe vers l'Inde", de: P.bassorah, vers: P.jamnagar, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Ormuz",
    description: "L'Irak et l'Arabie saoudite sont, avec la Russie, les grands fournisseurs de l'Inde." },
  { nom: "Brut du Golfe vers le Japon et la Corée", de: P.rasTanura, vers: P.ulsan, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Ormuz, Malacca",
    description: "Le Japon et la Corée du Sud importent l'essentiel de leur pétrole du Moyen-Orient." },
  { nom: "Brut du Golfe vers l'Europe", de: P.rasTanura, vers: P.rotterdam, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Ormuz, Bab el-Mandeb, Suez",
    description: "Route courte par la mer Rouge. Quand elle est risquée, les pétroliers contournent l'Afrique." },
  { nom: "Brut américain vers l'Europe", de: P.corpusChristi, vers: P.rotterdam, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Atlantique",
    description: "Les États-Unis exportent leur brut de schiste (WTI) depuis la côte du Golfe ; l'Europe est leur premier client." },
  { nom: "Brut russe de la Baltique vers l'Inde", de: P.primorsk, vers: P.jamnagar, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Détroits danois, Gibraltar, Suez",
    description: "Depuis les sanctions européennes de 2022, l'Inde est devenue un grand acheteur de brut russe." },
  { nom: "Brut brésilien vers la Chine", de: P.saoSebastiao, vers: P.qingdao, type: "petrole", importance: "principale",
    commodites: ["petrole-brut"], passe_par: "Cap de Bonne-Espérance",
    description: "Le pétrole du pré-sal brésilien part en grande partie vers la Chine." },
  { nom: "Brut angolais vers la Chine", de: P.angola, vers: P.ningbo, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Cap de Bonne-Espérance, océan Indien",
    description: "L'Angola vend la majorité de son pétrole à la Chine." },
  { nom: "Brut nigérian vers l'Europe", de: P.bonny, vers: P.rotterdam, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Atlantique",
    description: "Brut léger nigérian (Bonny Light, Forcados) vers les raffineries européennes." },
  { nom: "Brut nigérian vers l'Inde", de: P.bonny, vers: P.jamnagar, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Cap de Bonne-Espérance",
    description: "L'Inde achète aussi beaucoup de brut d'Afrique de l'Ouest." },
  { nom: "Brut kazakh et russe de la mer Noire vers l'Europe", de: P.novorossiisk, vers: P.trieste, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Bosphore",
    description: "Le brut CPC kazakh arrive notamment à Trieste, d'où l'oléoduc TAL alimente l'Autriche et l'Allemagne." },
  { nom: "Brut libyen vers l'Italie", de: P.esSider, vers: P.augusta, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Méditerranée",
    description: "La Libye vend surtout son pétrole à l'Europe du Sud, juste en face." },
  { nom: "Brut de Ceyhan vers l'Europe", de: P.ceyhan, vers: P.trieste, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Méditerranée",
    description: "Brut azerbaïdjanais (oléoduc BTC) et du Kurdistan irakien." },
  { nom: "Brut de la mer du Nord vers l'Europe", de: P.mongstad, vers: P.rotterdam, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Mer du Nord",
    description: "Johan Sverdrup et les autres champs norvégiens. Le Brent, prix de référence mondial, vient de la mer du Nord." },
  { nom: "Brut du Guyana vers l'Europe", de: P.guyana, vers: P.rotterdam, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Atlantique",
    description: "Le Guyana, nouveau producteur grâce aux découvertes d'ExxonMobil, exporte beaucoup vers l'Europe." },
  { nom: "Brut russe du Pacifique vers la Chine", de: P.kozmino, vers: P.qingdao, type: "petrole", importance: "secondaire",
    commodites: ["petrole-brut"], passe_par: "Mer du Japon, mer Jaune",
    description: "Le brut ESPO, chargé à Kozmino, arrive en quelques jours aux raffineries du Shandong." },

  // ---------- Produits raffinés ----------
  { nom: "Gazole indien vers l'Europe", de: P.jamnagar, vers: P.rotterdam, type: "petrole", importance: "secondaire",
    commodites: ["produits-raffines"], passe_par: "Bab el-Mandeb, Suez",
    description: "Les grandes raffineries indiennes exportent gazole et kérosène vers l'Europe." },
  { nom: "Carburants de Singapour vers l'Australie", de: P.singapour, vers: P.botany, type: "petrole", importance: "secondaire",
    commodites: ["produits-raffines"], passe_par: "Détroits indonésiens",
    description: "L'Australie a fermé la plupart de ses raffineries et importe ses carburants d'Asie." },
  { nom: "Gazole américain vers le Brésil", de: P.houston, vers: P.santos, type: "petrole", importance: "secondaire",
    commodites: ["produits-raffines"], passe_par: "Atlantique",
    description: "La côte du Golfe exporte gazole et essence vers l'Amérique latine." },
  { nom: "Essence américaine vers le Mexique", de: P.houston, vers: P.veracruz, type: "petrole", importance: "secondaire",
    commodites: ["produits-raffines"], passe_par: "Golfe du Mexique",
    description: "Le Mexique importe une grande partie de son essence des États-Unis." },
  { nom: "Essence européenne vers l'Afrique de l'Ouest", de: P.rotterdam, vers: P.lagos, type: "petrole", importance: "secondaire",
    commodites: ["produits-raffines"], passe_par: "Atlantique",
    description: "La zone ARA mélange et exporte de l'essence vers le Nigeria et ses voisins." },

  // ---------- GNL ----------
  { nom: "GNL du Qatar vers le Japon et la Corée", de: P.rasLaffan, vers: P.baieTokyo, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Ormuz, Malacca",
    description: "Contrats de long terme entre le Qatar et les grands importateurs asiatiques." },
  { nom: "GNL du Qatar vers la Chine", de: P.rasLaffan, vers: P.ningbo, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Ormuz, Malacca",
    description: "La Chine est l'un des tout premiers importateurs de GNL du monde." },
  { nom: "GNL du Qatar vers l'Inde", de: P.rasLaffan, vers: P.dahej, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Ormuz",
    description: "Dahej, au Gujarat, est le plus grand terminal d'importation de GNL de l'Inde." },
  { nom: "GNL du Qatar vers l'Europe", de: P.rasLaffan, vers: P.zeebrugge, type: "gnl", importance: "secondaire",
    commodites: ["gnl"], passe_par: "Ormuz, Bab el-Mandeb, Suez",
    description: "Une partie du GNL européen ; route souvent déviée par le cap de Bonne-Espérance." },
  { nom: "GNL américain vers l'Europe", de: P.sabinePass, vers: P.rotterdam, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Atlantique",
    description: "Depuis 2022, les États-Unis sont le premier fournisseur de GNL de l'Europe." },
  { nom: "GNL américain vers l'Asie", de: P.sabinePass, vers: P.baieTokyo, etapes: PANAMA, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Canal de Panama",
    description: "Le canal raccourcit le trajet, mais ses restrictions en période de sécheresse poussent certains méthaniers vers d'autres routes." },
  { nom: "GNL australien vers la Chine", de: P.gladstone, vers: P.ningbo, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Mer de Chine",
    description: "L'Australie est, avec le Qatar et les États-Unis, l'un des trois premiers exportateurs de GNL." },
  { nom: "GNL australien vers le Japon", de: P.gladstone, vers: P.baieTokyo, type: "gnl", importance: "principale",
    commodites: ["gnl"], passe_par: "Pacifique",
    description: "Le Japon est le premier client historique du GNL australien." },
  { nom: "GNL malaisien vers le Japon", de: P.bintulu, vers: P.baieTokyo, type: "gnl", importance: "secondaire",
    commodites: ["gnl"], passe_par: "Mer de Chine",
    description: "Le GNL de Bornéo alimente le Japon depuis les années 1980." },
  { nom: "GNL russe de l'Arctique vers l'Europe", de: P.sabetta, vers: P.zeebrugge, etapes: ARCTIQUE, type: "gnl", importance: "secondaire",
    commodites: ["gnl"], passe_par: "Mer de Barents, mer du Nord",
    description: "Le GNL de Yamal arrive encore en Europe en 2026 (Zeebrugge, Dunkerque, Montoir). L'UE l'interdit à partir du 1er janvier 2027." },
  { nom: "GNL norvégien vers l'Europe", de: P.hammerfest, vers: P.rotterdam, type: "gnl", importance: "secondaire",
    commodites: ["gnl"], passe_par: "Mer de Norvège, mer du Nord",
    description: "La Norvège est aussi le premier fournisseur de gaz par gazoduc de l'Europe." },
  { nom: "GNL algérien vers la France", de: P.arzew, vers: P.fos, type: "gnl", importance: "secondaire",
    commodites: ["gnl", "gaz-naturel"], passe_par: "Méditerranée",
    description: "L'Algérie livre du GNL au sud de l'Europe, en plus de ses gazoducs vers l'Espagne et l'Italie." },
  { nom: "GNL nigérian vers l'Europe", de: P.bonny, vers: P.zeebrugge, type: "gnl", importance: "secondaire",
    commodites: ["gnl"], passe_par: "Atlantique",
    description: "Nigeria LNG, sur l'île de Bonny, vend une grande partie de sa production à l'Europe." },

  // ---------- Charbon ----------
  { nom: "Charbon indonésien vers la Chine", de: P.kalimantan, vers: P.qinhuangdao, type: "charbon", importance: "principale",
    commodites: ["charbon"], passe_par: "Mer de Chine méridionale",
    description: "Le premier flux de charbon thermique du monde." },
  { nom: "Charbon indonésien vers l'Inde", de: P.kalimantan, vers: P.kandla, type: "charbon", importance: "principale",
    commodites: ["charbon"], passe_par: "Malacca",
    description: "Les centrales côtières de l'Inde brûlent beaucoup de charbon indonésien." },
  { nom: "Charbon australien vers le Japon", de: P.newcastle, vers: P.baieTokyo, type: "charbon", importance: "principale",
    commodites: ["charbon"], passe_par: "Pacifique",
    description: "L'Australie fournit une grande partie du charbon du Japon, de la Corée et de Taïwan." },
  { nom: "Charbon australien vers la Chine", de: P.newcastle, vers: P.qinhuangdao, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Mer de Chine",
    description: "Reparti depuis 2023, après deux ans de blocage chinois." },
  { nom: "Charbon métallurgique australien vers l'Inde", de: P.hayPoint, vers: P.bombay, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Malacca",
    description: "Le charbon à coke du bassin de Bowen alimente les aciéries indiennes." },
  { nom: "Charbon sud-africain vers l'Inde", de: P.richardsBay, vers: P.kandla, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Océan Indien",
    description: "L'Inde est le premier client du charbon de Richards Bay." },
  { nom: "Charbon colombien vers l'Europe", de: P.puertoBolivar, vers: P.rotterdam, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Atlantique",
    description: "La mine géante de Cerrejón exporte par Puerto Bolívar." },
  { nom: "Charbon américain vers l'Inde", de: P.hamptonRoads, vers: P.bombay, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Gibraltar, Suez",
    description: "Le charbon métallurgique des Appalaches part de Virginie vers les aciéries d'Asie." },
  { nom: "Charbon russe vers la Chine et la Corée", de: P.kozmino, vers: P.ulsan, type: "charbon", importance: "secondaire",
    commodites: ["charbon"], passe_par: "Mer du Japon",
    description: "Le charbon du Kouzbass arrive par train aux ports du Pacifique (Vostotchny), puis part en Asie." },

  // ---------- Grains et oléagineux ----------
  { nom: "Soja brésilien vers la Chine", de: P.santos, vers: P.qingdao, type: "agricole", importance: "principale",
    commodites: ["soja", "mais"], passe_par: "Cap de Bonne-Espérance",
    description: "Le Brésil est le premier exportateur mondial de soja, et la Chine le premier acheteur." },
  { nom: "Soja et maïs du sud du Brésil vers la Chine", de: P.paranagua, vers: P.ningbo, type: "agricole", importance: "secondaire",
    commodites: ["soja", "mais"], passe_par: "Cap de Bonne-Espérance",
    description: "Paranaguá exporte le soja et le tourteau du Paraná." },
  { nom: "Maïs et soja américains vers l'Asie", de: P.nouvelleOrleans, vers: P.qingdao, etapes: PANAMA, type: "agricole", importance: "principale",
    commodites: ["mais", "soja"], passe_par: "Canal de Panama",
    description: "Des silos du Mississippi vers la Chine, le Japon et la Corée, par le canal de Panama." },
  { nom: "Grains du Nord-Ouest américain vers l'Asie", de: P.columbia, vers: P.qingdao, etapes: PACIFIQUE_NORD, type: "agricole", importance: "principale",
    commodites: ["mais", "soja", "ble"], passe_par: "Pacifique",
    description: "Les silos du fleuve Columbia (Portland, Kalama) envoient maïs, soja et blé vers l'Asie." },
  { nom: "Blé de la mer Noire vers l'Égypte", de: P.novorossiisk, vers: P.alexandrie, type: "agricole", importance: "principale",
    commodites: ["ble"], passe_par: "Bosphore",
    description: "L'Égypte, l'un des premiers importateurs de blé du monde, achète surtout du blé russe." },
  { nom: "Blé russe vers la Turquie", de: P.novorossiisk, vers: P.mersin, type: "agricole", importance: "secondaire",
    commodites: ["ble"], passe_par: "Bosphore",
    description: "La Turquie transforme le blé russe en farine et en pâtes, qu'elle réexporte." },
  { nom: "Maïs ukrainien vers l'Europe", de: P.odessa, vers: P.tarragone, type: "agricole", importance: "secondaire",
    commodites: ["mais", "ble"], passe_par: "Bosphore",
    description: "L'Espagne et les Pays-Bas importent beaucoup de maïs ukrainien pour l'alimentation animale." },
  { nom: "Blé français vers le Maghreb", de: P.rouen, vers: P.alger, type: "agricole", importance: "secondaire",
    commodites: ["ble"], passe_par: "Gibraltar",
    description: "Le Maroc reste un gros client du blé français. L'Algérie, client historique, n'en achète presque plus depuis la crise diplomatique de l'été 2024." },
  { nom: "Blé australien vers l'Indonésie", de: P.kwinana, vers: P.jakarta, type: "agricole", importance: "secondaire",
    commodites: ["ble"], passe_par: "Océan Indien",
    description: "L'Indonésie, grande consommatrice de nouilles, est l'un des premiers importateurs de blé." },
  { nom: "Blé canadien vers le Japon", de: P.vancouver, vers: P.baieTokyo, etapes: [[-125.5, 48.3], "grand-cercle", [142, 35]], type: "agricole", importance: "secondaire",
    commodites: ["ble"], passe_par: "Pacifique",
    description: "Blé de printemps riche en protéines, très demandé par les meuniers japonais." },
  { nom: "Tourteau de soja argentin vers l'Europe", de: P.rosario, vers: P.rotterdam, type: "agricole", importance: "secondaire",
    commodites: ["soja"], passe_par: "Atlantique",
    description: "L'Argentine est le premier exportateur de tourteau de soja, pour nourrir le bétail européen." },
  { nom: "Huile de palme vers l'Inde", de: P.dumai, vers: P.kandla, type: "agricole", importance: "principale",
    commodites: ["huile-de-palme"], passe_par: "Malacca, océan Indien",
    description: "L'Inde importe l'essentiel de son huile de palme d'Indonésie et de Malaisie." },
  { nom: "Huile de palme vers l'Europe", de: P.dumai, vers: P.rotterdam, type: "agricole", importance: "secondaire",
    commodites: ["huile-de-palme"], passe_par: "Bab el-Mandeb, Suez",
    description: "Rotterdam est la porte d'entrée de l'huile de palme en Europe." },
  { nom: "Huile de palme vers la Chine", de: P.dumai, vers: P.ningbo, type: "agricole", importance: "secondaire",
    commodites: ["huile-de-palme"], passe_par: "Mer de Chine",
    description: "La Chine est, après l'Inde, l'un des grands acheteurs d'huile de palme." },
  { nom: "Sucre brésilien vers l'Algérie", de: P.santos, vers: P.alger, type: "agricole", importance: "secondaire",
    commodites: ["sucre"], passe_par: "Gibraltar",
    description: "Le Brésil fournit une grande partie du sucre brut raffiné en Afrique du Nord et au Moyen-Orient." },
  { nom: "Café brésilien vers l'Europe", de: P.santos, vers: P.hambourg, type: "agricole", importance: "secondaire",
    commodites: ["cafe"], passe_par: "Atlantique",
    description: "Hambourg et Anvers sont les grands ports d'entrée du café en Europe." },
  { nom: "Café vietnamien vers l'Europe", de: P.hoChiMinh, vers: P.hambourg, type: "agricole", importance: "secondaire",
    commodites: ["cafe"], passe_par: "Malacca, Suez",
    description: "Le robusta vietnamien, premier au monde, sert surtout au café soluble et aux mélanges." },

  // ---------- Engrais ----------
  { nom: "Phosphates marocains vers l'Inde", de: P.jorfLasfar, vers: P.bombay, type: "engrais", importance: "secondaire",
    commodites: ["engrais"], passe_par: "Gibraltar, Suez",
    description: "L'Inde est un très gros client des engrais phosphatés de l'OCP, produits à Jorf Lasfar." },
  { nom: "Phosphates marocains vers le Brésil", de: P.jorfLasfar, vers: P.paranagua, type: "engrais", importance: "secondaire",
    commodites: ["engrais"], passe_par: "Atlantique",
    description: "Le Brésil importe la plupart de ses engrais pour ses cultures de soja et de maïs." },
  { nom: "Potasse canadienne vers l'Asie", de: P.vancouver, vers: P.qingdao, etapes: [[-125.5, 48.3], "grand-cercle", [145, 36]], type: "engrais", importance: "secondaire",
    commodites: ["engrais"], passe_par: "Pacifique",
    description: "La potasse de la Saskatchewan descend en train jusqu'à Vancouver, puis part vers la Chine et l'Asie du Sud-Est." },
  { nom: "Urée du Golfe vers le Brésil", de: P.rasLaffan, vers: P.paranagua, type: "engrais", importance: "secondaire",
    commodites: ["engrais"], passe_par: "Ormuz, cap de Bonne-Espérance",
    description: "Le Qatar et ses voisins transforment leur gaz en urée, vendue notamment aux agriculteurs brésiliens." }
];

function point(lngLat) {
  return { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: lngLat } };
}

const routes = FLUX.map(function (f) {
  // On découpe le trajet en étapes : départ, points forcés éventuels, arrivée
  const etapes = [f.de].concat(f.etapes || [], [f.vers]);
  let coordonnees = [];
  for (let i = 0; i < etapes.length - 1; i++) {
    if (etapes[i] === "grand-cercle") continue;
    if (etapes[i + 1] === "grand-cercle") {
      // traversée en ligne « droite » sur le globe jusqu'à l'étape suivante
      coordonnees = coordonnees.concat(grandCercle(etapes[i], etapes[i + 2], 40));
      continue;
    }
    const morceau = searoute(point(etapes[i]), point(etapes[i + 1]));
    if (!morceau) { console.error("PAS DE ROUTE :", f.nom); return null; }
    coordonnees = coordonnees.concat(morceau.geometry.coordinates);
  }
  const trace = { geometry: { coordinates: coordonnees } };
  // On allège : 2 décimales, et on retire les points trop proches
  const coords = [];
  for (const [lng, lat] of trace.geometry.coordinates) {
    const p = [Math.round(lat * 100) / 100, Math.round(lng * 100) / 100];
    const dernier = coords[coords.length - 1];
    if (!dernier || Math.abs(dernier[0] - p[0]) + Math.abs(dernier[1] - p[1]) > 0.4) coords.push(p);
  }
  const { de, vers, etapes: _e, ...reste } = f;
  return { ...reste, trace: coords };
}).filter(Boolean);

const entete = `// =========================================================
// Les grandes routes maritimes des commodités.
// FICHIER GÉNÉRÉ par outils/generer-routes.js : pour changer une route,
// modifiez plutôt ce script, puis relancez-le.
// Tracés : searoute-js (réseau maritime Eurostat). Flux : EIA, USDA, IEA.
// "trace" = liste de points [latitude, longitude].
// =========================================================

`;
const sortie = entete + "const ROUTES = [\n" +
  routes.map(function (r) {
    const { trace, ...infos } = r;
    return "  " + JSON.stringify(infos).slice(0, -1) + ',\n    "trace": ' + JSON.stringify(trace) + " }";
  }).join(",\n") + "\n];\n";

fs.writeFileSync(path.join(__dirname, "..", "data", "routes.js"), sortie);
console.log(routes.length + " routes écrites dans data/routes.js");
for (const r of routes) console.log(" -", r.nom, r.trace.length, "points");
