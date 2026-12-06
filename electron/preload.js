// Pont entre la page web et l'app de bureau (fenêtre principale)
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  isDesktop: true,
  notify: (title, body) => ipcRenderer.send("app:notify", { title, body }),
  editKey: () => ipcRenderer.send("app:edit-key"),
  setTheme: (theme) => ipcRenderer.send("app:theme", theme),
});

// Permet au CSS d'afficher la barre de titre personnalisée
window.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("desktop");
});
