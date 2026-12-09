// =========================================================
// Points chauds géopolitiques : situations RÉELLES, saisies à la main
// à partir de l'actualité (mise à jour : 9 décembre 2026).
// À relire et mettre à jour régulièrement.
//
// Pour chaque point :
//   - id : relie le point aux news qui en parlent (outils/collecter-news.mjs)
//   - nom, lat, lng, type (guerre, sanctions, attaques...)
//   - description, commodites
//   - sources : liste de liens { titre, url }
// =========================================================

const MISE_A_JOUR_GEOPOLITIQUE = "9 décembre 2026";

const POINTS_CHAUDS = [
  {
    id: "iran",
    nom: "Iran : attaques et péage à Ormuz",
    lat: 27.2, lng: 55.2,
    type: "Conflit",
    description: "Guerre entre les États-Unis, Israël et l'Iran depuis le 28 février 2026. L'Iran a fermé Ormuz en mars ; les États-Unis bloquent les ports iraniens. Un accord de juin a échoué. Fin 2026, les attaques (mines, missiles, drones) repartent et l'Iran impose une route « à péage » : les passages ont baissé d'environ 40 % en novembre, et le GNL du Qatar est presque à l'arrêt.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Près d'un cinquième du pétrole mondial passe normalement par Ormuz." },
      { id: "gnl", pourquoi: "Tout le GNL du Qatar passe par Ormuz." },
      { id: "engrais", pourquoi: "Urée et ammoniac du Golfe." }
    ],
    sources: [
      { titre: "Al Jazeera, 24 nov. 2026", url: "https://www.aljazeera.com/news/2026/11/24/hormuz-oil-traffic-is-down-40-percent-are-irans-tanker-attacks-working" },
      { titre: "USNI News, 4 déc. 2026", url: "https://news.usni.org/2026/12/04/nearly-a-third-of-ships-sailing-through-tehran-tollbooth-arent-linked-to-iran" },
      { titre: "Al Jazeera, 4 déc. 2026", url: "https://www.aljazeera.com/news/2026/12/4/why-are-attacks-intensifying-in-the-strait-of-hormuz-and-whats-next" }
    ]
  },
  {
    id: "bab-el-mandeb",
    nom: "Mer Rouge : menace houthie",
    lat: 15.0, lng: 42.0,
    type: "Attaques de navires",
    description: "Les Houthis du Yémen menacent toujours les navires. Les passages à Bab el-Mandeb remontent fin 2026, mais beaucoup d'armateurs contournent encore l'Afrique.",
    commodites: [
      { id: "petrole-brut", pourquoi: "Flux Golfe ⇄ Europe et Russie ⇄ Asie." },
      { id: "produits-raffines", pourquoi: "Gazole et kérosène entre l'Asie et l'Europe." },
      { id: "gnl", pourquoi: "GNL du Qatar vers l'Europe." },
      { id: "ble", pourquoi: "Blé vers l'Asie et l'Afrique de l'Est." }
    ],
    sources: [
      { titre: "Al Jazeera, 5 déc. 2026", url: "https://www.aljazeera.com/news/2026/12/5/how-are-ships-getting-through-bab-al-mandeb-despite-houthi-threat" },
      { titre: "Lloyd's List, Red Sea Brief 26 nov. 2026", url: "https://www.lloydslistintelligence.com/resources/blog/red-sea-brief---26-november-2026" }
    ]
  },
  {
    id: "mer-noire",
    nom: "Mer Noire : guerre et ports frappés",
    lat: 46.2, lng: 31.5,
    type: "Guerre",
    description: "Fin 2026, des frappes visent des navires céréaliers près d'Odessa et des ports des deux côtés, ce qui freine les exportations de grains.",
    commodites: [
      { id: "ble", pourquoi: "Russie et Ukraine font une grande part des exportations mondiales de blé." },
      { id: "mais", pourquoi: "L'Ukraine est un grand exportateur de maïs." },
      { id: "engrais", pourquoi: "Engrais russes exportés par la mer Noire." },
      { id: "petrole-brut", pourquoi: "Terminal CPC et port de Novorossiisk." }
    ],
    sources: [
      { titre: "S&P Global, 26 nov. 2026", url: "https://www.spglobal.com/energy/en/news-research/latest-news/agriculture/112626-russia-attacks-grain-ships-near-odesa-clouding-ukraine-corridor-recovery" },
      { titre: "Al Jazeera, 3 nov. 2026", url: "https://www.aljazeera.com/news/2026/11/3/disruptions-of-black-sea-grain-exports-spike-global-prices" }
    ]
  },
  {
    id: "russie-sanctions",
    nom: "Russie : sanctions et « flotte fantôme »",
    lat: 58.5, lng: 20.0,
    type: "Sanctions",
    description: "Le pétrole russe est sous sanctions occidentales. Une partie part sur de vieux pétroliers mal assurés, la « flotte fantôme », qui passent par la Baltique et les détroits danois.",
    commodites: [
      { id: "petrole-brut", pourquoi: "La Russie reste l'un des trois premiers producteurs mondiaux." },
      { id: "produits-raffines", pourquoi: "Gazole et fioul russes." },
      { id: "engrais", pourquoi: "Potasse biélorusse et russe sous sanctions." }
    ],
    sources: [
      { titre: "Conseil de l'UE : sanctions contre la Russie", url: "https://www.consilium.europa.eu/fr/policies/sanctions-against-russia/" }
    ]
  }
];
