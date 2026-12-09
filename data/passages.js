// =========================================================
// Les points de passage stratégiques (détroits et canaux).
//
// Pour chaque point :
//   - id : un identifiant court, utilisé pour relier les news (outils/collecter-news.mjs)
//   - nom, lat (latitude), lng (longitude)
//   - tension : "calme", "surveille" ou "tendu" : le niveau de base, saisi à la main.
//     Sur le site, si l'actualité des 7 derniers jours est plus inquiétante,
//     c'est le niveau calculé à partir des news qui s'affiche.
//   - resume : une phrase pour comprendre pourquoi c'est important
//   - situation : ce qui se passe en ce moment (à mettre à jour à la main)
//   - commodites : la liste des commodités touchées, avec une explication
//     (les identifiants viennent de data/commodites.js)
//   - source : d'où viennent les infos
//
// Les volumes sont des ordres de grandeur (EIA, chiffres d'avant 2024).
// La situation et la tension sont celles de début décembre 2026,
// saisies à la main : à relire et mettre à jour régulièrement.
// =========================================================

const PASSAGES = [
  {
    id: "ormuz",
    nom: "Détroit d'Ormuz",
    lat: 26.57, lng: 56.25,
    tension: "tendu",
    resume: "Seule sortie maritime du golfe Persique. Avant la crise, environ 20 millions de barils par jour y passaient, soit près d'un cinquième de la consommation mondiale de pétrole.",
    situation: "Fin 2026, des attaques de pétroliers et un système de « péage » imposé par l'Iran perturbent fortement le trafic. Le trafic pétrolier a été annoncé en baisse d'environ 40 %.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Exportations de l'Arabie saoudite, de l'Irak, des Émirats, du Koweït et de l'Iran." },
      { id: "gnl", pourquoi: "Le Qatar, l'un des premiers exportateurs mondiaux de GNL, n'a pas d'autre sortie." },
      { id: "produits-raffines", pourquoi: "Raffineries géantes du Golfe qui exportent vers l'Asie et l'Europe." },
      { id: "engrais", pourquoi: "Le Golfe exporte beaucoup d'urée et d'ammoniac, fabriqués à partir de gaz." }
    ],
    source: "EIA (volumes) ; Al Jazeera, Lloyd's List, USNI News (situation, déc. 2026)"
  },
  {
    id: "bab-el-mandeb",
    nom: "Détroit de Bab el-Mandeb",
    lat: 12.6, lng: 43.4,
    tension: "tendu",
    resume: "Porte sud de la mer Rouge, entre le Yémen et Djibouti. Passage obligé entre l'océan Indien et le canal de Suez.",
    situation: "La menace des Houthis pèse toujours. Les passages remontent fin 2026 mais restent sous leur niveau d'avant 2024 ; beaucoup de navires contournent encore l'Afrique.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Brut du Golfe vers l'Europe, et brut russe vers l'Asie." },
      { id: "produits-raffines", pourquoi: "Gazole et kérosène entre l'Asie, le Moyen-Orient et l'Europe." },
      { id: "gnl", pourquoi: "GNL du Qatar vers l'Europe." },
      { id: "ble", pourquoi: "Blé de la mer Noire et d'Europe vers l'Asie et l'Afrique de l'Est." }
    ],
    source: "EIA (volumes) ; Lloyd's List, Al Jazeera (situation, déc. 2026)"
  },
  {
    id: "suez",
    nom: "Canal de Suez",
    lat: 30.5, lng: 32.35,
    tension: "surveille",
    resume: "Relie la Méditerranée à la mer Rouge. Avec l'oléoduc SUMED à côté, c'est la route la plus courte entre l'Europe et l'Asie.",
    situation: "Son trafic dépend directement de la sécurité à Bab el-Mandeb : quand la mer Rouge est risquée, les navires passent par le cap de Bonne-Espérance.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Brut entre le Golfe, l'Europe et l'Asie." },
      { id: "produits-raffines", pourquoi: "Flux de gazole vers l'Europe." },
      { id: "gnl", pourquoi: "GNL entre le Qatar, les États-Unis, l'Europe et l'Asie." },
      { id: "ble", pourquoi: "Blé de la mer Noire vers l'Égypte, l'Asie et l'Afrique de l'Est." },
      { id: "mais", pourquoi: "Maïs ukrainien vers l'Asie." }
    ],
    source: "EIA, Autorité du canal de Suez"
  },
  {
    id: "panama",
    nom: "Canal de Panama",
    lat: 9.1, lng: -79.7,
    tension: "calme",
    resume: "Relie l'Atlantique au Pacifique. Il fonctionne avec l'eau douce d'un lac : en cas de sécheresse, le nombre de passages est réduit.",
    situation: "Pas de restriction majeure connue ici. À surveiller pendant la saison sèche (environ de janvier à avril).",
    commodites: [
      { id: "soja", pourquoi: "Soja du golfe du Mexique américain vers la Chine." },
      { id: "mais", pourquoi: "Maïs américain vers le Japon, la Corée et le Mexique." },
      { id: "gnl", pourquoi: "GNL américain vers l'Asie." },
      { id: "produits-raffines", pourquoi: "Essence et gazole américains vers l'Amérique latine côté Pacifique." }
    ],
    source: "Autorité du canal de Panama, EIA"
  },
  {
    id: "bosphore",
    nom: "Bosphore (détroits turcs)",
    lat: 41.12, lng: 29.07,
    tension: "surveille",
    resume: "Seule sortie de la mer Noire vers la Méditerranée, en plein cœur d'Istanbul.",
    situation: "La guerre en Ukraine pèse sur les ports de la mer Noire et sur l'assurance des navires.",
    commodites: [
      { id: "ble", pourquoi: "Russie et Ukraine sont parmi les plus gros exportateurs de blé au monde." },
      { id: "mais", pourquoi: "L'Ukraine est un grand exportateur de maïs." },
      { id: "petrole-brut", pourquoi: "Brut russe et kazakh (terminal CPC de Novorossiisk)." },
      { id: "engrais", pourquoi: "Engrais russes exportés par la mer Noire." }
    ],
    source: "EIA, AMIS"
  },
  {
    id: "malacca",
    nom: "Détroit de Malacca",
    lat: 2.9, lng: 100.9,
    tension: "calme",
    resume: "Entre la Malaisie et l'Indonésie, la route principale du Moyen-Orient vers la Chine, le Japon et la Corée. Le plus gros passage pétrolier du monde en volume.",
    situation: "Trafic normal. Il dépend en partie de ce qui sort d'Ormuz.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Brut du Golfe et d'Afrique vers l'Asie de l'Est." },
      { id: "gnl", pourquoi: "GNL du Qatar et d'Australie vers la Chine, le Japon, la Corée." },
      { id: "huile-de-palme", pourquoi: "La Malaisie et l'Indonésie produisent la grande majorité de l'huile de palme mondiale." },
      { id: "charbon", pourquoi: "Charbon indonésien et australien vers l'Asie." }
    ],
    source: "EIA"
  },
  {
    id: "cap",
    nom: "Cap de Bonne-Espérance",
    lat: -34.8, lng: 19.5,
    tension: "surveille",
    resume: "Pas un détroit, mais la route de secours quand la mer Rouge est fermée : 10 à 14 jours de trajet en plus entre l'Asie et l'Europe.",
    situation: "Encore très utilisé fin 2026 par les navires qui évitent la mer Rouge, ce qui fait monter le prix du fret.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Détour des pétroliers Golfe ⇄ Europe." },
      { id: "gnl", pourquoi: "Détour des méthaniers Qatar ⇄ Europe." },
      { id: "soja", pourquoi: "Soja brésilien vers l'Asie." }
    ],
    source: "Lloyd's List"
  },
  {
    id: "detroits-danois",
    nom: "Détroits danois",
    lat: 55.6, lng: 12.8,
    tension: "surveille",
    resume: "Sortie de la mer Baltique, par où passent les exportations de pétrole russe des ports de Primorsk et Oust-Louga.",
    situation: "Sous surveillance à cause de la « flotte fantôme » de vieux pétroliers qui contournent les sanctions.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Brut russe de la Baltique." },
      { id: "produits-raffines", pourquoi: "Gazole et fioul russes." },
      { id: "ble", pourquoi: "Blé russe et des pays baltes." }
    ],
    source: "EIA"
  },
  {
    id: "gibraltar",
    nom: "Détroit de Gibraltar",
    lat: 35.95, lng: -5.6,
    tension: "calme",
    resume: "Entrée de la Méditerranée depuis l'Atlantique.",
    situation: "Trafic normal.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Brut et produits entre l'Atlantique et la Méditerranée." },
      { id: "gnl", pourquoi: "GNL américain vers l'Italie, la Grèce et la Turquie." },
      { id: "ble", pourquoi: "Blé français vers le Maghreb." }
    ],
    source: "—"
  },
  {
    id: "mississippi",
    nom: "Fleuve Mississippi",
    lat: 35.0, lng: -90.1,
    tension: "calme",
    resume: "Une « autoroute » de barges qui descend les grains du Midwest jusqu'aux ports du golfe du Mexique. Quand le fleuve est trop bas, les barges chargent moins et le fret monte.",
    situation: "Le niveau du fleuve est surtout surveillé à l'automne, en pleine saison d'export du maïs et du soja.",
    commodites: [
      { id: "mais", pourquoi: "La majorité du maïs américain exporté descend le fleuve." },
      { id: "soja", pourquoi: "Même chose pour le soja, surtout d'octobre à janvier." },
      { id: "engrais", pourquoi: "Les engrais remontent le fleuve vers les fermes du Midwest." }
    ],
    source: "USDA (Grain Transportation Report)"
  }
];
