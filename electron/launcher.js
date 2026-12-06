const $ = (id) => document.getElementById(id);
let savedKey = "";

function showKeyInput(show) {
  $("key-block").classList.toggle("hidden", !show);
  $("key-saved").classList.toggle("hidden", show || !savedKey);
}

window.launcher.getConfig().then((cfg) => {
  savedKey = cfg.footballKey || "";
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
$("key").addEventListener("input", () => ($("error").textContent = ""));

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement === $("key")) $("real").click();
  if (e.key === "Escape") window.launcher.quit();
});

async function start(mode, button) {
  // La clé saisie remplace celle enregistrée ; en mode démo on garde la clé existante
  const footballKey = $("key").value.trim() || savedKey;
  if (mode === "real" && !footballKey) {
    $("error").textContent = "Colle d'abord ta clé football-data.org.";
    showKeyInput(true);
    $("key").focus();
    return;
  }
  const label = button.querySelector("strong");
  const original = label.textContent;
  $("real").disabled = $("demo").disabled = true;
  label.textContent = "Démarrage…";
  $("error").textContent = "";
  const res = await window.launcher.start({ mode, footballKey, skipLauncher: false });
  if (!res.ok) {
    $("error").textContent = res.error;
    $("real").disabled = $("demo").disabled = false;
    label.textContent = original;
  }
}

$("real").addEventListener("click", () => start("real", $("real")));
$("demo").addEventListener("click", () => start("demo", $("demo")));
