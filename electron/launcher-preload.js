const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("launcher", {
  getConfig: () => ipcRenderer.invoke("launcher:get-config"),
  start: (choice) => ipcRenderer.invoke("launcher:start", choice),
  quit: () => ipcRenderer.send("launcher:quit"),
  openExternal: (url) => ipcRenderer.send("open-external", url),
});
