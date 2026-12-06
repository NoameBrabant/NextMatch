// Après `next build` : complète le serveur autonome pour qu'il tourne seul
// dans l'app Electron (fichiers statiques + dossier public), et retire les
// fichiers .env pour ne jamais embarquer de clé dans l'installeur.
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const standalone = join(root, ".next", "standalone");
if (!existsSync(standalone)) {
  console.error("Pas de dossier .next/standalone : lance d'abord `next build`.");
  process.exit(1);
}

cpSync(join(root, ".next", "static"), join(standalone, ".next", "static"), { recursive: true });
cpSync(join(root, "public"), join(standalone, "public"), { recursive: true });

for (const f of readdirSync(standalone)) {
  if (f.startsWith(".env")) rmSync(join(standalone, f));
}
console.log("Serveur autonome prêt :", standalone);
