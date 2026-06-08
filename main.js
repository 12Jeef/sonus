"use strict";
// Object.defineProperty(exports, "__esModule", { value: true });

const path = require("path");
const fs = require("fs");

const ytdl = require("ytdl-core");
const ffmpeg = require("fluent-ffmpeg");

const { ActionModule, Action, SimpleAction } = require("./actionmodule.js");

const electron = require("electron");
const app = electron.app;
const ipc = electron.ipcMain;

let window = null;
let requestClose = false;


class Updater extends ActionModule {
    constructor() {
        super();
    }

    _update() {
        console.log("[updater] queued: "+this.actionsQueued.length+", started: "+this.actionsStarted.length+", requested close: "+requestClose);
        if (this.actionsQueued.length > 0) return;
        if (this.actionsStarted.length > 0) return;
        if (requestClose) app.quit();
    }
}

const updater = new Updater();

function createWindow() {
    if (window) return;

    requestClose = false;

    window = new electron.BrowserWindow({
        width: 1250,
        height: 750,
        show: false,
        resizable: true,
        titleBarStyle: "hidden",
        trafficLightPosition: { x: 12, y: 12 },
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
        },
    });
    window.loadURL("file://"+path.join(__dirname, "index.html"));
    window.once("ready-to-show", () => {
        window.show();
        updater.update();
    });

    window.on("closed", () => {
        window = null;
        requestClose = true;
        updater.update();
    });
    window.on("unresponsive", () => {
    });
    window.webContents.on("did-fail-load", () => {
        window = null;
        requestClose = true;
        updater.update();
    });
    window.webContents.on("will-navigate", (e, url) => {
        if (url != e.sender.getURL()) {
            e.preventDefault();
            electron.shell.openExternal(url);
        }
    });
    updater.update();
}

let filelocks = {};

function lockFile(file, action) { filelocks[file] = action; }
function unlockFile(file) { delete filelocks[file]; }
function isFileLocked(file) { return file in filelocks; }

let downloadlocks = {};

function lockDownload(url, action) { downloadlocks[url] = action; lockFile(path.join(__dirname, "assets", "songs", url+".mp3")); }
function unlockDownload(url) { delete downloadlocks[url]; unlockFile(path.join(__dirname, "assets", "songs", url+".mp3")); }
function isDownloadLocked(url) { return (url in downloadlocks) || isFileLocked(path.join(__dirname, "assets", "songs", url+".mp3")); }

ipc.on("download", (e, url) => {
    url = String(url);
    console.log("["+url+"] received thru ipc");
    let action = new Action();
    // action.canStartFunction = () => isDownloadLocked(url);
    action.programFunction = () => {
        return new Promise((res, rej) => {
            action.rej = rej;
            // lockDownload(url);
            console.log("["+url+"] started");
            if (window) window.webContents.send("download-started", url);
            if (isDownloadLocked(url)) {
                console.log("["+url+"] rejected - already downloading");
                return rej({ type: "err", planned: true, err: "alreadydownloading" });
            }
            lockDownload(url, action);
            let stream = action.stream = ytdl(
                url,
                {
                    filter: "audioonly",
                },
            );
            stream.on("error", e => {
                if (!action.inProgress) return;
                // if (window) window.webContents.send("download-error", url, e.message);
                rej({ type: "err", planned: true, err: "ytdlerr", info: e.message });
            });
            stream.on("progress", (curlen, donelen, totallen) => {
                if (!action.inProgress) return;
                if (window) window.webContents.send("download-progress", url, curlen, donelen, totallen);
            });
            let command = action.command = ffmpeg({ source: stream })
                .on("error", err => {
                    if (!action.inProgress) return;
                    // if (window) window.webContents.send("download-err", url, e.message);
                    rej({ type: "err", planned: true, err: "ffmpegerr", info: String(e) });
                })
                .on("end", () => {
                    if (!action.inProgress) return;
                    res(null);
                })
                .save(url+".mp3");
        });
    };
    action.postFunction = () => {
        unlockDownload(url);
        let code = action.resolveCode;
        console.log("["+url+"] finished - "+JSON.stringify(code));
        let resp = null;
        if (code == null) {
            resp = {
                type: "success",
                planned: true,
            };
        } else {
            if (typeof(code) == "object") {
                if (code.planned) {
                    resp = code;
                } else {
                    resp = {
                        type: "err",
                        planned: false,
                        err: JSON.stringify(code),
                    };
                }
            } else {
                resp = {
                    type: "err",
                    planned: false,
                    err: String(code),
                };
            }
        }
        if (window) window.webContents.send("download-finished", url, JSON.stringify(resp));
    };
    updater.queueAction(action);
});
ipc.on("download-cancel", (e, url) => {
    url = String(url);
    if (!isDownloadLocked(url)) return;
    let action = downloadlocks[url];
    action.command.kill("SIGKILL");
    action.rej({ type: "cancel", planned: true });
});

/*
function createFileAction(file, f) {
    file = path.join(__dirname, ...file);
    let action = new Action();
    action.allowStart = () => {
        return !(file in filelocks);
    };
    action._start = () => {
        lockFile(file);
        const f2 = async file => {
            await f(file);
        };
    };
}
*/

// let downloads = {};

/*
ipc.on("download", (e, url) => {
    url = String(url);
    let file = path.join(__dirname, "assets", "songs", url+".mp3");
    let identifier = "["+url+"]";
    console.log("RECEIVED DOWNLOAD: "+identifier);
    let action = new Action();
    let stream, command;
    action.allowStart = () => {
        return !(file in filelocks);
    };
    action._start = () => {
        lockFile(file);
        console.log("STARTED DOWNLOAD: "+identifier);
        if (window) window.webContents.send("download-started", url);
        if (url in downloads) {
            console.log("REJECTED DOWNLOAD: "+identifier+" - already downloading");
            if (window) window.webContents.send("download-error", url, "Already downloading");
            action.error();
            return;
        }
        downloads[url] = action;
        stream = ytdl(
            url,
            {
                filter: "audioonly",
            },
        );
        stream.on("error", e => {
            if (!(action.isDoing && !action.isDone)) return;
            console.log("DOWNLOAD YTDL ERR: "+identifier+" - "+e.message);
            if (window) window.webContents.send("download-error", url, e.message);
            action.error();
        });
        stream.on("progress", (curlen, donelen, totallen) => {
            if (!(action.isDoing && !action.isDone)) return;
            if (window) window.webContents.send("download-progress", url, curlen, donelen, totallen);
        });
        command = ffmpeg({ source: stream })
            .on("error", err => {
                if (!(action.isDoing && !action.isDone)) return;
                console.log("DOWNLOAD FFMPEG ERR: "+identifier+" - "+e.message);
                if (window) window.webContents.send("download-err", url, e.message);
                action.error();
            })
            .on("end", () => {
                if (!(action.isDoing && !action.isDone)) return;
                action.finish();
            })
            .save(url+".mp3");
    };
    action._finish = () => {
        unlockFile(file);
        delete downloads[url];
        console.log("FINISHED DOWNLOAD: "+identifier);
        if (window) window.webContents.send("download-finished", url);
    };
    action._cancel = () => {
        command.kill("SIGKILL");
        console.log("DOWNLOAD CANCEL: "+identifier);
        if (window) window.webContents.send("download-canceled", url);
    };
    updater.queueAction(action);
});
ipc.on("download-cancel", (e, url) => {
    if (url in downloads) downloads[url].cancel();
    else console.log("REJECTED DOWNLOAD CANCEL: ["+url+"] - doesn't exist");
});

ipc.on("file-read", (e, id, name) => {
});
*/

app.on("ready", () => {
    createWindow();
    updater.update();
});

app.on("window-all-closed", () => {
    requestClose = true;
    updater.update();
});

app.on("quit", () => {
    updater.update();
});

app.on("activate", () => {
    createWindow();
    updater.update();
});

updater.update();
