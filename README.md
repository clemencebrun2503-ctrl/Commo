# Commo

Un projet étudiant pour découvrir les marchés des commodités (énergie et agriculture).
Site 100 % gratuit, sans usage commercial, hébergé sur GitHub Pages.

## Ce qu'il y a dans le dossier

```
index.html         la page d'accueil (la carte)
energie.html       la page Énergie (en construction)
agriculture.html   la page Agriculture (en construction)
css/style.css      les couleurs et la mise en page
js/carte.js        la carte, les filtres, les fiches
js/direct.js       la météo et les catastrophes en direct
data/              les données, faciles à modifier à la main
  commodites.js      la liste des commodités et leur division
  passages.js        les détroits et canaux (Ormuz, Suez, Panama...)
  sites.js           les ports, terminaux et mines (50 sites réels)
  routes.js          les grandes routes maritimes (fichier généré)
  zones-meteo.js     les zones de culture et d'énergie suivies par la météo
  geopolitique.js    les points chauds (mis à jour à la main)
outils/
  generer-routes.js  recalcule le tracé des routes (facultatif)
```

Pas d'installation, pas de « build » : ce sont de simples fichiers.

## D'où viennent les données

Tout est gratuit, pour un usage non commercial.

- **Fond de carte** : tuiles « Dark Gray Canvas » d'[Esri](https://www.esri.com), gratuites sans clé (avec attribution).
- **Météo en direct** : [Open-Meteo](https://open-meteo.com), prévisions 7 jours, sans clé.
- **Catastrophes en direct** : [GDACS](https://www.gdacs.org) (ONU et Commission européenne) : cyclones, inondations, sécheresses, feux.
- **Routes maritimes** : tracées avec [searoute-js](https://github.com/johnx25bd/searoute), à partir du réseau maritime d'Eurostat.
- **Sites et passages** : positions publiques (OpenStreetMap) et faits publics (EIA, USDA, autorités portuaires).
- **Points chauds** : saisis à la main depuis la presse, avec les liens des articles. À mettre à jour régulièrement.

## Voir le site sur son ordinateur

Double-cliquez sur `index.html` : il s'ouvre dans le navigateur.
Il faut être connecté à Internet (pour Leaflet et le fond de carte).

## Modifier les données

Tout se passe dans le dossier `data/`. Par exemple, pour changer le niveau de
tension d'Ormuz, ouvrez `data/passages.js` et remplacez `tension: "tendu"` par
`"surveille"` ou `"calme"`. Enregistrez, puis rechargez la page.

Pour ajouter un détroit, copiez un bloc `{ ... },` entier dans `passages.js`
et changez les valeurs. Les coordonnées (lat, lng) se trouvent en faisant un
clic droit sur Google Maps ou OpenStreetMap.

Attention aux virgules et aux guillemets : s'il en manque un, la carte ne
s'affiche plus. Dans ce cas, ouvrez la console du navigateur (touche F12,
onglet « Console ») : l'erreur indique le fichier et la ligne.

## Mettre le site en ligne sur GitHub Pages

1. Sur github.com, cliquez sur **New repository**, nommez-le `commo`,
   laissez-le **Public** (GitHub Pages gratuit demande un dépôt public),
   puis **Create repository**.
2. Sur la page du dépôt, cliquez sur **uploading an existing file**, glissez
   **le contenu** du dossier `commo-site` (les fichiers et les dossiers
   `css`, `js`, `data`, pas le dossier lui-même), puis **Commit changes**.
3. Allez dans **Settings → Pages**. Sous « Build and deployment », choisissez
   **Deploy from a branch**, branche **main**, dossier **/ (root)**, puis **Save**.
4. Après une ou deux minutes, le site est en ligne à l'adresse
   `https://VOTRE-NOM.github.io/Commo/` (attention aux majuscules : c'est le nom exact du dépôt).

Chaque fois que vous modifiez un fichier sur GitHub, le site se met à jour tout seul.
