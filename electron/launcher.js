const $ = (id) => document.getElementById(id);
let savedKey = "";

function showKeyInput(show) {
  $("key-block").classList.toggle("hidden", !show);
  $("key-saved").classList.toggle("hidden", show || !savedKey);
  updateHint();
}

// Indication quand aucune clé n'est enregistrée ni saisie
function updateHint() {
  $("no-key").classList.toggle("hidden", !!($("key").value.trim() || savedKey));
}

window.launcher.getConfig().then((cfg) => {
  savedKey = cfg.footballKey || "";
  $("skip").checked = !!cfg.skipLauncher;
  showKeyInput(!savedKey);
});

$("close").addEventListener("click", () => window.launcher.quit());
$("get-key").addEventListener("click", (e) => {
  e.preventDefault();
  window.launcher.openExternal("https://www.football-data.org/client/register");
});
$("change-key").addEventListener("click", (e) => {
  e.preventDefault();
  showKeyInput(true);
  $("key").focus();
});
$("key").addEventListener("input", () => {
  $("error").textContent = "";
  updateHint();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement === $("key")) $("start").click();
  if (e.key === "Escape") window.launcher.quit();
});

async function start() {
  // La clé saisie remplace celle enregistrée ; sans clé, l'app affiche LoL et la F1
  const footballKey = $("key").value.trim() || savedKey;
  const button = $("start");
  const label = button.querySelector("strong");
  const original = label.textContent;
  button.disabled = true;
  label.textContent = "Démarrage…";
  $("error").textContent = "";
  const res = await window.launcher.start({ footballKey, skipLauncher: $("skip").checked });
  if (!res.ok) {
    $("error").textContent = res.error;
    button.disabled = false;
    label.textContent = original;
  }
}

$("start").addEventListener("click", start);
