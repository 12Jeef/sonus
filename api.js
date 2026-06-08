const ALPHABETLOWER = "abcdefghijklmnopqrstuvwxyz";
const ALPHABETUPPER = ALPHABETLOWER.toUpperCase();
const NUMBERS = "0123456789";
const BASE64 = ALPHABETLOWER+ALPHABETUPPER+NUMBERS+"-_";


export default class APIBuilder {
    #disabledLogging;
    #disabledLoggers;

    #downloads;
    #downloadCallbacks;
    #downloadCallbacksGlobal;

    constructor() {
        this.#disabledLogging = false;
        this.#disabledLoggers = [];

        if (this.isElectron()) this.initElectron();
        else this.initWeb();
    }

    isElectron() { return "electronapi" in window; }

    get disabledLogging() { return this.#disabledLogging; }
    set disabledLogging(v) { this.#disabledLogging = !!v; }
    get disabledLoggers() { return [...this.#disabledLoggers]; }
    set disabledLoggers(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => String(v));
        this.#disabledLoggers = v;
    }
    disableLogger(name) {
        name = String(name);
        if (this.isLoggerDisabled(name)) return;
        this.#disabledLoggers.push(name);
    }
    enableLogger(name) {
        name = String(name);
        if (this.isLoggerEnabled(name)) return;
        this.#disabledLoggers.splice(this.#disabledLoggers.indexOf(name), 1);
    }
    isLoggerDisabled(name) {
        name = String(name);
        return this.#disabledLoggers.includes(name);
    }
    isLoggerEnabled(name) { return !this.isLoggerDisabled(name); }
    setLoggerDisabled(name, v) {
        if (v) this.disableLogger(name);
        else this.enableLogger(name);
    }
    setLoggerEnabled(name, v) { this.setLoggerDisabled(name, !v); }

    log(state, block, output, ...outputstyles) {
        state = String(state);
        block = String(block);
        output = String(output);
        if (this.disabledLogging) return;
        if (this.disabledLoggers.includes(block)) return;
        let rgbs = {
            ERROR: [255, 0, 0],
            WARN: [255, 255, 0],
            SUCCESS: [0, 255, 0],
            E: [255, 0, 0],
            W: [255, 255, 0],
            S: [0, 255, 0],
        };
        let rgb = (state in rgbs) ? rgbs[state] : [255, 255, 255];
        console.log(
            "%c◼︎ %c"+block+output+"%c ",
            "padding: 2px 0px; padding-left: 5px; background-color: #000; color: rgb("+rgb.join(",")+");",
            "padding: 2px 0px; padding-right: 15px; background-color: #000; color: #fff;",
            ...outputstyles.map(style => {
                if (typeof(style) == "string") return style;
                style = (typeof(style) == "object" && style != null) ? style : {};
                style.padding_top = "2px";
                style.padding_bottom = "2px";
                if (!("background_color" in style)) style.background_color = "#000";
                let styleStr = [];
                for (let k in style)
                    styleStr.push(k.replace("_", "-")+":"+style[k]);
                styleStr = styleStr.join(";");
                return styleStr;
            }),
            "padding: 2px 5px; background-color: #000;",
        );
    }

    initElectron() {
        this.initDownloads();
    }
    initWeb() {

    }

    get downloads() {
        let downloads = {};
        for (let url in this.#downloads) downloads[url] = this.#downloads[url];
        return downloads;
    }

    initDownloads() {
        if (!this.isElectron()) return;
        this.#downloads = {};
        this.#downloadCallbacks = {};
        this.#downloadCallbacksGlobal = [];
        const add = url => {
            this.#downloads[url] = {
                progress: 0,
                curlen: 0, donelen: 0, totallen: 0,
            };
            this.postDownloadCallback(url, "start", { url: url, download: this.#downloads[url] });
        };
        const rem = (url, code) => {
            this.postDownloadCallback(url, "finish", { url: url, download: this.#downloads[url], code: code });
            delete this.#downloads[url];
        };
        const log = (state, url, attempt, info, ...styles) => {
            this.log(
                state,
                "DOWNLOAD",
                "%c"+attempt+" %c(%curl%c:%c"+url+"%c)"+(info==null?"":"%c - %c"+info),
                { color: "#ccc" },
                { color: "#aaa" },
                { color: "#fff" },
                { color: "#888" },
                { color: "#0ff" },
                { color: "#aaa" },
                ...(info==null?[]:[
                    { color: "#888" },
                    { color: "#ccc" },
                ]),
                ...styles,
            );
        };
        window.electronapi.onDownloadStarted(url => {
            if (url in this.#downloads) {
                log("W", url, "attempting to start download that has already started", "keeping original");
            } else {
                log("S", url, "starting download");
                add(url);
            }
        });
        window.electronapi.onDownloadProgress((url, curlen, donelen, totallen) => {
            if (url in this.#downloads) {
            } else {
                log("W", url, "attempting to progress download that has not started yet", "creating new");
                add(url);
            }
            let progress = donelen / totallen;
            log("I", url, "downloading", "%c"+Math.round(progress*100)+"% ", { color: "#0ff" });
            this.#downloads[url].progress = progress;
            this.#downloads[url].curlen = curlen;
            this.#downloads[url].donelen = donelen;
            this.#downloads[url].totallen = totallen;
            this.postDownloadCallback(url, "progress", { url: url, progress: progress, curlen: curlen, donelen: donelen, totallen: totallen, download: this.#downloads[url] });
        });
        window.electronapi.onDownloadFinished((url, resp) => {
            if (url in this.#downloads) {
                let code = JSON.parse(resp);
                if (code.type == "success");
                else if (code.type == "cancel") {
                    log("W", url, "cancelled download");
                } else {
                    let error = "?";
                    if (code.planned) {
                        let errors = {
                            ytdlerr: code.info,
                            ffmpegerr: code.info,
                        };
                        error = code.err;
                        if (code.err in errors) error += " : "+errors[code.err];
                    } else {
                        error = code.err;
                    }
                    log("E", url, "error in download - "+error);
                }
                log("S", url, "finishing download");
                rem(url, code);
            } else {
                log("W", url, "attempting to finish download that has not started yet");
            }
        });
    }
    addDownloadCallback(url, event, f) {
        url = String(url);
        event = String(event);
        if (typeof(f) != "function") return;
        if (!(url in this.#downloadCallbacks)) this.#downloadCallbacks[url] = {};
        if (!(event in this.#downloadCallbacks[url])) this.#downloadCallbacks[url][event] = {};
        if (this.#downloadCallbacks[url][event].includes(f)) return;
        this.#downloadCallbacks[url][event].push(f);
    }
    remDownloadCallback(url, event, f) {
        url = String(url);
        event = String(event);
        if (typeof(f) != "function") return;
        if (!(url in this.#downloadCallbacks)) return;
        if (!(event in this.#downloadCallbacks[url])) return;
        if (!this.#downloadCallbacks[url][event].includes(f)) return;
        this.#downloadCallbacks[url][event].splice(this.#downloadCallbacks[url][event].indexOf(f), 1);
        if (this.#downloadCallbacks[url][event].length <= 0) delete this.#downloadCallbacks[url][event];
        if (Object.keys(this.#downloadCallbacks[url]).length <= 0) delete this.#downloadCallbacks[url];
    }
    addGlobalDownloadCallback(f) {
        if (typeof(f) != "function") return;
        if (this.#downloadCallbacksGlobal.includes(f)) return;
        this.#downloadCallbacksGlobal.push(f);
    }
    remGlobalDownloadCallback(f) {
        if (typeof(f) != "function") return;
        if (!this.#downloadCallbacksGlobal.includes(f)) return;
        this.#downloadCallbacksGlobal.splice(this.#downloadCallbacksGlobal.indexOf(f), 1);
    }
    postDownloadCallback(url, event, data) {
        url = String(url);
        event = String(event);
        this.#downloadCallbacksGlobal.forEach(f => f(url, event, data));
        if (!(url in this.#downloadCallbacks)) return;
        if (!(event in this.#downloadCallbacks[url])) return;
        this.#downloadCallbacks[url][event].forEach(f => f(data));
    }
    requestDownload(url) {
        if (!this.isElectron()) return;
        window.electronapi.sendDownload(String(url));
    }
    cancelDownload(url) {
        if (!this.isElectron()) return;
        window.electronapi.sendDownloadCancel(String(url));
    }
}
