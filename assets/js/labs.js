// Ravaged Labs, script commun des pages (accueil, fiche, journal).
// Lit les JSON (format 1) et remplit la page. Texte inséré par textContent seulement.
"use strict";

(function () {
  const FORMAT = 1;
  const langue = document.documentElement.lang === "en" ? "en" : "fr";
  const autre = langue === "fr" ? "en" : "fr";
  const page = document.body.dataset.page;
  const sourceProjets = "../data/projets.json";
  const params = new URLSearchParams(location.search);

  // Libellés d'interface : écrits dans le HTML de chaque langue (RÉDACTION).
  function lib(cle) {
    const n = document.querySelector('#libelles [data-cle="' + cle + '"]');
    return n ? n.textContent : cle;
  }

  // Champ bilingue {fr, en} : langue de la page, sinon l'autre, avec son attribut lang.
  function bi(champ) {
    if (champ == null) return null;
    if (typeof champ === "string") return { v: champ, lang: null };
    if (champ[langue] != null && champ[langue] !== "") return { v: champ[langue], lang: null };
    if (champ[autre] != null && champ[autre] !== "") return { v: champ[autre], lang: autre };
    return null;
  }

  function el(tag, classe, texte) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texte != null) n.textContent = texte;
    return n;
  }

  function texteBi(tag, classe, champ) {
    const b = bi(champ);
    const n = el(tag, classe, b ? b.v : "");
    if (b && b.lang) n.lang = b.lang;
    return n;
  }

  function paragraphes(parent, champ) {
    const b = bi(champ);
    if (!b) return;
    const liste = Array.isArray(b.v) ? b.v : [b.v];
    for (const t of liste) {
      const p = el("p", null, t);
      if (b.lang) p.lang = b.lang;
      parent.append(p);
    }
  }

  function adresseSure(url) {
    return typeof url === "string" && /^https:\/\/[^\s"<>]+$/.test(url) ? url : null;
  }

  function imageSure(src) {
    return typeof src === "string" && /^img\/[a-z0-9\/_.-]+\.(webp|png|jpg|svg)$/.test(src) ? "../" + src : null;
  }

  function dateLisible(iso) {
    const d = new Date(iso + "T12:00:00Z");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(langue === "fr" ? "fr-BE" : "en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  }

  async function lire(chemin, cle) {
    const r = await fetch(chemin, { cache: "no-cache" });
    if (!r.ok) throw new Error("http " + r.status);
    const json = await r.json();
    if (json.format !== FORMAT || !Array.isArray(json[cle])) throw new Error("format");
    return json[cle];
  }

  function message(cible, titreCle, texteCle, alerte) {
    const m = el("div", "message" + (alerte ? " message-alerte" : ""));
    m.setAttribute("role", alerte ? "alert" : "status");
    m.append(el("p", "etiquette", lib(titreCle)), el("p", null, lib(texteCle)));
    cible.replaceChildren(m);
  }

  function capture(projet, classe) {
    const src = projet.capture ? imageSure(projet.capture.src) : null;
    if (!src) {
      const vide = el("div", "capture-absente" + (classe ? " " + classe : ""));
      vide.append(el("span", null, lib("sans-capture")));
      return vide;
    }
    const fig = el("figure", "capture" + (classe ? " " + classe : ""));
    const img = el("img");
    img.src = src;
    img.width = 1280;
    img.height = 800;
    img.loading = "lazy";
    img.decoding = "async";
    const alt = bi(projet.capture.alt);
    img.alt = alt ? alt.v : "";
    fig.append(img);
    return fig;
  }

  function puces(projet) {
    const ul = el("ul", "puces");
    ul.setAttribute("aria-label", lib("etat"));
    if (projet.prive === true) ul.append(el("li", "puce", lib("prive")));
    else if (adresseSure(projet.url)) ul.append(el("li", "puce puce-active", lib("publie")));
    else ul.append(el("li", "puce", lib("non-publie")));
    ul.append(el("li", "puce", lib("etat-" + projet.etat)));
    if (projet.version) ul.append(el("li", "puce", projet.version));
    return ul;
  }

  function lienProjet(projet) {
    return "projet.html?id=" + encodeURIComponent(projet.id);
  }

  function fiche(projet, rang) {
    const li = el("li", "fiche");
    const bande = el("div", "fiche-bande");
    bande.append(el("span", null, "EXP-" + String(rang + 1).padStart(2, "0")), el("span", null, projet.tag));
    bande.setAttribute("aria-hidden", "true");
    const corps = el("div", "fiche-corps");
    const h3 = el("h3");
    const a = texteBi("a", null, projet.nom);
    a.href = lienProjet(projet);
    h3.append(a);
    corps.append(h3, texteBi("p", null, projet.accroche), puces(projet));
    li.append(bande, capture(projet), corps);
    return li;
  }

  function trierProjets(liste) {
    return liste.slice().sort((x, y) => (x.ordre ?? 99) - (y.ordre ?? 99));
  }

  function entreeJournal(e, projets) {
    const li = el("li", "entree");
    const meta = el("div", "entree-meta etiquette");
    const t = el("time", null, dateLisible(e.date));
    t.dateTime = e.date;
    meta.append(t);
    if (e.version) meta.append(el("span", null, e.version));
    const p = e.projet && projets ? projets.find((x) => x.id === e.projet) : null;
    if (p) meta.append(el("span", null, p.tag));
    li.append(meta, texteBi("h3", null, e.titre));
    paragraphes(li, e.texte);
    return li;
  }

  function trierJournal(liste) {
    return liste.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  }

  // Bouton de langue : garde la même page, la même requête et l'ancre, recalculé à chaque changement d'ancre (BUG-03, D39).
  function lienLangue() {
    const a = document.querySelector("[data-autre-langue]");
    if (a) a.setAttribute("href", a.getAttribute("href").split(/[?#]/)[0] + location.search + location.hash);
  }

  async function accueil() {
    const cible = document.getElementById("liste-projets");
    const cibleJ = document.getElementById("dernier-journal");
    let projets = null;
    try {
      projets = trierProjets(await lire(sourceProjets, "projets"));
      if (!projets.length) message(cible, "vide-titre", "vide-texte", false);
      else {
        const ul = el("ul", "grille");
        projets.forEach((p, i) => ul.append(fiche(p, i)));
        cible.replaceChildren(ul);
      }
    } catch (e) {
      message(cible, "erreur-titre", "erreur-texte", true);
    }
    if (!cibleJ) return;
    try {
      const j = trierJournal(await lire("../data/journal.json", "entrees"));
      const ul = el("ul", "journal");
      if (j.length) ul.append(entreeJournal(j[0], projets));
      cibleJ.replaceChildren(ul);
    } catch (e) {
      message(cibleJ, "erreur-titre", "erreur-texte", true);
    }
  }

  const VERSIONS_VISIBLES = 10;

  function blocVersion(v, ouvert) {
    const d = el("details", "version");
    d.open = ouvert;
    const s = el("summary");
    s.append(el("span", "version-num", v.version));
    if (v.date) {
      const t = el("time", "etiquette", dateLisible(v.date));
      t.dateTime = v.date;
      s.append(t);
    }
    if (v.titre) s.append(texteBi("span", null, v.titre));
    const corps = el("div", "version-corps");
    for (const r of Array.isArray(v.rubriques) ? v.rubriques : []) {
      if (r.titre) corps.append(texteBi("h4", null, r.titre));
      const b = bi(r.points);
      if (!b) continue;
      const ul = el("ul");
      if (b.lang) ul.lang = b.lang;
      for (const point of Array.isArray(b.v) ? b.v : [b.v]) ul.append(el("li", null, point));
      corps.append(ul);
    }
    d.append(s, corps);
    return d;
  }

  async function notesDeVersion(id, zone) {
    let versions;
    try {
      const r = await fetch("../data/versions/" + id + ".json", { cache: "no-cache" });
      if (!r.ok) throw new Error("http " + r.status);
      const json = await r.json();
      if (json.format !== FORMAT || json.projet !== id || !Array.isArray(json.versions)) throw new Error("format");
      versions = json.versions;
    } catch (e) {
      message(zone, "versions-erreur-titre", "versions-erreur-texte", true);
      return;
    }
    if (!versions.length) {
      zone.replaceChildren(el("p", "etiquette", lib("versions-vides")));
      return;
    }
    const ul = el("ul", "versions");
    versions.forEach((v, i) => {
      const li = el("li");
      li.append(blocVersion(v, i === 0));
      if (i >= VERSIONS_VISIBLES) li.hidden = true;
      ul.append(li);
    });
    zone.replaceChildren(ul);
    const reste = versions.length - VERSIONS_VISIBLES;
    if (reste > 0) {
      const bouton = el("button", "bouton-texte versions-suite", lib("versions-plus") + " (" + reste + ")");
      bouton.type = "button";
      bouton.addEventListener("click", () => {
        const caches = ul.querySelectorAll("li[hidden]");
        caches.forEach((li) => { li.hidden = false; });
        bouton.remove();
        const premier = caches[0] && caches[0].querySelector("summary");
        if (premier) premier.focus();
      });
      zone.append(bouton);
    }
  }

  async function projet() {
    const cible = document.getElementById("projet");
    const id = params.get("id") || "";
    let projets;
    try {
      projets = await lire(sourceProjets, "projets");
    } catch (e) {
      message(cible, "erreur-titre", "erreur-texte", true);
      return;
    }
    const p = /^[a-z0-9-]{1,32}$/.test(id) ? projets.find((x) => x.id === id) : null;
    if (!p) {
      message(cible, "introuvable-titre", "introuvable-texte", true);
      return;
    }
    const nom = bi(p.nom);
    document.title = (nom ? nom.v : p.id) + " · Ravaged Labs";

    const tete = el("header", "projet-tete");
    tete.append(el("p", "etiquette", p.tag), texteBi("h1", null, p.nom), texteBi("p", null, p.accroche));

    const grille = el("div", "projet-grille");
    const gauche = el("div", "texte-long");
    gauche.append(capture(p));
    gauche.append(el("h2", "titre-section", lib("presentation")));
    paragraphes(gauche, p.description);
    if (bi(p.mentions)) {
      gauche.append(el("h2", "titre-section", lib("mentions")));
      paragraphes(gauche, p.mentions);
    }

    // Notes de version du projet (D22), distinctes du journal du site (D12).
    gauche.append(el("h2", "titre-section", lib("versions")));
    const zoneV = el("div");
    zoneV.setAttribute("aria-live", "polite");
    gauche.append(zoneV);
    if (p.versions === true) {
      zoneV.append(el("p", "chargement", lib("chargement")));
      notesDeVersion(p.id, zoneV);
    } else {
      zoneV.append(el("p", "etiquette", lib("versions-vides")));
    }

    if (Array.isArray(p.notes) && p.notes.length) {
      gauche.append(el("h2", "titre-section", lib("notes")));
      const ul = el("ul", "journal");
      trierJournal(p.notes).forEach((n) => ul.append(entreeJournal(n, null)));
      gauche.append(ul);
    }

    const panneau = el("aside", "panneau");
    panneau.setAttribute("aria-labelledby", "titre-donnees");
    const h2 = el("h2", null, lib("donnees"));
    h2.id = "titre-donnees";
    const dl = el("dl");
    function ligne(cle, valeur) {
      const dt = el("dt", "etiquette", lib(cle));
      const dd = valeur instanceof Node ? el("dd") : el("dd", null, valeur);
      if (valeur instanceof Node) dd.append(valeur);
      dl.append(dt, dd);
    }
    ligne("etat", lib("etat-" + p.etat) + (p.version ? " · " + p.version : ""));
    ligne("tag", p.tag);
    if (Array.isArray(p.technique) && p.technique.length) ligne("technique", p.technique.join(", "));
    ligne("licence", texteBi("span", null, p.licence));
    panneau.append(h2);

    // Projet privé (D31) : jamais de lien, même si une adresse traîne dans les données.
    const url = p.prive === true ? null : adresseSure(p.url);
    if (p.prive === true) {
      panneau.append(el("p", "bouton-absent", lib("prive-texte")));
    } else if (url) {
      const a = el("a", "bouton");
      a.href = url;
      a.rel = "noopener noreferrer";
      a.append(el("span", null, lib("ouvrir-version")), el("span", null, "↗"), el("span", "visuellement-cache", lib("site-externe")));
      panneau.append(a);
    } else {
      panneau.append(el("p", "bouton-absent", lib("adresse-a-venir")));
    }
    panneau.append(dl);

    grille.append(panneau, gauche);
    cible.replaceChildren(tete, grille);
  }

  async function journal() {
    const cible = document.getElementById("liste-journal");
    let projets = null;
    try { projets = await lire("../data/projets.json", "projets"); } catch (e) { projets = null; }
    try {
      const j = trierJournal(await lire("../data/journal.json", "entrees"));
      if (!j.length) { message(cible, "vide-titre", "vide-texte", false); return; }
      const ul = el("ul", "journal");
      j.forEach((e) => ul.append(entreeJournal(e, projets)));
      cible.replaceChildren(ul);
    } catch (e) {
      message(cible, "erreur-titre", "erreur-texte", true);
    }
  }

  // Version du site : un seul fichier, data/site.json, lu aussi par les tests.
  async function versionSite() {
    const n = document.querySelector("[data-version-site]");
    if (!n) return;
    try {
      const r = await fetch("../data/site.json", { cache: "no-cache" });
      const json = await r.json();
      if (json.format === FORMAT && typeof json.version === "string") n.textContent = json.version;
    } catch (e) { /* pied sans numéro : rien d'autre ne dépend de ce fichier */ }
  }

  lienLangue();
  window.addEventListener("hashchange", lienLangue);
  versionSite();
  if (page === "accueil") accueil();
  else if (page === "projet") projet();
  else if (page === "journal") journal();
})();
