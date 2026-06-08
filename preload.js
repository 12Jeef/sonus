const { ipcRenderer, contextBridge } = require("electron");

contextBridge.exposeInMainWorld("electronapi", {
    sendDownload: url => ipcRenderer.send("download", url),
    sendDownloadCancel: url => ipcRenderer.send("download-cancel", url),
    onDownloadStarted: f => ipcRenderer.on("download-started", (e, url) => f(url)),
    onDownloadProgress: f => ipcRenderer.on("download-progress", (e, url, curlen, donelen, totallen) => f(url, curlen, donelen, totallen)),
    onDownloadFinished: f => ipcRenderer.on("download-finished", (e, url, resp) => f(url, resp)),
});