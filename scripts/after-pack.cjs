// electron-builder ignore toujours les dossiers node_modules des "extraResources" :
// on copie à la main ceux du serveur Next.js autonome dans l'app empaquetée.
const { cpSync } = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const resources =
    context.electronPlatformName === "darwin"
      ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
      : path.join(context.appOutDir, "resources");
  const from = path.join(context.packager.projectDir, ".next", "standalone", "node_modules");
  cpSync(from, path.join(resources, "server", "node_modules"), { recursive: true, dereference: true });
  console.log("  • node_modules du serveur copiés");
};
