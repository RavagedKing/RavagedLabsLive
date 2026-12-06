// Ravaged Labs : choix du thème (D25, D26). Chargé dans <head> sans defer pour éviter le flash.
// Une seule clé locale ; Auto n'enregistre rien ; stockage refusé ou valeur inconnue : Auto.
"use strict";
(function () {
  const CLE = "labs-theme";
  const VALEURS = ["auto", "clair", "sombre"];
  const racine = document.documentElement;

  function lire() {
    try {
      const v = window.localStorage.getItem(CLE);
      return VALEURS.indexOf(v) > 0 ? v : "auto";
    } catch (e) {
      return "auto";
    }
  }
  function ecrire(v) {
    try {
      if (v === "auto") window.localStorage.removeItem(CLE);
      else window.localStorage.setItem(CLE, v);
    } catch (e) { /* stockage refusé : le choix vaut pour cette page seulement */ }
  }
  function appliquer(v) {
    if (v === "auto") racine.removeAttribute("data-theme");
    else racine.setAttribute("data-theme", v);
  }

  let actuel = lire();
  appliquer(actuel);

  function brancher() {
    const groupe = document.querySelector("[data-groupe-theme]");
    if (!groupe) return;
    const boutons = groupe.querySelectorAll("[data-choix-theme]");
    function maj() {
      boutons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.choixTheme === actuel)));
    }
    boutons.forEach((b) => b.addEventListener("click", () => {
      actuel = b.dataset.choixTheme;
      appliquer(actuel);
      ecrire(actuel);
      maj();
    }));
    window.addEventListener("storage", (e) => {
      if (e.key === CLE || e.key === null) { actuel = lire(); appliquer(actuel); maj(); }
    });
    maj();
    groupe.hidden = false;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher);
  else brancher();
})();
