// =========================================================
// Commo : les données EN DIRECT de la carte d'accueil
//
//   1. La météo des 7 prochains jours sur les zones clés (Open-Meteo)
//   2. Les catastrophes naturelles en cours (GDACS : cyclones,
//      inondations, sécheresses, feux)
//   3. Les news, pour colorer les passages selon l'actualité
//
// Les deux services sont gratuits, sans clé, et appelés à chaque
// ouverture de la page. Ce fichier utilise les outils de js/carte.js
// (ajouterElement, ouvrirFiche, listeCommodites, texte...).
// =========================================================

// On prépare les deux couches tout de suite (pour que leurs compteurs affichent 0 en attendant)
couche("meteo");
couche("catastrophes");
rafraichir();

const etatDirect = document.getElementById("etat-direct");
const messagesEtat = [];

function noterEtat(message, estErreur) {
  messagesEtat.push(message);
  etatDirect.textContent = messagesEtat.join(" ");
  if (estErreur) etatDirect.classList.add("erreur");
}

// Heure locale lisible, par exemple « 23 h 40 »
function heureLocale() {
  const d = new Date();
  return d.getHours() + " h " + String(d.getMinutes()).padStart(2, "0");
}

// Distance en km entre deux points (formule de haversine)
function distanceKm(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lng2 - lng1) * rad / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}


// ---------- 1. Météo des zones clés (Open-Meteo) ----------

// Regarde la prévision d'une zone et renvoie la liste des alertes
function alertesDeLaZone(zone, prevision) {
  const s = zone.seuils;
  const tMax = Math.max(...prevision.temperature_2m_max);
  const tMin = Math.min(...prevision.temperature_2m_min);
  const pluie = prevision.precipitation_sum.reduce(function (a, b) { return a + b; }, 0);
  const alertes = [];
  if (s.chaleur !== null && tMax >= s.chaleur) alertes.push(`Chaleur : jusqu'à ${Math.round(tMax)} °C (seuil ${s.chaleur} °C)`);
  if (s.gel !== null && tMin <= s.gel) alertes.push(`Froid : jusqu'à ${Math.round(tMin)} °C (seuil ${s.gel} °C)`);
  if (s.sec !== null && pluie < s.sec) alertes.push(`Sec : ${pluie.toFixed(1)} mm de pluie sur 7 jours (seuil ${s.sec} mm)`);
  if (s.pluie !== null && pluie > s.pluie) alertes.push(`Fortes pluies : ${Math.round(pluie)} mm sur 7 jours (seuil ${s.pluie} mm)`);
  return { alertes: alertes, tMax: tMax, tMin: tMin, pluie: pluie };
}

function tableauPrevision(prevision) {
  let lignes = "";
  prevision.time.forEach(function (jour, i) {
    const date = new Date(jour + "T12:00:00");
    const nomJour = date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" });
    lignes += `<tr><td>${nomJour}</td>
      <td>${Math.round(prevision.temperature_2m_min[i])} °</td>
      <td>${Math.round(prevision.temperature_2m_max[i])} °</td>
      <td>${prevision.precipitation_sum[i].toFixed(1)}</td></tr>`;
  });
  return `<table class="tableau-meteo">
    <tr><th>Jour</th><th>Min</th><th>Max</th><th>Pluie (mm)</th></tr>${lignes}</table>`;
}

async function chargerMeteo() {
  // Une seule demande pour toutes les zones : on envoie la liste des latitudes et longitudes
  const url = "https://api.open-meteo.com/v1/forecast" +
    "?latitude=" + ZONES_METEO.map(function (z) { return z.lat; }).join(",") +
    "&longitude=" + ZONES_METEO.map(function (z) { return z.lng; }).join(",") +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=7&timezone=auto";

  try {
    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error("code " + reponse.status);
    let resultats = await reponse.json();
    if (!Array.isArray(resultats)) resultats = [resultats];   // une seule zone = pas de liste

    let nbAlertes = 0;
    ZONES_METEO.forEach(function (zone, i) {
      const prevision = resultats[i].daily;
      const bilan = alertesDeLaZone(zone, prevision);
      const enAlerte = bilan.alertes.length > 0;
      if (enAlerte) nbAlertes++;

      const cercle = L.circleMarker([zone.lat, zone.lng], {
        radius: enAlerte ? 9 : 7,
        color: enAlerte ? "#f29d38" : "#4aa8ff",
        weight: 1.5,
        dashArray: enAlerte ? null : "3 3",
        fillColor: enAlerte ? "#f29d38" : "#4aa8ff",
        fillOpacity: enAlerte ? 0.45 : 0.12
      });

      cercle.bindTooltip(`${zone.nom} : ${enAlerte ? "alerte" : "rien à signaler"}`, { direction: "top", offset: [0, -6] });

      cercle.on("click", function () {
        const alertesHtml = enAlerte
          ? `<ul class="alerte-liste">${bilan.alertes.map(function (a) { return "<li>" + a + "</li>"; }).join("")}</ul>`
          : `<p>Rien à signaler sur les 7 prochains jours.</p>`;
        ouvrirFiche(`
          <div class="type"><span class="symbole meteo"></span> Météo · prévision 7 jours</div>
          <h3>${zone.nom}</h3>
          ${alertesHtml}
          <p>${zone.enjeu}</p>
          ${tableauPrevision(prevision)}
          <h4>Commodités concernées</h4>
          ${listeCommodites(zone.commodites)}
          <p class="source">Source : <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>, chargé à ${heureLocale()}.
            Seuils d'alerte : repères simples, modifiables dans data/zones-meteo.js.</p>
        `);
      });

      ajouterElement("meteo", cercle, zone.commodites);
    });
    noterEtat(`Météo à jour (${heureLocale()}) : ${nbAlertes} zone(s) en alerte.`);
  } catch (erreur) {
    noterEtat("Météo indisponible pour le moment.", true);
    console.error("Open-Meteo :", erreur);
  }
}


// ---------- 2. Catastrophes en cours (GDACS) ----------

const TYPES_CATASTROPHES = {
  TC: { nom: "Cyclone tropical", rayon: 800 },
  FL: { nom: "Inondation",       rayon: 300 },
  DR: { nom: "Sécheresse",       rayon: 1000 },
  WF: { nom: "Feux de forêt",    rayon: 300 }
};

const COULEURS_ALERTE = { Green: "#3fb27f", Orange: "#f29d38", Red: "#e5534b" };
const NOMS_ALERTE = { Green: "Alerte verte (faible)", Orange: "Alerte orange", Red: "Alerte rouge" };

// Trouve les sites et les zones de culture proches d'un événement
function lieuxProches(lat, lng, rayonKm) {
  const lieux = [];
  for (const s of SITES) {
    if (distanceKm(lat, lng, s.lat, s.lng) <= rayonKm) lieux.push({ nom: s.nom, commodites: s.commodites });
  }
  for (const z of ZONES_METEO) {
    if (distanceKm(lat, lng, z.lat, z.lng) <= rayonKm) lieux.push({ nom: z.nom, commodites: z.commodites });
  }
  return lieux;
}

async function chargerCatastrophes() {
  let total = 0;
  const maintenant = Date.now();
  const dejaVus = new Set();

  for (const code in TYPES_CATASTROPHES) {
    const type = TYPES_CATASTROPHES[code];
    try {
      const reponse = await fetch("https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventtype=" + code);
      if (!reponse.ok) throw new Error("code " + reponse.status);
      const donnees = await reponse.json();

      for (const f of donnees.features || []) {
        if (!f.geometry || f.geometry.type !== "Point") continue;
        const p = f.properties;
        // On garde les événements en cours, ou terminés il y a moins de 10 jours
        const fin = new Date(p.todate + "Z").getTime();
        const recent = p.iscurrent === "true" || (maintenant - fin) < 10 * 24 * 3600 * 1000;
        if (!recent) continue;

        // GDACS donne parfois plusieurs points pour le même événement : on n'en garde qu'un
        const cle = p.name + p.fromdate;
        if (dejaVus.has(cle)) continue;
        dejaVus.add(cle);

        const [lng, lat] = f.geometry.coordinates;
        const lieux = lieuxProches(lat, lng, type.rayon);
        const commodites = [...new Set(lieux.flatMap(function (l) { return l.commodites; }))];
        const couleur = COULEURS_ALERTE[p.alertlevel] || "#3fb27f";

        const icone = L.divIcon({
          className: "",
          html: `<div class="marqueur-catastrophe" style="border-color:${couleur}"></div>`,
          iconSize: [14, 14]
        });
        const point = L.marker([lat, lng], { icon: icone, zIndexOffset: 800 });
        point.bindTooltip(`${type.nom} : ${texte(p.name)}`, { direction: "top", offset: [0, -6] });

        point.on("click", function () {
          const gravite = p.severitydata && p.severitydata.severitytext ? `<p>${texte(p.severitydata.severitytext)}</p>` : "";
          const proches = lieux.length
            ? `<h4>Sites et zones Commo à moins de ${type.rayon} km</h4><p>${lieux.map(function (l) { return l.nom; }).join(", ")}</p>
               <h4>Commodités potentiellement touchées</h4>${listeCommodites(commodites)}`
            : `<p class="source">Aucun site ni zone suivis par Commo à moins de ${type.rayon} km.</p>`;
          const lien = p.url && p.url.report ? `<a href="${texte(p.url.report)}" target="_blank" rel="noopener">Rapport GDACS</a>` : "GDACS";
          ouvrirFiche(`
            <div class="type"><span class="symbole catastrophe" style="border-color:${couleur}"></span> ${type.nom} · en direct</div>
            <h3>${texte(p.name)}</h3>
            <span class="etiquette" style="background:${couleur}">${NOMS_ALERTE[p.alertlevel] || texte(p.alertlevel)}</span>
            ${gravite}
            <p class="source">Du ${texte(p.fromdate).slice(0, 10)} au ${texte(p.todate).slice(0, 10)}${p.country ? " · " + texte(p.country) : ""}</p>
            ${proches}
            <p class="source">Source : ${lien} (ONU et Commission européenne).</p>
          `);
        });

        ajouterElement("catastrophes", point, commodites);
        total++;
      }
    } catch (erreur) {
      console.error("GDACS " + code + " :", erreur);
    }
  }
  noterEtat(`Catastrophes : ${total} événement(s) en cours.`);
}


// ---------- 3. L'actualité (data/news.json, mis à jour chaque heure par GitHub) ----------

async function chargerNews() {
  try {
    const reponse = await fetch("data/news.json?t=" + Date.now());
    if (!reponse.ok) throw new Error("code " + reponse.status);
    const donnees = await reponse.json();
    if (!donnees.mis_a_jour) return;
    appliquerNews(donnees);
    const heure = new Date(donnees.mis_a_jour).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    noterEtat(`News : ${donnees.articles.length} articles (mis à jour à ${heure}).`);
  } catch (erreur) {
    console.error("News :", erreur);
  }
}


// ---------- On lance le chargement ----------

etatDirect.textContent = "Chargement des données en direct…";
chargerMeteo().then(chargerCatastrophes).then(chargerNews);
