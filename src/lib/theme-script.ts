/** Clé localStorage du thème choisi ("light" | "dark"). Absente : on suit le système. */
export const THEME_KEY = "nm:theme";

/**
 * Script exécuté dans le <head> avant le premier affichage : pose la classe `dark`
 * sur <html> selon le choix mémorisé ou, à défaut, le thème du système. Évite le flash.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`;
