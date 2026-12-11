/** Clé localStorage du thème choisi ("light" | "dark"). Absente : mode nuit. */
export const THEME_KEY = "nm:theme";

/**
 * Script exécuté dans le <head> avant le premier affichage : pose la classe `dark`
 * sur <html>, sauf si le mode jour a été choisi. Évite le flash.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t!=="light";var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`;
