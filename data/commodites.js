// =========================================================
// La liste des commodités suivies par Commo.
// Chaque commodité a :
//   - un identifiant court (sans accent ni espace), utilisé partout ailleurs
//   - un nom affiché
//   - sa division : "energie" ou "agriculture"
// Pour en ajouter une, copiez une ligne et changez les valeurs.
// =========================================================

const COMMODITES = {
  "petrole-brut":   { nom: "Pétrole brut",        division: "energie" },
  "produits-raffines": { nom: "Produits raffinés (essence, gazole, kérosène)", division: "energie" },
  "gnl":            { nom: "Gaz naturel liquéfié (GNL)", division: "energie" },
  "gaz-naturel":    { nom: "Gaz naturel (gazoduc)", division: "energie" },
  "charbon":        { nom: "Charbon",             division: "energie" },

  "ble":            { nom: "Blé",                 division: "agriculture" },
  "mais":           { nom: "Maïs",                division: "agriculture" },
  "soja":           { nom: "Soja",                division: "agriculture" },
  "huile-de-palme": { nom: "Huile de palme",      division: "agriculture" },
  "sucre":          { nom: "Sucre",               division: "agriculture" },
  "cafe":           { nom: "Café",                division: "agriculture" },
  "engrais":        { nom: "Engrais",             division: "agriculture" }
};

// Les noms des divisions et la page vers laquelle elles mènent
const DIVISIONS = {
  energie:     { nom: "Énergie",     page: "energie.html" },
  agriculture: { nom: "Agriculture", page: "agriculture.html" }
};
