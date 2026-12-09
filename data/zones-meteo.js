// =========================================================
// Les zones de production suivies par la météo en direct.
// La prévision des 7 prochains jours vient d'Open-Meteo (gratuit,
// usage non commercial), à chaque ouverture de la page.
//
// Pour chaque zone :
//   - nom, lat, lng, commodites
//   - enjeu : pourquoi la météo compte ici
//   - seuils : l'alerte se déclenche si la prévision dépasse un seuil
//       chaleur : température max au-dessus de (°C)
//       gel     : température min en dessous de (°C)
//       sec     : moins de X mm de pluie sur 7 jours
//       pluie   : plus de X mm de pluie sur 7 jours
//     Mettez null pour ne pas surveiller un seuil.
//
// Les seuils sont des repères simples choisis pour apprendre,
// pas des modèles agronomiques.
// =========================================================

const ZONES_METEO = [
  { nom: "Corn Belt (Iowa)", lat: 42.0, lng: -93.5, commodites: ["mais", "soja"],
    enjeu: "Cœur du maïs et du soja américains. La chaleur en juillet, pendant la floraison du maïs, peut faire chuter les rendements.",
    seuils: { chaleur: 35, gel: null, sec: null, pluie: 100 } },
  { nom: "Plaines du blé d'hiver (Kansas)", lat: 38.5, lng: -98.5, commodites: ["ble"],
    enjeu: "Le blé tendre « rouge d'hiver » (hard red winter, à grain vitreux, pas du blé dur) est en dormance l'hiver. Un froid très fort sans neige peut tuer les plants.",
    seuils: { chaleur: 37, gel: -18, sec: null, pluie: null } },
  { nom: "Mato Grosso", lat: -13.0, lng: -56.0, commodites: ["soja", "mais"],
    enjeu: "Première région du soja brésilien. Il faut de la pluie d'octobre à mars ; une semaine sèche inquiète le marché.",
    seuils: { chaleur: 38, gel: null, sec: 5, pluie: null } },
  { nom: "Paraná (sud du Brésil)", lat: -24.5, lng: -51.5, commodites: ["soja", "mais"],
    enjeu: "Soja et maïs, plus exposés aux coups de chaleur et aux sécheresses liées à La Niña.",
    seuils: { chaleur: 36, gel: null, sec: 5, pluie: null } },
  { nom: "Pampa argentine", lat: -34.5, lng: -61.5, commodites: ["soja", "mais", "ble"],
    enjeu: "Soja, maïs et blé argentins. Les sécheresses de La Niña ont déjà réduit des récoltes de moitié.",
    seuils: { chaleur: 36, gel: null, sec: 3, pluie: 120 } },
  { nom: "Ukraine centrale", lat: 48.5, lng: 32.5, commodites: ["ble", "mais"],
    enjeu: "Blé d'hiver et maïs. Un froid extrême sans neige abîme le blé semé à l'automne.",
    seuils: { chaleur: 35, gel: -20, sec: null, pluie: null } },
  { nom: "Sud de la Russie (Krasnodar, Rostov)", lat: 46.0, lng: 40.0, commodites: ["ble"],
    enjeu: "La région qui fait de la Russie le premier exportateur de blé.",
    seuils: { chaleur: 35, gel: -20, sec: null, pluie: null } },
  { nom: "Beauce (France)", lat: 48.3, lng: 1.6, commodites: ["ble"],
    enjeu: "Le grenier à blé tendre français. Sa récolte pèse sur le prix du blé d'Euronext (livré à Rouen).",
    seuils: { chaleur: 33, gel: -12, sec: null, pluie: 80 } },
  { nom: "Pendjab (Inde)", lat: 30.8, lng: 75.5, commodites: ["ble"],
    enjeu: "Le blé indien pousse en hiver ; une chaleur précoce en mars réduit la récolte.",
    seuils: { chaleur: 35, gel: -2, sec: null, pluie: null } },
  { nom: "Plaine de Chine du Nord", lat: 36.0, lng: 116.0, commodites: ["ble", "mais"],
    enjeu: "Premier producteur de blé du monde, aussi grand producteur de maïs.",
    seuils: { chaleur: 37, gel: -18, sec: null, pluie: null } },
  { nom: "Minas Gerais (café)", lat: -21.2, lng: -45.5, commodites: ["cafe"],
    enjeu: "Premier bassin d'arabica du monde. Le gel (surtout de juin à août) fait flamber le prix du café.",
    seuils: { chaleur: 35, gel: 2, sec: null, pluie: null } },
  { nom: "Hauts plateaux du Vietnam (café)", lat: 12.7, lng: 108.0, commodites: ["cafe"],
    enjeu: "Cœur du robusta mondial. De fortes pluies pendant la récolte (novembre à janvier) la retardent.",
    seuils: { chaleur: null, gel: null, sec: null, pluie: 150 } },
  { nom: "Sumatra (palmiers à huile)", lat: 0.5, lng: 101.5, commodites: ["huile-de-palme"],
    enjeu: "Les sécheresses (souvent avec El Niño) réduisent la production d'huile de palme… avec plusieurs mois de retard.",
    seuils: { chaleur: null, gel: null, sec: 5, pluie: 250 } },
  { nom: "Nouvelle-Galles du Sud (blé)", lat: -33.5, lng: 147.5, commodites: ["ble"],
    enjeu: "Blé australien, récolté de novembre à janvier : la pluie pendant la moisson abîme la qualité.",
    seuils: { chaleur: 40, gel: null, sec: null, pluie: 60 } },
  { nom: "Bassin permien (Texas)", lat: 31.9, lng: -102.3, commodites: ["petrole-brut", "gaz-naturel"],
    enjeu: "Un gel fort bloque les puits et les gazoducs (« freeze-off »), comme en février 2021.",
    seuils: { chaleur: null, gel: -8, sec: null, pluie: null } },
  { nom: "Allemagne (demande de gaz)", lat: 51.0, lng: 10.0, commodites: ["gaz-naturel", "gnl"],
    enjeu: "Premier consommateur de gaz d'Europe : le froid fait monter la demande et baisser les stocks.",
    seuils: { chaleur: null, gel: -8, sec: null, pluie: null } },
  { nom: "Nord-Est des États-Unis (demande de gaz)", lat: 40.7, lng: -74.0, commodites: ["gaz-naturel"],
    enjeu: "Les vagues de froid sur New York et Boston font bondir le prix du gaz américain.",
    seuils: { chaleur: null, gel: -12, sec: null, pluie: null } }
];
