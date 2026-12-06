// Racine : redirige vers fr/ ou en/ selon la langue du navigateur (français par défaut).
"use strict";
(function () {
  const langues = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "fr"];
  let cible = "fr";
  for (const l of langues) {
    const c = String(l).slice(0, 2).toLowerCase();
    if (c === "fr" || c === "en") { cible = c; break; }
  }
  location.replace(cible + "/index.html" + location.hash);
})();
