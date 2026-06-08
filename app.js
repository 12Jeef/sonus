import APIBuilder from "./api.js";

const API = new APIBuilder();



const ALPHABETLOWER = "abcdefghijklmnopqrstuvwxyz";
const ALPHABETUPPER = ALPHABETLOWER.toUpperCase();
const NUMBERS = "0123456789";
const BASE64 = ALPHABETLOWER+ALPHABETUPPER+NUMBERS+"-_";

const DUMMYURL = "http://www.example.com/";


function getTime() {
    return new Date().getTime();
}

function shuffle(v) {
    v = Array.isArray(v) ? Array.from(v) : [];
    let ci = v.length, ri;
    while (ci > 0) {
        ri = Math.floor(Math.random() * ci);
        ci--;
        [v[ci], v[ri]] = [v[ri], v[ci]];
    }
    return v;
}

function loadAudio(src) {
    return new Promise((res, rej) => {
        let audio = new Audio();
        audio.addEventListener("canplay", e => res(audio));
        audio.addEventListener("error", e => rej(e));
        audio.src = src;
    });
}

const AUDIODATACACHE = {};
function loadAudioData(src) {
    return new Promise((res, rej) => {
        if (src in AUDIODATACACHE) return res(AUDIODATACACHE[src]);
        loadAudio(src)
            .then(audio => {
                AUDIODATACACHE[src] = {
                    duration: audio.duration*1000,
                };
                res(AUDIODATACACHE[src]);
            })
            .catch(e => rej(e));
    });
}

function rgbToHsv(r, g, b) {
    r = (typeof(r) == "number" && !Number.isNaN(r) && Number.isFinite(r)) ? Math.min(255, Math.max(0, r)) : 0;
    g = (typeof(g) == "number" && !Number.isNaN(g) && Number.isFinite(g)) ? Math.min(255, Math.max(0, g)) : 0;
    b = (typeof(b) == "number" && !Number.isNaN(b) && Number.isFinite(b)) ? Math.min(255, Math.max(0, b)) : 0;
    r /= 255; g /= 255; b /= 255;
    let rgb = [r, g, b];
    let cmax = Math.max(r, g, b);
    let cmin = Math.min(r, g, b);
    let delta = cmax-cmin;
    let h = 0;
    if (delta > 0) {
        for (let i = 0; i < 3; i++) {
            if (cmax != rgb[i]) continue;
            h = 60 * ((((rgb[(i+1)%3] - rgb[(i+2)%3]) / delta) + 2*i) % 6);
            break;
        }
    }
    h = ((h%360)+360)%360;
    let s = (cmax == 0) ? 0 : (delta/cmax);
    let v = cmax;
    return [h, s, v];
}
function hsvToRgb(h, s, v) {
    h = (typeof(h) == "number" && !Number.isNaN(h) && Number.isFinite(h)) ? (((h%360)+360)%360) : 0;
    s = (typeof(s) == "number" && !Number.isNaN(s) && Number.isFinite(s)) ? Math.min(1, Math.max(0, s)) : 0;
    v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 0;
    let c = v * s;
    let x = c * (1 - Math.abs(((h/60) % 2) - 1));
    let m = v - c;
    let rgb = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
        if (h < 120*i || h >= 120*(i+1)) continue;
        h -= 120*i;
        let u = i, v = (i+1)%3;
        if (h >= 60) [u, v] = [v, u];
        [rgb[u], rgb[v]] = [c, x];
        break;
    }
    return rgb.map(v => (v+m)*255);
}

const TIMEUNITS = {
    ms: 1,
    s: 1000,
    min: 60,
    hr: 60,
    day: 24,
    yr: 365
};
function splitTime(t) {
    if (typeof(t) != "number") return null;
    if (Number.isNaN(t) || !Number.isFinite(t)) return null;
    if (t < 0) return splitTime(-t).map(v => -v);
    let a = [t];
    for (let k in TIMEUNITS) {
        let per = TIMEUNITS[k];
        a.push(Math.floor(a[a.length-1] / per));
        a[a.length-2] -= a[a.length-1] * per;
    }
    let a0 = a.shift();
    a[0] += a0;
    return a;
}

function editDistance(s1, s2) {
    s1 = String(s1).toUpperCase();
    s2 = String(s2).toUpperCase();
    let costs = new Array();
    for (let i = 0; i <= s1.length; i++) {
        let lastv = i;
        for (let j = 0; j <= s2.length; j++) {
            if (i == 0) costs[j] = j;
            else {
                if (j > 0) {
                    let newv = costs[j-1];
                    if (s1[i-1] != s2[j-1])
                        newv = Math.min(Math.min(newv, lastv), costs[j]) + 1;
                    costs[j-1] = lastv;
                    lastv = newv;
                }
            }
        }
        if (i > 0) costs[s2.length] = lastv;
    }
    return costs[s2.length];
}
function similarityScore(s1, s2) {
    s1 = String(s1).toUpperCase();
    s2 = String(s2).toUpperCase();
    let long = s1, short = s2;
    if (s2.length > s1.length) [long, short] = [short, long];
    if (long.length <= 0) return 1;
    return (long.length - editDistance(long, short)) / long.length;
}
// similarity score and match (single direction)
function similaritySingle(s, sc) {
    s = s.toLowerCase();
    sc = sc.toLowerCase();
    let match = new Array(sc.length).fill(false), i = 0, j = 0, score = 0;
    for (; j < s.length; j++) {
        // find next character of source that is a letter or number
        while (j < s.length && !(ALPHABETLOWER+NUMBERS).includes(s.charAt(j))) j++;
        // out of bounds, exit
        if (j >= s.length) break;
        // find next character of comparison that is a letter or number AND matches
        while (i < sc.length && (!(ALPHABETLOWER+NUMBERS).includes(sc.charAt(i)) || sc.charAt(i) != s.charAt(j))) i++;
        // out of bounds, exit
        if (i >= sc.length) break;
        match[i++] = true;
        score++;
    }
    return [match, score];
}
// similarity score and match (full implementation)
function similarity(s, sc) {
    // dual direction (forward and backward)
    let match0, score0, match1, score1;
    [match0, score0] = similaritySingle(s, sc);
    [match1, score1] = similaritySingle(s.split("").reverse().join(""), sc.split("").reverse("").join(""));
    match1 = match1.reverse();
    // score difference
    if (score0 > score1) return [match0, score0];
    if (score1 > score0) return [match1, score1];
    // score same!!! compare using cohesiveness
    // basically, the least amount of 'parts' it matched, the better
    // meaning it matched more likely with a whole word and not scattered letters
    let parts0 = 0, parts1 = 0;
    for (let i = 0; i <= match0.length; i++) {
        let pm0 = !!match0[i-1], m0 = !!match0[i];
        let pm1 = !!match1[i-1], m1 = !!match1[i];
        if (pm0 != m0) parts0 += 0+m0;
        if (pm1 != m1) parts1 += 0+m1;
    }
    if (parts0 < parts1) return [match0, score0]
    if (parts1 < parts0) return [match1, score1];
    // wtf same number of parts how
    // just go with the first idk
    return [match0, score0];
}

export class ContextMenu {
    #parent;
    #children;

    #elem;
    #text;
    #dropicon;
    #dropdown;
    #shortcut;

    #isDivider;

    constructor(textvalue, shortcutvalue="") {
        this.#parent = null;
        this.#children = [];

        this.#elem = document.createElement("div");
        this.#text = document.createElement("span");
        this.#dropicon = document.createElement("div");
        this.dropicon.classList.add("icon");
        this.dropicon.classList.add("dropicon");
        this.#dropdown = document.createElement("div");
        this.dropdown.classList.add("dropdown");
        this.#shortcut = document.createElement("div");
        this.shortcut.classList.add("shortcut");

        this.parent = null;

        this.textValue = textvalue;
        this.shortcutValue = shortcutvalue;
    }

    get parent() { return this.#parent; }
    set parent(v) {
        v = (v instanceof ContextMenu || v instanceof App) ? v : null;
        if (this.parent == v) return;
        this.unhook();
        this.#parent = v;
        this.hook();
    }
    hasParent() { return this.parent instanceof ContextMenu || this.parent instanceof App; }
    hook() {
        if (!this.hasParent()) return;
        this.elem.classList.remove("contextmenu");
        if (this.parent instanceof ContextMenu) {
            this.parent.dropdown.appendChild(this.elem);
            this.elem.classList.add("item");
        } else if (this.parent instanceof App) {
            document.body.appendChild(this.elem);
            this.elem.classList.add("contextmenu");
        }
        this.push();
    }
    unhook() {
        if (!this.hasParent()) return;
        this.elem.remove();
    }
    push() {
        this.elem.classList.remove("divider");
        if (this.parent instanceof App) {
            this.isDivider = false;
            this.text.remove();
            this.dropicon.remove();
            this.shortcut.remove();
            this.elem.appendChild(this.dropdown);
            return;
        }
        if (this.isDivider) {
            this.elem.classList.add("divider");
            this.text.remove();
            this.dropicon.remove();
            this.dropdown.remove();
            this.shortcut.remove();
            return;
        }
        this.elem.appendChild(this.text);
        this.elem.appendChild(this.shortcut);
        if (this.children.length > 0) {
            this.elem.appendChild(this.dropicon);
            this.elem.appendChild(this.dropdown);
        } else {
            this.dropicon.remove();
            this.dropdown.remove();
        }
    }
    place(x, y) {
        if (!this.hasParent()) return;
        if (!(this.parent instanceof App)) return;
        this.elem.style.left = x+"px";
        this.elem.style.top = y+"px";
        this.fit();
    }
    fit() {
        if (this.children.length <= 0) return;
        this.dropdown.style.setProperty("--x", "0px");
        this.dropdown.style.setProperty("--y", "0px");
        let rect = this.dropdown.getBoundingClientRect();
        let right = rect.right, left = rect.left;
        let bottom = rect.bottom, top = rect.top;
        let ox = 0, oy = 0;
        if (right > window.innerWidth) ox = window.innerWidth - right;
        if (left < 0) ox = 0 - left;
        if (bottom > window.innerHeight) oy = window.innerHeight - bottom;
        if (top < 0) oy = 0 - top;
        this.dropdown.style.setProperty("--x", ox+"px");
        this.dropdown.style.setProperty("--y", oy+"px");
        this.children.forEach(menu => menu.fit());
    }

    get elem() { return this.#elem; }
    get text() { return this.#text; }
    get dropicon() { return this.#dropicon; }
    get dropdown() { return this.#dropdown; }
    get shortcut() { return this.#shortcut; }

    get textValue() { return this.text.textContent; }
    set textValue(v) { this.text.textContent = v; }
    get shortcutValue() { return this.shortcut.textContent; }
    set shortcutValue(v) { this.shortcut.textContent = v; }

    get disabled() { return this.elem.classList.contains("disabled"); }
    set disabled(v) {
        if (!!v) this.elem.classList.add("disabled");
        else this.elem.classList.remove("disabled");
    }
    get enabled() { return !this.disabled; }
    set enabled(v) { this.disabled = !v; }

    get children() { return [...this.#children]; }
    addChild(v) {
        if (!(v instanceof ContextMenu)) return;
        if (this.hasChild(v)) return;
        this.#children.push(v);
        v.parent = this;
        this.push();
        return v;
    }
    remChild(v) {
        if (!(v instanceof ContextMenu)) return;
        if (!this.hasChild(v)) return;
        // this.#children = this.#children.filter(v2 => v2 != v);
        this.#children.splice(this.#children.indexOf(v), 1);
        v.parent = null;
        this.push();
        return v;
    }
    hasChild(v) {
        if (!(v instanceof ContextMenu)) return false;
        return this.#children.includes(v);
    }
    clearChildren() {
        this.children.forEach(child => this.remChild(child));
    }

    get isDivider() { return this.#isDivider; }
    set isDivider(v) {
        v = !!v;
        if (this.isDivider == v) return;
        this.#isDivider = v;
        this.push();
    }
}

export class ColorPicker {
    #h; #s; #v; #a;

    #elem;
    #title;
    #box;
    #boxdot;
    #slidersat;
    #sliderval;
    #sliderhue;
    #slideralphaouter;
    #slideralpha;
    #templatebox;
    #templates;
    #templatesPerRow;

    #useAlpha;

    constructor(title="Color Picker") {
        this.#elem = document.createElement("div");
        this.elem.classList.add("colorpicker");
        this.elem.addEventListener("mousedown", e => e.stopPropagation());
        this.#title = document.createElement("div");
        this.elem.appendChild(this.title);
        this.title.classList.add("title");
        this.#box = document.createElement("div");
        this.elem.appendChild(this.box);
        this.box.classList.add("box");
        this.box.addEventListener("mousedown", e => {
            const off = e => {
                document.body.removeEventListener("mouseup", off);
                document.body.removeEventListener("mousemove", drag);
            };
            const drag = e => {
                let rect = this.box.getBoundingClientRect();
                let s = (e.pageX - rect.left) / rect.width;
                let v = (e.pageY - rect.top) / rect.height;
                v = 1 - v;
                let hsva = this.hsva;
                [hsva[1], hsva[2]] = [s, v];
                this.hsva = hsva;
            };
            document.body.addEventListener("mouseup", off);
            document.body.addEventListener("mousemove", drag);
        });
        this.#boxdot = document.createElement("div");
        this.box.appendChild(this.boxdot);
        this.boxdot.classList.add("dot");
        this.#slidersat = document.createElement("input");
        this.elem.appendChild(this.slidersat);
        this.slidersat.classList.add("slidersat");
        this.slidersat.type = "range";
        this.slidersat.min = "0";
        this.slidersat.max = "1";
        this.slidersat.step = "0.01";
        this.slidersat.addEventListener("input", e => {
            let value = parseFloat(this.slidersat.value);
            let hsva = this.hsva;
            hsva[1] = value;
            this.hsva = hsva;
        });
        this.#sliderval = document.createElement("input");
        this.elem.appendChild(this.sliderval);
        this.sliderval.classList.add("sliderval");
        this.sliderval.type = "range";
        this.sliderval.min = "0";
        this.sliderval.max = "1";
        this.sliderval.step = "0.01";
        this.sliderval.addEventListener("input", e => {
            let value = 1 - parseFloat(this.sliderval.value);
            let hsva = this.hsva;
            hsva[2] = value;
            this.hsva = hsva;
        });
        this.#sliderhue = document.createElement("input");
        this.elem.appendChild(this.sliderhue);
        this.sliderhue.classList.add("sliderhue");
        this.sliderhue.type = "range";
        this.sliderhue.min = "0";
        this.sliderhue.max = "360";
        this.sliderhue.step = "1";
        this.sliderhue.addEventListener("input", e => {
            let value = parseFloat(this.sliderhue.value);
            let hsva = this.hsva;
            hsva[0] = value;
            this.hsva = hsva;
        });
        this.#slideralphaouter = document.createElement("div");
        this.elem.appendChild(this.slideralphaouter);
        this.slideralphaouter.classList.add("slideralphaouter");
        let top = document.createElement("div");
        let bottom = document.createElement("div");
        top.classList.add("top");
        bottom.classList.add("bottom");
        this.slideralphaouter.appendChild(top);
        this.slideralphaouter.appendChild(bottom);
        this.#slideralpha = document.createElement("input");
        this.slideralphaouter.appendChild(this.slideralpha);
        this.slideralpha.classList.add("slideralpha");
        this.slideralpha.type = "range";
        this.slideralpha.min = "0";
        this.slideralpha.max = "1";
        this.slideralpha.step = "0.01";
        this.slideralpha.addEventListener("input", e => {
            let value = parseFloat(this.slideralpha.value);
            let hsva = this.hsva;
            hsva[3] = value;
            this.hsva = hsva;
        });
        this.#templatebox = document.createElement("div");
        this.#elem.appendChild(this.templatebox);
        this.templatebox.classList.add("templates");
        this.#templates = [];

        this.titlevalue = title;

        this.hsva = [0, 1, 1, 1];

        this.templatesPerRow = 5;

        this.useAlpha = true;
    }

    get elem() { return this.#elem; }
    get title() { return this.#title; }
    get box() { return this.#box; }
    get boxdot() { return this.#boxdot; }
    get slidersat() { return this.#slidersat; }
    get sliderval() { return this.#sliderval; }
    get sliderhue() { return this.#sliderhue; }
    get slideralphaouter() { return this.#slideralphaouter; }
    get slideralpha() { return this.#slideralpha; }
    get templatebox() { return this.#templatebox; }

    get templates() { return [...this.#templates.map(v => [...v])]; }
    set templates(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => Array.isArray(v) ? Array.from(v) : []).map(v => {
            while (v.length < 4) v.push(255);
            while (v.length > 4) v.pop();
            return v;
        });
        v = v.map(v => v.map(v => (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(255, Math.max(0, v)) : 0));
        this.#templates = v;
        this.push();
    }
    addTemplateColor(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        while (v.length < 4) v.push(255);
        while (v.length > 4) v.pop();
        this.#templates.push(v);
        this.push();
    }
    remTemplateColor(i) {
        i = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.round(i) : -1;
        if (i < 0 || i >= this.#templates.length) return;
        this.#templates.splice(i, 1);
        this.push();
    }
    setTemplateColor(i, v) {
        i = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.round(i) : -1;
        if (i < 0 || i >= this.#templates.length) return;
        v = Array.isArray(v) ? Array.from(v) : [];
        while (v.length < 4) v.push(255);
        while (v.length > 4) v.pop();
        this.#templates[i] = v;
        this.push();
    }
    clearTemplateColors() {
        this.#templates = [];
        this.push();
    }

    get templatesPerRow() { return this.#templatesPerRow; }
    set templatesPerRow(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.max(1, Math.round(v)) : 1;
        if (this.templatesPerRow == v) return;
        this.elem.style.setProperty("--n", v);
    }

    get titlevalue() { return this.title.textContent; }
    set titlevalue(v) { this.title.textContent = v; }

    get h() { return this.#h; }
    set h(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(360, Math.max(0, v)) : 0;
        if (this.h == v) return;
        this.#h = v;
        if (this.sliderhue.value != v) this.sliderhue.value = v;
        this.push();
        this.onSet();
    }
    get s() { return this.#s; }
    set s(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 0;
        if (this.s == v) return;
        this.#s = v;
        if (this.slidersat.value != v) this.slidersat.value = v;
        this.push();
        this.onSet();
    }
    get v() { return this.#v; }
    set v(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 0;
        if (this.v == v) return;
        this.#v = v;
        v = 1 - v;
        if (this.sliderval.value != v) this.sliderval.value = v;
        this.push();
        this.onSet();
    }
    get a() { return this.useAlpha ? 1 : this.#a; }
    set a(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 0;
        if (this.a == v) return;
        this.#a = v;
        if (this.slideralpha.value != v) this.slideralpha.value = v;
        this.push();
        this.onSet();
    }
    get hsv() { return [this.h, this.s, this.v]; }
    set hsv(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        if (v.length != 3) return;
        [this.h, this.s, this.v] = v;
    }
    get hsva() { return [this.h, this.s, this.v, this.a]; }
    set hsva(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        if (v.length != 4) return;
        [this.h, this.s, this.v, this.a] = v;
    }
    get rgb() { return hsvToRgb(...this.hsv); }
    set rgb(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        if (v.length != 3) return;
        this.hsv = rgbToHsv(...v);
    }
    get rgba() { return [...this.rgb, this.a*255]; }
    set rgba(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        if (v.length != 4) return;
        this.rgb = v.slice(0, 3);
        this.a = v[3]/255;
    }

    get useAlpha() { return this.#useAlpha; }
    set useAlpha(v) {
        v = !!v;
        if (this.useAlpha == v) return;
        this.#useAlpha = v;
        this.push();
    }

    onSet() {}

    hook() {
        document.body.appendChild(this.elem);
        this._unhook = e => {
            e.stopPropagation();
            this.unhook();
        };
        document.body.addEventListener("mousedown", this._unhook);
    }
    unhook() {
        document.body.removeEventListener("mousedown", this._unhook);
        delete this._unhook;
        this.elem.remove();
    }
    place(x, y) {
        this.elem.style.left = x+"px";
        this.elem.style.top = y+"px";
        this.fit();
    }
    fit() {
        let rect = this.elem.getBoundingClientRect();
        let right = rect.right, left = rect.left;
        let bottom = rect.bottom, top = rect.top;
        let ox = 0, oy = 0;
        if (right > window.innerWidth) ox = window.innerWidth - right;
        if (left < 0) ox = 0 - left;
        if (bottom > window.innerHeight) oy = window.innerHeight - bottom;
        if (top < 0) oy = 0 - top;
        this.elem.style.transform = "translate("+ox+"px, "+oy+"px)";
    }
    push() {
        let obj = {
            "color": this.rgb,
            "box-x-max": hsvToRgb(this.h, 1, 1),
            "box": this.rgb,
            "box-x": (this.s*100)+"%",
            "box-y": ((1-this.v)*100)+"%",
            "slider-hue": hsvToRgb(this.h, 1, 1),
            "slider-sat-min": hsvToRgb(this.h, 0, this.v),
            "slider-sat-max": hsvToRgb(this.h, 1, this.v),
            "slider-sat": this.rgb,
            "slider-val-min": hsvToRgb(this.h, this.s, 1),
            "slider-val-max": hsvToRgb(this.h, this.s, 0),
            "slider-val": this.rgb,
            "slider-alpha-min": [...this.rgb, 0],
            "slider-alpha-max": [...this.rgb, 1],
            "slider-alpha": this.rgb,
        };
        for (let k in obj) {
            let v = obj[k];
            if (Array.isArray(v)) v = (v.length == 3) ? "rgb("+v.join(",")+")" : (v.length == 4) ? "rgba("+v.join(",")+")" : String(v);
            this.elem.style.setProperty("--"+k, v);
        }
        this.slideralphaouter.style.display = this.useAlpha ? "" : "none";
        this.templatebox.innerHTML = "";
        this.templates.forEach(color => {
            let item = document.createElement("button");
            this.templatebox.appendChild(item);
            item.classList.add("item");
            let match = 0;
            for (let i = 0; i < 4; i++) {
                if (Math.abs(this.rgba[i]-color[i]) > 1) continue;
                match++;
            }
            if (match == 4) item.classList.add("this");
            for (let i = 0; i < 4; i++) {
                let row = document.createElement("div");
                item.appendChild(row);
                row.classList.add("row");
                if (i%2 == 0) row.classList.add("right");
                else row.classList.add("left");
                row.style.setProperty("--i", i);
            }
            let display = document.createElement("div");
            item.appendChild(display);
            display.classList.add("display");
            display.style.backgroundColor = "rgba("+[...color.slice(0, 3), color[3]/255].join(",")+")";
            item.addEventListener("click", e => {
                this.rgba = color;
            });
        });
        if (this.templates.length > 0) this.elem.appendChild(this.templatebox);
        else this.templatebox.remove();
    }
}

class View {
    #app;

    #handlers;

    constructor() {
        this.#app = null;
        this.#handlers = {};
    }

    get app() { return this.#app; }
    set app(v) {
        v = (v instanceof App) ? v : null;
        if (this.app == v) return;
        this.unhook();
        this.#app = v;
        this.hook();
        return;
    }
    hasApp() { return this.app instanceof App; }

    addHandler(name, f) {
        name = String(name);
        if (typeof(f) != "function") return;
        if (!(name in this.#handlers)) this.#handlers[name] = [];
        if (this.#handlers[name].includes(f)) return;
        this.#handlers[name].push(f);
    }
    remHandler(name, f) {
        name = String(name);
        if (typeof(f) != "function") return;
        if (!(name in this.#handlers)) return;
        if (!this.#handlers[name].includes(f)) return;
        // this.#handlers[name] = this.#handlers[name].filter(f2 => f2 != f);
        this.#handlers[name].splice(this.#handlers[name].indexOf(f), 1);
    }
    post(name, data) {
        name = String(name);
        if (!(name in this.#handlers)) return;
        this.#handlers[name].forEach(f => f(data));
    }

    hook() { this.post("hook", null); }
    unhook() { this.post("unhook", null); }
    push() { this.post("push", null); }
    lazypush() { this.post("lazypush", null); }
}

export class Song {
    #id;

    #name;
    #authors;

    #tags;

    constructor(id, name, authors, tags=null) {
        this.id = id;

        this.name = name;
        this.authors = authors;
        this.tags = tags;
    }

    get id() { return this.#id; }
    set id(v) { this.#id = Song.verifyId(v); }

    get name() { return this.#name; }
    set name(v) { this.#name = (v == null) ? null : String(v).trim(); }
    hasName() { return typeof(this.name) == "string"; }
    get authors() { return [...this.#authors]; }
    set authors(v) { this.#authors = (Array.isArray(v) ? Array.from(v) : (typeof(v) == "string") ? [v] : []).filter(v => v != null).map(v => String(v)); }
    addAuthor(v) {
        if (v == null) return;
        v = String(v);
        if (this.hasAuthor(v)) return;
        this.#authors.push(v);
    }
    remAuthor(v) {
        if (v == null) return;
        v = String(v);
        if (!this.hasAuthor(v)) return;
        // this.#authors = this.#authors.filter(v2 => v2 != v);
        this.#authors.splice(this.#authors.indexOf(v), 1);
    }
    hasAuthor(v) {
        if (v == null) return false;
        v = String(v);
        return this.#authors.includes(v);
    }
    clearAuthors() {
        this.#authors = [];
    }
    get tags() { return [...this.#tags]; }
    set tags(v) { this.#tags = (Array.isArray(v) ? Array.from(v) : (typeof(v) == "string") ? [v] : []).filter(v => v != null).map(v => String(v).toUpperCase()); }
    addTag(v) {
        if (v == null) return;
        v = String(v).toUpperCase();
        if (this.hasTag(v)) return;
        this.#tags.push(v);
    }
    remTag(v) {
        if (v == null) return;
        v = String(v).toUpperCase();
        if (!this.hasTag(v)) return;
        // this.#tags = this.#tags.filter(v2 => v2 != v);
        this.#tags.splice(this.#tags.indexOf(v), 1);
    }
    hasTag(v) {
        if (v == null) return false;
        v = String(v).toUpperCase();
        return this.#tags.includes(v);
    }
    clearTags() {
        this.#tags = [];
    }


    static verifyId(v) { return String(v).split("").filter(c => BASE64.includes(c)).join(""); }
}
Song.CollectionView = class CollectionView extends View {
    #song;

    #outer;
    #elem;
    #eindex;
    #ename;
    #eauthors;
    #etags;
    #eurl;
    #elen;

    #playbutton;
    #namepopup;
    #authorspopup;
    #tagspopup;
    #urlpopup;

    #isselect;
    #isactive;
    #isdisable;

    constructor(song) {
        super();

        this.#song = null;

        this.#outer = document.createElement("div");
        this.outer.classList.add("outer");
        this.outer.addEventListener("mouseenter", e => this.outer.classList.contains("disabled")?null:this.eindex.classList.add("hidden"));
        this.outer.addEventListener("mouseleave", e => this.outer.classList.contains("disabled")?null:this.eindex.classList.remove("hidden"));

        this.#elem = document.createElement("button");
        this.outer.appendChild(this.elem);
        this.elem.classList.add("item");
        this.#eindex = document.createElement("div");
        this.elem.appendChild(this.eindex);
        this.eindex.classList.add("col");
        this.#ename = document.createElement("div");
        this.elem.appendChild(this.ename);
        this.ename.classList.add("col");
        this.#eauthors = document.createElement("div");
        this.elem.appendChild(this.eauthors);
        this.eauthors.classList.add("col");
        this.#etags = document.createElement("div");
        this.elem.appendChild(this.etags);
        this.etags.classList.add("col");
        this.#eurl = document.createElement("a");
        this.elem.appendChild(this.eurl);
        this.eurl.classList.add("col");
        this.#elen = document.createElement("div");
        this.elem.appendChild(this.elen);
        this.elen.classList.add("col");

        this.#playbutton = document.createElement("button");
        this.outer.appendChild(this.playbutton);
        this.playbutton.classList.add("playbutton");
        let icon = document.createElement("div");
        this.playbutton.appendChild(icon);
        icon.classList.add("icon");
        this.#namepopup = document.createElement("div");
        this.outer.appendChild(this.namepopup);
        this.namepopup.classList.add("popup");
        this.#authorspopup = document.createElement("div");
        this.outer.appendChild(this.authorspopup);
        this.authorspopup.classList.add("popup");
        this.#tagspopup = document.createElement("div");
        this.outer.appendChild(this.tagspopup);
        this.tagspopup.classList.add("popup");
        this.#urlpopup = document.createElement("div");
        this.outer.appendChild(this.urlpopup);
        this.urlpopup.classList.add("popup");

        const hookhoverlong = elem => {
            elem.hoverlong = false;
            let id;
            elem.addEventListener("mouseenter", e => {
                id = setTimeout(() => {
                    elem.hoverlong = true;
                    this.lazypush();
                }, 2000);
            });
            elem.addEventListener("mouseleave", e => {
                clearTimeout(id);
                elem.hoverlong = false;
                this.lazypush();
            });
        };
        hookhoverlong(this.ename);
        hookhoverlong(this.eauthors);
        hookhoverlong(this.etags);
        hookhoverlong(this.eurl);

        new ResizeObserver(() => this.lazypush()).observe(this.outer);

        this.index = "#";

        this.cache = {};

        this.elem.addEventListener("click", e => {
            if (!this.hasApp()) return;
            if (!this.hasSong()) return;
            this.app.songTriggerClick(this.song, e.shiftKey);
        });
        this.elem.addEventListener("dblclick", e => {
            if (!this.hasApp()) return;
            if (!this.hasSong()) return;
            this.app.songTriggerDoubleClick(this.song, e.shiftKey);
        });
        this.elem.addEventListener("contextmenu", e => {
            if (!this.hasApp()) return;
            if (!this.hasSong()) return;
            if (!this.app.isSongSelected(this.song)) {
                if (!e.shiftKey) this.app.clearSongsSelected();
                this.app.selectSong(this.song);
            }
            this.app.openSongsSelectedMenu();
            this.app.songsSelectedMenu.place(e.pageX, e.pageY);
        });
        
        this.addHandler("hook", () => {
            if (!this.hasApp()) return;
            if (!this.app.hasPageItem("collection")) return;
            let page = this.app.getPageItem("collection");
            if (!(page.content instanceof HTMLDivElement)) return;
            page.content.appendChild(this.outer);
        });
        this.addHandler("unhook", () => {
            this.outer.remove();
        });
        this.addHandler("push", () => {
            let name = this.hasSong() ? this.song.hasName() ? this.song.name : "Unnamed" : null;
            if (this.cache.name != name) {
                this.cache.name = name;
                this.ename.textContent = (name == null) ? "?" : name;
            }
            let authors = this.hasSong() ? this.song.authors.sort().join(" & ") : null;
            if (this.cache.authors != authors) {
                this.cache.authors = authors;
                this.eauthors.textContent = (authors == null) ? "?" : authors;
            }
            let tags = this.hasSong() ? this.song.tags.join(", ") : null;
            if (this.cache.tags != tags) {
                this.cache.tags = tags;
                this.etags.textContent = (tags == null) ? "" : tags;
            }
            let url = this.hasSong() ? this.song.id : null;
            if (this.cache.url != url) {
                this.cache.url = url;
                this.eurl.textContent = (url == null) ? "?" : url;
                this.eurl.href = (url == null) ? null : "https://www.youtube.com/watch?v="+url;
            }
            let id = this.hasSong() ? this.song.id : null;
            if (this.cache.id != id) {
                this.cache.id = id;
                this.elen.innerHTML = App.LOADING;
                if (this.hasSong())
                    loadAudioData("./assets/songs/"+this.song.id+".mp3")
                        .then(data => data.duration)
                        .then(duration => {
                            let splitduration = splitTime(duration);
                            let ms = splitduration.shift();
                            splitduration[0] += ms/1000;
                            splitduration = splitduration.map(v => Math.round(v));
                            while (splitduration.length > 2 && splitduration.at(-1) <= 0) splitduration.pop();
                            let len = [];
                            splitduration.forEach((v, i) => {
                                let vstr = String(v);
                                let vlen = String(Object.values(TIMEUNITS)[i+2]).length;
                                if (i+1 < splitduration.length) while (vstr.length < vlen) vstr = "0"+vstr;
                                len.unshift(vstr);
                            });
                            this.elen.textContent = len.join(":");
                        });
            }
            if (this.isactive) this.elem.classList.add("active");
            else this.elem.classList.remove("active");
            if (this.isselect) this.elem.classList.add("this");
            else this.elem.classList.remove("this");
            this.elem.disabled = this.isdisable;
            if (this.isactive) this.outer.classList.add("active");
            else this.outer.classList.remove("active");
            if (this.isselect) this.outer.classList.add("this");
            else this.outer.classList.remove("this");
            if (this.elem.disabled) this.outer.classList.add("disabled");
            else this.outer.classList.remove("disabled");
            // if (this.isactive) this.elem.scrollIntoView({ behavior: "smooth" });
            this.lazypush();
        });
        this.addHandler("lazypush", () => {
            if (this.ename.hoverlong) this.namepopup.classList.add("this");
            else this.namepopup.classList.remove("this");
            let name = this.hasSong() ? this.song.hasName() ? this.song.name : "Unnamed" : null;
            if (this.cache.pname != name) {
                this.cache.pname = name;
                this.namepopup.textContent = (name == null) ? "?" : name;
            }
            this.namepopup.style.left = (this.ename.offsetLeft+this.ename.offsetWidth/2)+"px";
            if (this.eauthors.hoverlong) this.authorspopup.classList.add("this");
            else this.authorspopup.classList.remove("this");
            let authors = this.hasSong() ? this.song.authors.sort().join(" & ") : null;
            if (this.cache.pauthors != authors) {
                this.cache.pauthors = authors;
                this.authorspopup.innerHTML = "";
                this.song.authors.sort().forEach((author, i) => {
                    if (i > 0) this.authorspopup.append(" & ");
                    let item = document.createElement("a");
                    this.authorspopup.appendChild(item);
                    item.textContent = author;
                    item.href = DUMMYURL;
                    item.addEventListener("click", e => {
                        e.preventDefault();
                        if (!this.hasApp()) return;
                        this.app.setPage("collection", { id: "*author:"+author.toUpperCase() });
                    });
                });
            }
            this.authorspopup.style.left = (this.eauthors.offsetLeft+this.eauthors.offsetWidth/2)+"px";
            if (this.etags.hoverlong) this.tagspopup.classList.add("this");
            else this.tagspopup.classList.remove("this");
            let tags = this.hasSong() ? this.song.tags.join(", ") : null;
            if (this.cache.ptags != tags) {
                this.cache.ptags = tags;
                this.tagspopup.innerHTML = "";
                this.song.tags.forEach((tag, i) => {
                    if (i > 0) this.tagspopup.append(", ");
                    let item = document.createElement("a");
                    this.tagspopup.appendChild(item);
                    item.textContent = tag;
                    item.href = DUMMYURL;
                    item.addEventListener("click", e => {
                        e.preventDefault();
                        if (!this.hasApp()) return;
                        this.app.setPage("collection", { id: "*tag:"+tag });
                    });
                });
            }
            this.tagspopup.style.left = (this.etags.offsetLeft+this.etags.offsetWidth/2)+"px";
            if (this.eurl.hoverlong) this.urlpopup.classList.add("this");
            else this.urlpopup.classList.remove("this");
            let url = this.hasSong() ? this.song.id : null;
            if (this.cache.purl != url) {
                this.cache.purl = url;
                this.urlpopup.innerHTML = "";
                let a = document.createElement("a");
                this.urlpopup.appendChild(a);
                a.textContent = "https://www.youtube.com/watch?v="+url;
                a.href = a.textContent;
            }
            this.urlpopup.style.left = (this.eurl.offsetLeft+this.eurl.offsetWidth/2)+"px";
        });

        this.song = song;
    }

    get outer() { return this.#outer; }
    get elem() { return this.#elem; }
    get eindex() { return this.#eindex; }
    get ename() { return this.#ename; }
    get eauthors() { return this.#eauthors; }
    get etags() { return this.#etags; }
    get eurl() { return this.#eurl; }
    get elen() { return this.#elen; }

    get playbutton() { return this.#playbutton; }
    get namepopup() { return this.#namepopup; }
    get authorspopup() { return this.#authorspopup; }
    get tagspopup() { return this.#tagspopup; }
    get urlpopup() { return this.#urlpopup; }

    get index() { return this.eindex.textContent; }
    set index(v) { this.eindex.textContent = v; }

    get isselect() { return this.#isselect; }
    set isselect(v) {
        this.#isselect = !!v;
        this.push();
    }
    get isactive() { return this.#isactive; }
    set isactive(v) {
        this.#isactive = !!v;
        this.push();
    }
    get isdisable() { return this.#isdisable; }
    set isdisable(v) {
        this.#isdisable = !!v;
        this.push();
    }

    get song() { return this.#song; }
    set song(v) {
        v = (v instanceof Song) ? v : null;
        if (this.song == v) return;
        this.#song = v;
        this.push();
    }
    hasSong() { return this.song instanceof Song; }
}

export class Collection {
    #id;

    #name;
    #desc;

    #songs;

    #created;

    #sortby;

    constructor(id, name, desc, songs, created=0, sortby=null) {
        this.id = id;

        this.name = name;
        this.desc = desc;

        this.songs = songs;

        this.created = created;

        this.sortby = sortby;
    }

    get id() { return this.#id; }
    set id(v) { this.#id = String(v); }

    get name() { return this.#name; }
    set name(v) { this.#name = (v == null) ? null : String(v).trim(); }
    hasName() { return typeof(this.name) == "string"; }
    get desc() { return this.#desc; }
    set desc(v) { this.#desc = (v == null) ? null : String(v).trim(); }
    hasDesc() { return typeof(this.desc) == "string"; }

    get songs() { return [...this.#songs]; }
    set songs(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        this.#songs = v.map(v => (v instanceof Song) ? v.id : String(v)).map(v => Song.verifyId(v));
    }
    addSong(v) {
        v = (v instanceof Song) ? v.id : String(v);
        v = Song.verifyId(v);
        if (this.hasSong(v)) return;
        this.#songs.push(v);
    }
    remSong(v) {
        v = (v instanceof Song) ? v.id : String(v);
        v = Song.verifyId(v);
        // this.#songs = this.#songs.filter(v2 => v2 != v);
        this.#songs.splice(this.#songs.indexOf(v), 1);
    }
    hasSong(v) {
        v = (v instanceof Song) ? v.id : String(v);
        v = Song.verifyId(v);
        return this.#songs.includes(v);
    }
    clearSongs() {
        this.#songs = [];
    }

    get created() { return this.#created; }
    set created(v) { this.#created = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? v : 0; }

    get sortby() { return this.#sortby; }
    set sortby(v) { this.#sortby = (v == null) ? v : String(v); }

    getNSongs() { return this.#songs.length; }
    async getDuration() {
        let chunks = [[]];
        this.#songs.forEach(id => {
            if (chunks.at(-1).length < 20) {
                chunks.at(-1).push(id);
                return;
            }
            chunks.push([id]);
        });
        let duration = 0;
        while (chunks.length > 0) {
            let chunk = chunks.shift();
            let datas = await Promise.all(chunk.map(id => loadAudioData("./assets/songs/"+id+".mp3")));
            datas.forEach(data => {
                duration += data.duration*1;
            });
        }
        return duration;
    }
}
Collection.SideView = class SideView extends View {
    #collection;

    #elem;

    #order;

    constructor(collection) {
        super();

        this.#collection = null;

        this.#elem = document.createElement("button");
        this.elem.classList.add("item");
        this.elem.addEventListener("click", e => {
            if (!this.hasApp()) return;
            if (!this.app.hasSideCollectionView(this)) return;
            if (!this.hasCollection()) return;
            this.app.setPage("collection", { id: this.collection.id });
        });
        this.elem.addEventListener("contextmenu", e => {
            if (!this.hasApp()) return;
            if (!this.hasCollection()) return;
            this.app.openCollectionMenu(this.collection);
            this.app.collectionMenu.place(e.pageX, e.pageY);
        });
        this.elem.addEventListener("dragstart", e => {
            if (!this.hasCollection()) return;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", this.collection.id);
            setTimeout(() => this.unhook(), 1);
        });
        this.elem.addEventListener("dragend", e => {
            setTimeout(() => this.hook(), 1);
        });
        this.elem.addEventListener("dragover", e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            this.elem.classList.remove("dragtop");
            this.elem.classList.remove("dragbottom");
            let h = this.elem.getBoundingClientRect().height;
            if (e.offsetY < h/2) this.elem.classList.add("dragtop");
            else this.elem.classList.add("dragbottom");
        });
        this.elem.addEventListener("dragleave", e => {
            this.elem.classList.remove("dragtop");
            this.elem.classList.remove("dragbottom");
        });
        this.elem.addEventListener("drop", e => {
            this.elem.classList.remove("dragtop");
            this.elem.classList.remove("dragbottom");
            let h = this.elem.getBoundingClientRect().height;
            if (!this.hasApp()) return;
            if (!this.hasCollection()) return;
            let moveid = e.dataTransfer.getData("text");
            let collections = this.app.collectionsOrder;
            // collections = collections.filter(id => id != moveid);
            collections.splice(collections.indexOf(moveid), 1);
            if (e.offsetY < h/2) collections.splice(collections.indexOf(this.collection.id), 0, moveid);
            else collections.splice(collections.indexOf(this.collection.id)+1, 0, moveid);
            this.app.collectionsOrder = collections;
        });

        this.addHandler("hook", () => {
            if (!this.hasApp()) return;
            if (!this.app.hasSideCollections()) return;
            this.app.sideCollections.appendChild(this.elem);
        });
        this.addHandler("unhook", () => {
            this.elem.remove();
        });
        this.addHandler("push", () => {
            this.elem.textContent = this.hasCollection() ? this.collection.name : "?";
            if (
                this.hasApp() &&
                this.app.hasSideCollectionView(this) &&
                this.hasCollection() &&
                this.app.isPopupClose() &&
                this.app.pageName == "collection" &&
                this.app.isCollectionActive(this.collection)
            ) this.elem.classList.add("this");
            else this.elem.classList.remove("this");
            this.elem.draggable = this.hasCollection();
        });

        this.collection = collection;
    }

    get elem() { return this.#elem; }

    get order() { return this.#order; }
    set order(v) {
        if (this.order == v) return;
        this.#order = v;
        this.elem.style.order = this.order;
    }

    get collection() { return this.#collection; }
    set collection(v) {
        v = (v instanceof Collection) ? v : null;
        if (this.collection == v) return;
        this.#collection = v;
        this.push();
    }
    hasCollection() { return this.collection instanceof Collection; }
}


export class Notification extends View {
    #timeoutId;

    #elem;
    #inner;
    #icon;
    #info;
    #closeButton;
    #options;

    #iconImg;
    #iconColor;

    constructor() {
        super();

        this.#elem = document.createElement("div");
        this.elem.classList.add("item");
        this.#inner = document.createElement("div");
        this.elem.appendChild(this.inner);
        this.inner.classList.add("inner");
        this.#icon = document.createElement("div");
        this.icon.classList.add("icon");
        this.#info = document.createElement("div");
        this.inner.appendChild(this.info);
        this.info.classList.add("info");
        this.#closeButton = document.createElement("button");
        this.elem.appendChild(this.closeButton);
        this.closeButton.classList.add("close");
        this.closeButton.innerHTML = "<div class='icon'></div>";
        this.closeButton.addEventListener("click", e => {
            if (!this.hasApp()) return;
            this.app.fadeNotification(this);
        });
        this.#options = document.createElement("div");
        this.elem.appendChild(this.options);
        this.options.classList.add("options");

        this.addHandler("hook", () => {
            if (!this.hasApp()) return;
            if (!this.app.hasNotifications()) return;
            this.app.notifications.appendChild(this.elem);
            this.elem.style.animation = "notifin 0.25s";
        });
        this.addHandler("unhook", () => {
            if (!this.hasApp()) return;
            if (!this.app.hasNotifications()) return;
            this.elem.remove();
        });
        this.addHandler("push", () => {
            if (this.hasIconImg()) {
                this.inner.insertBefore(this.icon, this.info);
                this.icon.style.setProperty("--fg", this.iconColor);
                this.icon.style.setProperty("--img", "url('./assets/imgs/"+this.iconImg+".svg')");
            } else this.icon.remove();
        });

        this.iconColor = "var(--vc)";
    }

    get elem() { return this.#elem; }
    get inner() { return this.#inner; }
    get icon() { return this.#icon; }
    get info() { return this.#info; }
    get closeButton() { return this.#closeButton; }
    get options() { return this.#options; }

    get iconImg() { return this.#iconImg; }
    set iconImg(v) {
        v = (v == null) ? null : String(v);
        if (this.iconImg == v) return;
        this.#iconImg = v;
        this.push();
    }
    hasIconImg() { return typeof(this.iconImg) == "string"; }
    get iconColor() { return this.#iconColor; }
    set iconColor(v) {
        v = String(v);
        if (this.iconColor == v) return;
        this.#iconColor = v;
        this.push();
    }

    startCountdown(t=null) {
        t = (typeof(t) == "number" && !Number.isNaN(t) && Number.isFinite(t)) ? Math.max(0, t) : 5000;
        clearTimeout(this.#timeoutId);
        this.#timeoutId = setTimeout(() => {
            if (!this.hasApp()) return;
            this.app.fadeNotification(this);
        }, t);
    }
    fade(callback=null) {
        setTimeout(() => {
            if (typeof(callback) == "function") callback();
        }, 0.25*1000);
        this.elem.style.animation = "notifout 0.25s forwards";
    }
}

export class SimpleNotification extends Notification {
    #title;
    #subtitle;

    constructor(titlevalue, subtitlevalue="") {
        super();

        this.elem.classList.add("simple");
        this.#title = document.createElement("div");
        this.info.appendChild(this.title);
        this.title.classList.add("title");
        this.#subtitle = document.createElement("div");
        this.info.appendChild(this.subtitle);
        this.subtitle.classList.add("subtitle");

        this.titleValue = titlevalue;
        this.subtitleValue = subtitlevalue;
    }

    get title() { return this.#title; }
    get subtitle() { return this.#subtitle; }

    get titleValue() { return this.title.textContent; }
    set titleValue(v) { this.title.textContent = v; }
    get subtitleValue() { return this.subtitle.textContent; }
    set subtitleValue(v) { this.subtitle.textContent = v; }
}

export class ProgressNotification extends SimpleNotification {
    #progress;
    #progressBar;
    #progressBarInner;
    #progressBarInfo;

    constructor(titlevalue, subtitlevalue="") {
        super(titlevalue, subtitlevalue);

        this.elem.classList.add("progress");
        this.#progressBar = document.createElement("div");
        this.info.appendChild(this.progressBar);
        this.progressBar.classList.add("progressbar");
        this.#progressBarInner = document.createElement("div");
        this.progressBar.appendChild(this.progressBarInner);
        this.progressBarInner.classList.add("progressbarinner");
        this.#progressBarInfo = document.createElement("div");
        this.progressBar.appendChild(this.progressBarInfo);
        this.progressBarInfo.classList.add("progressbarinfo");

        this.addHandler("push", () => {
            this.progressBar.style.height = (this.progressInfo.length > 0) ? "25px" : "5px";
            this.progressBarInner.style.width = (this.progress*100)+"%";
        });

        this.progress = 0;
    }

    get progressBar() { return this.#progressBar; }
    get progressBarInner() { return this.#progressBarInner; }
    get progressBarInfo() { return this.#progressBarInfo; }

    get progress() { return this.#progress; }
    set progress(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 0;
        if (this.progress == v) return;
        this.#progress = v;
        this.push();
    }

    get progressInfo() { return this.progressBarInfo.textContent; }
    set progressInfo(v) { this.progressBarInfo.textContent = v; this.push(); }
}


export default class App {
    #songs;
    #collections;
    #collectionsOrder;
    #songsSelected;
    #songActive;
    #songsSelectedMenu;
    #songsSelectedMenuToggleLike;
    #songsSelectedMenuQueue;
    #songsSelectedMenuRemove;
    #songsSelectedMenuAddTo;
    #collectionActive;
    #collectionMenu;
    #collectionMenuEdit;
    #collectionMenuDuplicate;
    #collectionMenuDelete;
    #songShuffleState;
    #songLoopState;

    #audioCollection;
    #audioCollectionNext;
    #audioCollectionPlayed;
    #audioSongQueue;
    #audio;
    #audioSong;
    #audioVolume; #audioMute;
    #audioPaused;

    #dynamicStyle;
    #defaultHue; #defaultTint; #defaultTheme;
    #hue; #tint; #theme; #subthemes;

    #searchBar;
    #searchButton;
    #searchClear;
    #searchResults;
    #wifiStatus;
    #hasWifi;

    #collapseToggle;

    #side;
    #sideButtons;
    #sideCollections;
    #sideCollectionViews;

    #pages;
    #pageItems;
    #pageName;
    #pageData;
    #collectionSongs;
    #collectionSongViews;
    #settingAppHue;
    #settingAppTint;
    #settingAppTheme;

    #bottom;

    #popup;
    #popupItems;
    #popupName;
    #popupData;

    #notifications;
    #notificationViews;

    #loading;

    static LOADING = "<span class='loading'><span style='--i:0;'>•</span> <span style='--i:1;'>•</span> <span style='--i:2;'>•</span></span>";

    constructor() {
        API.requestDownload("3F_QOHzYun0");

        let menu;

        this.#songs = {};
        this.#collections = {};
        this.#collectionsOrder = [];
        this.#songsSelected = [];
        this.#songActive = null;
        menu = this.#songsSelectedMenu = new ContextMenu();
        let togglelike = this.#songsSelectedMenuToggleLike = menu.addChild(new ContextMenu());
        togglelike.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (togglelike.disabled) return;
            this.songsSelectedActionToggleLike(!togglelike.allliked);
        });
        let queue = this.#songsSelectedMenuQueue = menu.addChild(new ContextMenu());
        queue.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (queue.disabled) return;
            this.songsSelectedActionQueue();
        });
        menu.addChild(new ContextMenu()).isDivider = true;
        let remove = this.#songsSelectedMenuRemove = menu.addChild(new ContextMenu());
        remove.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (remove.disabled) return;
            this.songsSelectedActionRemove();
        });
        let addto = this.#songsSelectedMenuAddTo = menu.addChild(new ContextMenu("Add to Collection"));
        this.#collectionActive = null;
        menu = this.#collectionMenu = new ContextMenu();
        let edit = this.#collectionMenuEdit = menu.addChild(new ContextMenu("Edit"));
        edit.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (edit.disabled) return;
            this.collectionActionEdit();
        });
        let duplicate = this.#collectionMenuDuplicate = menu.addChild(new ContextMenu("Duplicate"));
        duplicate.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (duplicate.disabled) return;
            this.collectionActionDuplicate();
        });
        let delet = this.#collectionMenuDelete = menu.addChild(new ContextMenu("Delete"));
        delet.elem.addEventListener("mousedown", e => {
            if (e.button != 0) return;
            if (delet.disabled) return;
            this.collectionActionDelete();
        });
        this.#songShuffleState = 0;
        this.#songLoopState = 0;

        this.#audioCollectionPlayed = [];
        this.#audioSongQueue = [];
        this.#audioVolume = 1;
        this.#audioMute = true;
        this.#audioPaused = false;

        this.#hue = 0;
        this.#tint = 0;
        this.#theme = [0, 0, 0];
        this.#subthemes = {};

        this.#sideButtons = {};
        this.#pageItems = {};
        this.#collectionSongViews = [];
        this.#popupItems = {};
        this.#sideCollectionViews = [];

        this.#notificationViews = [];

        document.body.onload = () => this.start1();
    }

    get songs() { return Object.keys(this.#songs); }
    addSong(song) {
        if (!(song instanceof Song)) return;
        if (this.hasSong(song)) return;
        this.#songs[song.id] = song;
        this.refreshSongs();
    }
    remSong(songorid) {
        if (typeof(songorid) == "string") {
            if (!this.hasSong(songorid)) return;
            delete this.#songs[songorid];
            this.refreshSongs();
            return;
        }
        if (songorid instanceof Song) return this.remSong(songorid.id);
    }
    hasSong(songorid) {
        if (typeof(songorid) == "string")
            return songorid in this.#songs;
        if (songorid instanceof Song) return this.hasSong(songorid.id);
        return false;
    }
    getSong(id) {
        id = String(id);
        if (!this.hasSong(id)) return null;
        return this.#songs[id];
    }
    clearSongs() {
        this.#songs = {};
        this.refreshSongs();
    }
    getSongsFromCollection(collectionorid) {
        if (typeof(collectionorid) == "string") {
            if (!this.hasCollection(collectionorid)) return [];
            let id = collectionorid;
            let collection = this.getCollection(id);
            let songs = collection.songs;
            if (collection.sortby != null) {
                let sortby = collection.sortby;
                let fs = {
                    ALPHABETICAL: (a, b) => {
                        let songa = this.getSong(a);
                        let songb = this.getSong(b);
                        if (!songa.hasName() && !songb.hasName()) return 0;
                        if (!songa.hasName()) return +1;
                        if (!songb.hasName()) return -1;
                        let namea = songa.name.toUpperCase();
                        let nameb = songb.name.toUpperCase();
                        if (namea > nameb) return +1;
                        if (namea < nameb) return -1;
                        return 0;
                    },
                    ALPHABETICALAUTHOR: (a, b) => {
                        let songa = this.getSong(a);
                        let songb = this.getSong(b);
                        let authorsa = songa.authors.map(v => v.toUpperCase()).sort();
                        let authorsb = songb.authors.map(v => v.toUpperCase()).sort();
                        while (authorsa.length > 0 && authorsb.length > 0) {
                            let authora = authorsa.shift();
                            let authorb = authorsb.shift();
                            if (authora > authorb) return +1;
                            if (authora < authorb) return -1;
                        }
                        if (authorsa.length > 0) return +1;
                        if (authorsb.length > 0) return -1;
                        return 0;
                    },
                };
                if (typeof(fs[sortby]) == "function") songs = songs.sort(fs[sortby]);
            }
            return songs;
        }
        if (collectionorid instanceof Collection) return this.getSongsFromCollection(collectionorid.id);
        return [];
    }
    get visibleSongs() {
        if (!this.hasActiveCollection()) return [];
        return this.getSongsFromCollection(this.collectionActive);
    }
    refreshSongs() {
        let any = false
        let songsSelected = this.songsSelected.filter(id => {
            let has = this.hasSong(id);
            if (!has) any = true;
            return has;
        });
        if (any) this.songsSelected = songsSelected;
        if (this.hasActiveSong() && !this.hasSong(this.songActive))
            this.songActive = null;
        let songs = this.visibleSongs;
        while (this.collectionSongViews.length < songs.length)
            this.addCollectionSongView(new Song.CollectionView(null));
        while (this.collectionSongViews.length > songs.length)
            this.remCollectionSongView(this.collectionSongViews.at(-1));
        for (let i = 0; i < songs.length; i++) {
            let view = this.getCollectionSongView(i);
            view.index = i+1;
            view.song = this.getSong(songs[i]);
            view.isselect = this.isSongSelected(songs[i]);
            view.isactive = this.isSongActive(songs[i]);
            view.push();
        }
    }
    get tags() {
        let tags = {};
        this.songs.forEach(id => {
            let song = this.getSong(id);
            song.tags.forEach(tag => {
                tags[tag] = [...((tag in tags) ? tags[tag] : []), id];
            });
        });
        return tags;
    }
    get authors() {
        let authors = {};
        this.songs.forEach(id => {
            let song = this.getSong(id);
            song.authors.forEach(author => {
                let authorcaps = author.toUpperCase();
                if (authorcaps in authors) {
                    authors[authorcaps].songs.push(id);
                } else {
                    authors[authorcaps] = {
                        name: author,
                        songs: [id],
                    };
                }
            });
        });
        let authors2 = {};
        for (let authorcaps in authors)
            authors2[authors[authorcaps].name] = authors[authorcaps].songs;
        return authors2;
    }
    songTriggerClick(songorid, shift=false) {
        if (typeof(songorid) == "string") {
            let id = String(songorid);
            let song = this.getSong(id);
            if (!(song instanceof Song)) return;
            if (shift) {
                if (this.isSongSelected(song)) this.unselectSong(song);
                else this.selectSong(song);
            } else {
                let select = !this.isSongSelected(song);
                this.clearSongsSelected();
                if (select) this.selectSong(song);
                else this.unselectSong(song);
            }
            return;
        }
        if (songorid instanceof Song) return this.songTriggerClick(songorid.id, shift);
    }
    songTriggerDoubleClick(songorid, shift=false) {
        if (typeof(songorid) == "string") {
            let id = String(songorid);
            let song = this.getSong(id);
            if (!(song instanceof Song)) return;
            if (this.audioSong == id) {
                this.audioSong = null;
                if (this.hasAudioCollection()) {
                    this.audioCollection = null;
                }
            } else {
                if (this.hasActiveCollection() && this.getCollection(this.collectionActive).hasSong(song)) {
                    this.clearAudioSongQueue();
                    this.audioSong = null;
                    this.audioCollection = this.collectionActive;
                    this.audioCollectionNext = song;
                } else {
                    this.addAudioSongToQueue(song);
                }
            }
            return;
        }
        if (songorid instanceof Song) return this.songTriggerDoubleClick(songorid.id);
    }
    get collections() { return Object.keys(this.#collections); }
    addCollection(collection) {
        if (!(collection instanceof Collection)) return;
        if (this.hasCollection(collection)) return;
        this.#collections[collection.id] = collection;
        this.collectionsOrder = this.collectionsOrder;
        this.refreshCollections();
    }
    remCollection(collectionorid) {
        if (typeof(collectionorid) == "string") {
            if (!this.hasCollection(collectionorid)) return;
            delete this.#collections[collectionorid];
            this.collectionsOrder = this.collectionsOrder;
            this.refreshCollections();
            return;
        }
        if (collectionorid instanceof Collection) return this.remCollection(collectionorid.id);
    }
    hasCollection(collectionorid) {
        if (typeof(collectionorid) == "string")
            return collectionorid in this.#collections;
        if (collectionorid instanceof Collection) return this.hasCollection(collectionorid.id);
        return false;
    }
    getCollection(id) {
        id = String(id);
        if (!this.hasCollection(id)) return null;
        return this.#collections[id];
    }
    clearCollections() {
        this.#collections = {};
        this.collectionsOrder = this.collectionsOrder;
        this.refreshCollections();
    }
    get visibleCollections() {
        let collections = this.collections.filter(id => !id.startsWith("*"));
        return collections;
    }
    get collectionsOrder() { return [...this.#collectionsOrder]; }
    set collectionsOrder(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => (typeof(v) == "string") ? String(v) : (v instanceof Song) ? v.id : null).filter(v => v != null);
        v = v.filter(v => !v.startsWith("*"));
        this.#collectionsOrder = v.filter(id => this.hasCollection(id));
        this.collections.forEach(id => {
            if (id.startsWith("*")) return;
            if (this.#collectionsOrder.includes(id)) return;
            this.#collectionsOrder.push(id);
        });
        this.#collectionsOrder = this.#collectionsOrder.filter(id => this.visibleCollections.includes(id));
        this.refreshCollections();
    }
    refreshCollections() {
        if (this.hasActiveCollection()) {
            if (!this.hasCollection(this.collectionActive)) {
                this.collectionActive = null;
                if (this.pageName == "collection") this.pageName = "home";
            }
        }
        let collections = this.collectionsOrder;
        while (this.sideCollectionViews.length < collections.length)
            this.addSideCollectionView(new Collection.SideView());
        while (this.sideCollectionViews.length > collections.length)
            this.remSideCollectionView(this.sideCollectionViews.at(-1));
        for (let i = 0; i < collections.length; i++) {
            this.getSideCollectionView(i).order = i;
            this.getSideCollectionView(i).collection = this.getCollection(collections[i]);
            this.getSideCollectionView(i).push();
        }
    }
    generateCoreCollections() {
        this.remCollection("*all");
        this.addCollection(new Collection("*all", "All Songs", "An auto-generated playlist of all your collected songs", this.songs));
        if (!this.hasCollection("*fav")) this.addCollection(new Collection("*fav", null, null, []));
        let fav = this.getCollection("*fav");
        fav.name = "Favorites";
        fav.desc = "Your collection of favorite songs";
        let tags = this.tags;
        let authors = this.authors;
        this.collections.forEach(id => {
            if (!id.startsWith("*tag:")) return;
            let tag = id.slice(5);
            if (tag in tags) return;
            this.remCollection(id);
        });
        for (let tag in tags) {
            if (this.hasCollection("*tag:"+tag)) continue;
            this.addCollection(new Collection("*tag:"+tag, null, null, []));
        }
        for (let tag in tags) {
            let collection = this.getCollection("*tag:"+tag);
            collection.name = tag;
            collection.desc = "A collection of all your songs with tag '"+tag+"'";
            collection.songs = tags[tag];
        }
        this.collections.forEach(id => {
            if (!id.startsWith("*author:")) return;
            let author = id.slice(8);
            if (author in authors) return;
            this.remCollection(id);
        });
        for (let author in authors) {
            author = author.toUpperCase();
            if (this.hasCollection("*author:"+author)) continue;
            this.addCollection(new Collection("*author:"+author, null, null, []));
        }
        for (let author in authors) {
            let collection = this.getCollection("*author:"+author.toUpperCase());
            collection.name = author;
            collection.desc = "A collection of all your songs by "+author;
            collection.songs = authors[author];
        }
    }
    get songsSelected() { return [...this.#songsSelected]; }
    set songsSelected(v) {
        this.clearSongsSelected();
        if (Array.isArray(v)) Array.from(v).forEach(v => this.selectSong(v));
        else this.selectSong(v);
    }
    isSongSelected(songorid) {
        if (typeof(songorid) == "string")
            return this.#songsSelected.includes(songorid);
        if (songorid instanceof Song) return this.isSongSelected(songorid.id);
        return false;
    }
    selectSong(songorid) {
        if (typeof(songorid) == "string") {
            if (this.isSongSelected(songorid)) return;
            this.#songsSelected.push(songorid);
            this.refreshSongs();
            return;
        }
        if (songorid instanceof Song) return this.selectSong(songorid.id);
    }
    unselectSong(songorid) {
        if (typeof(songorid) == "string") {
            if (!this.isSongSelected(songorid)) return;
            // this.#songsSelected = this.#songsSelected.filter(v => v != songorid);
            this.#songsSelected.splice(this.#songsSelected.indexOf(songorid), 1);
            this.refreshSongs();
            return;
        }
        if (songorid instanceof Song) return this.unselectSong(songorid.id);
    }
    clearSongsSelected() {
        this.#songsSelected = [];
        this.refreshSongs();
    }
    get songActive() { return this.#songActive; }
    set songActive(v) {
        if (typeof(v) == "string") {
            this.#songActive = v;
            this.unselectSong(this.songActive);
            this.refreshPages();
            return;
        }
        if (v instanceof Song) return this.songActive = v.id;
        this.#songActive = null;
        this.refreshPages();
    }
    hasActiveSong() { return typeof(this.songActive) == "string"; }
    isSongActive(songorid) {
        if (typeof(songorid) == "string")
            return this.songActive == songorid;
        if (songorid instanceof Song) return this.isSongActive(songorid.id);
        return false;
    }
    get songsSelectedMenu() { return this.#songsSelectedMenu; }
    get songsSelectedMenuToggleLike() { return this.#songsSelectedMenuToggleLike; }
    get songsSelectedMenuQueue() { return this.#songsSelectedMenuQueue; }
    get songsSelectedMenuRemove() { return this.#songsSelectedMenuRemove; }
    get songsSelectedMenuAddTo() { return this.#songsSelectedMenuAddTo; }
    openSongsSelectedMenu() {
        this.songsSelectedMenu.parent = this;
        let close = e => {
            document.body.removeEventListener("mousedown", close);
            this.closeSongsSelectedMenu();
            e.stopPropagation();
            delete togglelike.allliked;
        };
        document.body.addEventListener("mousedown", close);
        let togglelike = this.songsSelectedMenuToggleLike;
        togglelike.enabled = this.songsSelected.length > 0;
        let allliked = true;
        this.songsSelected.forEach(id => {
            if (this.getCollection("*fav").hasSong(id)) return;
            allliked = false;
        });
        togglelike.allliked = allliked;
        togglelike.textValue = (allliked?"Unlike":"Like")+" Song"+((this.songsSelected.length==1)?"":"s");
        let queue = this.songsSelectedMenuQueue;
        queue.enabled = this.songsSelected.length > 0;
        queue.textValue = "Queue Song"+((this.songsSelected.length==1)?"":"s");
        let remove = this.songsSelectedMenuRemove;
        remove.textValue = "Remove Song"+((this.songsSelected.length==1)?"":"s");
        remove.enabled = this.songsSelected.length > 0;
        let collection = this.getCollection(this.collectionActive);
        remove.enabled &&= (collection instanceof Collection) && (collection.id != "*all");
        let addto = this.songsSelectedMenuAddTo;
        addto.enabled = this.songsSelected.length > 0;
        addto.clearChildren();
        this.collectionsOrder.forEach(id => {
            let collection = this.getCollection(id);
            addto.addChild(new ContextMenu(collection.hasName()?collection.name:"Unnamed"));
        });
    }
    closeSongsSelectedMenu() {
        this.songsSelectedMenu.parent = null;
    }
    songsSelectedActionToggleLike(v) {
        this.songsSelected.forEach(id => !!v?this.getCollection("*fav").addSong(id):this.getCollection("*fav").remSong(id));
        this.refreshSongs();
    }
    songsSelectedActionQueue() {
        this.songsSelected.forEach(id => this.addAudioSongToQueue(id));
    }
    songsSelectedActionRemove() {
        let collection = this.getCollection(this.collectionActive);
        if (!(collection instanceof Collection)) return;
        if (collection.id == "*all") return;
        this.songsSelected.forEach(id => collection.remSong(id));
        this.refreshSongs();
    }
    get collectionActive() { return this.#collectionActive; }
    set collectionActive(v) {
        if (typeof(v) == "string") {
            this.#collectionActive = v;
            this.refreshPages();
            return;
        }
        if (v instanceof Collection) return this.collectionActive = v.id;
        this.#collectionActive = null;
        this.refreshPages();
    }
    hasActiveCollection() { return typeof(this.collectionActive) == "string"; }
    isCollectionActive(collectionorid) {
        if (typeof(collectionorid) == "string")
            return this.collectionActive == collectionorid;
        if (collectionorid instanceof Collection) return this.isCollectionActive(collectionorid.id);
        return false;
    }
    get collectionMenu() { return this.#collectionMenu; }
    get collectionMenuEdit() { return this.#collectionMenuEdit; }
    get collectionMenuDuplicate() { return this.#collectionMenuDuplicate; }
    get collectionMenuDelete() { return this.#collectionMenuDelete; }
    openCollectionMenu(collection) {
        if (typeof(collection) == "string") collection = this.getCollection(collection);
        if (!(collection instanceof Collection)) return;
        this.collectionMenu.parent = this;
        this.collectionMenu._collection = collection;
        let close = e => {
            document.body.removeEventListener("mousedown", close);
            this.closeCollectionMenu();
            e.stopPropagation();
        };
        document.body.addEventListener("mousedown", close);
        this.collectionMenuEdit.disabled = collection.id.startsWith("*");
        this.collectionMenuDelete.disabled = collection.id.startsWith("*");
    }
    closeCollectionMenu() {
        this.collectionMenu.parent = null;
        delete this.collectionMenu._collection;
    }
    collectionActionEdit() {
        if (!(this.collectionMenu._collection instanceof Collection)) return;
        let collection = this.collectionMenu._collection;
        this.openPopup("editcollection", { id: collection.id });
    }
    collectionActionDuplicate() {
        if (!(this.collectionMenu._collection instanceof Collection)) return;
        let collection = this.collectionMenu._collection;
        let newid;
        do {
            newid = new Array(4).fill(null).map(_ => BASE64[Math.floor(BASE64.length*Math.random())]);
        } while (this.hasCollection(newid));
        let newcollection = new Collection(newid, collection.name+" copy", collection.desc, collection.songs, getTime());
        let order = this.collectionsOrder;
        order.splice(order.indexOf(collection.id)+1, 0, newcollection.id);
        this.addCollection(newcollection);
        this.collectionsOrder = order;
        this.refreshPages();
    }
    collectionActionDelete() {
        if (!(this.collectionMenu._collection instanceof Collection)) return;
        let collection = this.collectionMenu._collection;
        this.remCollection(collection);
        this.refreshPages();
    }
    get songShuffleState() { return this.#songShuffleState; }
    set songShuffleState(v) {
        v = !!v;
        if (this.songShuffleState == v) return;
        this.#songShuffleState = v;
    }
    get songLoopState() { return this.#songLoopState; }
    set songLoopState(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(2, Math.max(0, Math.round(v))) : 0;
        if (this.songLoopState == v) return;
        this.#songLoopState = v;
    }

    get audioCollection() { return this.#audioCollection; }
    set audioCollection(v) {
        v = (typeof(v) == "string") ? String(v) : (v instanceof Collection) ? v.id : null;
        if (this.audioCollection == v) return;
        this.#audioCollection = v;
        this.clearAudioCollectionPlayed();
    }
    hasAudioCollection() { return typeof(this.audioCollection) == "string"; }
    get audioCollectionNext() { return this.#audioCollectionNext; }
    set audioCollectionNext(v) {
        v = (typeof(v) == "string") ? String(v) : (v instanceof Song) ? v.id : null;
        v = (this.hasAudioCollection() && this.getCollection(this.audioCollection).hasSong(v)) ? v : null;
        if (this.audioCollectionNext == v) return;
        this.#audioCollectionNext = v;
    }
    hasAudioCollectionNext() { return typeof(this.audioCollectionNext) == "string"; }
    get audioCollectionPlayed() { return [...this.#audioCollectionPlayed]; }
    set audioCollectionPlayed(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => (typeof(v) == "string") ? String(v) : (v instanceof Song) ? v.id : null).filter(v => v != null);
        v = v.filter(v => this.hasAudioCollection() && this.getCollection(this.audioCollection).hasSong(v));
        this.#audioCollectionPlayed = v;
    }
    addSongToAudioCollectionPlayed(songorid) {
        if (!this.hasAudioCollection()) return;
        if (typeof(songorid) == "string") {
            if (!this.getCollection(this.audioCollection).hasSong(songorid)) return;
            if (this.hasSongInAudioCollectionPlayed(songorid)) return;
            this.#audioCollectionPlayed.push(songorid);
            return;
        }
        if (songorid instanceof Song) this.addSongToAudioCollectionPlayed(songorid.id);
    }
    remSongFromAudioCollectionPlayed(songorid) {
        if (!this.hasAudioCollection()) return;
        if (typeof(songorid) == "string") {
            if (!this.getCollection(this.audioCollection).hasSong(songorid)) return;
            if (!this.hasSongInAudioCollectionPlayed(songorid)) return;
            // this.#audioCollectionPlayed = this.#audioCollectionPlayed.filter(v => v != songorid);
            this.#audioCollectionPlayed.splice(this.#audioCollectionPlayed.indexOf(songorid), 1);
            return;
        }
        if (songorid instanceof Song) this.remSongFromAudioCollectionPlayed(songorid.id);
    }
    hasSongInAudioCollectionPlayed(songorid) {
        if (!this.hasAudioCollection()) return false;
        if (typeof(songorid) == "string") {
            if (!this.getCollection(this.audioCollection).hasSong(songorid)) return false;
            return this.#audioCollectionPlayed.includes(songorid);
        }
        if (songorid instanceof Song) return this.hasSongInAudioCollectionPlayed(songorid.id);
        return false;
    }
    clearAudioCollectionPlayed() { this.audioCollectionPlayed = []; }
    get audioSongQueue() { return [...this.#audioSongQueue]; }
    set audioSongQueue(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => (typeof(v) == "string") ? String(v) : (v instanceof Song) ? v.id : null).filter(v => v != null);
        this.#audioSongQueue = v;
    }
    addAudioSongToQueue(songorid) {
        if (typeof(songorid) == "string") {
            if (this.hasAudioSongInQueue(songorid)) return;
            this.#audioSongQueue.push(songorid);
            return;
        }
        if (songorid instanceof Song) this.addAudioSongToQueue(songorid.id);
    }
    remAudioSongFromQueue(songorid) {
        if (typeof(songorid) == "string") {
            // this.#audioSongQueue = this.#audioSongQueue.filter(v => v != songorid);
            this.#audioSongQueue.splice(this.#audioSongQueue.indexOf(songorid), 1);
            return;
        }
        if (songorid instanceof Song) this.remAudioSongFromQueue(songorid.id);
    }
    hasAudioSongInQueue(songorid) {
        if (typeof(songorid) == "string")
            return this.#audioSongQueue.includes(songorid);
        if (songorid instanceof Song) return this.hasAudioSongInQueue(songorid.id);
        return false;
    }
    popAudioSongFromQueue() {
        if (this.#audioSongQueue.length > 0) return this.#audioSongQueue.shift();
        return null;
    }
    clearAudioSongQueue() { this.audioSongQueue = []; }
    get audio() { return this.#audio; }
    set audio(v) {
        v = (v instanceof Audio) ? v : null;
        if (this.audio == v) return;
        this.unhookAudio();
        this.#audio = v;
        this.hookAudio();
    }
    hasAudio() { return this.audio instanceof Audio; }
    hookAudio() {
        if (!this.hasAudio()) return;
        let audio = this.audio;
        this.audio.addEventListener("canplaythrough", e => {
            if (this.audio != audio) return;
            this.refreshAudio();
        });
        this.audio.addEventListener("error", e => {
            if (this.audio != audio) return;
            this.audio = null;
        });
        this.audio.addEventListener("ended", e => {
            if (this.audio != audio) return;
            this.audio = null;
        });
        /*
        setTimeout(() => {
            if (this.audio != audio) return;
            this.audio = null;
        }, 1000);
        */
    }
    unhookAudio() {
        if (!this.hasAudio()) return;
        this.audio.pause();
        this.audio.src = "";
        this.audio.remove();
    }
    refreshAudio() {
        if (!this.hasAudio()) return;
        this.audio.volume = this.audioMute ? 0 : this.audioVolume;
        if (this.audio.paused != this.audioPaused) {
            if (this.audioPaused) this.audio.pause();
            else this.audio.play();
        }
    }
    get audioSong() { return this.#audioSong; }
    set audioSong(v) {
        v = (typeof(v) == "string") ? String(v) : (v instanceof Song) ? v.id : null;
        if (this.audioSong == v) return;
        this.audio = null;
        this.#audioSong = v;
        if (this.hasAudioSong()) this.audio = new Audio("./assets/songs/"+this.audioSong+".mp3");
        else this.audio = null;
        this.songActive = this.audioSong;
    }
    hasAudioSong() { return typeof(this.audioSong) == "string"; }
    get audioVolume() { return this.#audioVolume; }
    set audioVolume(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 1;
        if (this.audioVolume == v) return;
        this.#audioVolume = v;
        this.refreshAudio();
        this.refreshBottom();
    }
    get audioMute() { return this.#audioMute; }
    set audioMute(v) {
        v = !!v;
        if (this.audioMute == v) return;
        this.#audioMute = v;
        this.refreshAudio();
        this.refreshBottom();
    }
    get audioPaused() { return this.#audioPaused; }
    set audioPaused(v) {
        v = !!v;
        if (this.audioPaused == v) return;
        this.#audioPaused = v;
        this.refreshAudio();
        this.refreshBottom();
    }
    get audioNow() { return this.hasAudio() ? this.audio.currentTime*1000 : 0; }
    set audioNow(v) {
        if (!this.hasAudio()) return;
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(Math.max(0, this.audioTotal-100), Math.max(0, v)) : 0;
        if (this.audioNow == v) return;
        this.audio.currentTime = v/1000;
    }
    get audioTotal() { return this.hasAudio() ? (typeof(this.audio.duration) == "number" && !Number.isNaN(this.audio.duration) && Number.isFinite(this.audio.duration)) ? this.audio.duration*1000 : 0 : 0; }
    get audioProgress() { return this.hasAudio() ? this.audioNow/this.audioTotal : 0; }
    set audioProgress(v) {
        if (!this.hasAudio()) return;
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(1, Math.max(0, v)) : 1;
        if (this.audioProgress == v) return;
        this.audioNow = this.audioTotal*v;
    }
    hasAudioProgress() { return this.hasAudio(); }

    get dynamicStyle() { return this.#dynamicStyle; }
    set dynamicStyle(v) {
        v = (v instanceof HTMLStyleElement) ? v : null;
        if (this.dynamicStyle == v) return;
        this.unhookDynamicStyle();
        this.#dynamicStyle = v;
        this.hookDynamicStyle();
    }
    hasDynamicStyle() { return this.dynamicStyle instanceof HTMLStyleElement; }
    hookDynamicStyle() {
        if (!this.hasDynamicStyle()) return;
        this.refreshDynamicStyle();
    }
    unhookDynamicStyle() {
        if (!this.hasDynamicStyle()) return;
        this.dynamicStyle.innerHTML = "";
    }
    get defaultHue() { return this.#defaultHue; }
    set defaultHue(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? v : 0;
        v = ((v%360)+360)%360;
        if (this.defaultHue == v) return;
        this.#defaultHue = v;
    }
    get defaultTint() { return this.#defaultTint; }
    set defaultTint(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? v : 0;
        v = ((v%360)+360)%360;
        if (this.defaultTint == v) return;
        this.#defaultTint = v;
    }
    get defaultTheme() { return [...this.#defaultTheme]; }
    set defaultTheme(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(255, Math.max(0, v)) : 0);
        while (v.length < 3) v.push(255);
        while (v.length > 3) v.pop();
        this.#defaultTheme = v;
    }
    get hue() { return this.#hue; }
    set hue(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? v : 0;
        v = ((v%360)+360)%360;
        if (this.hue == v) return;
        this.#hue = v;
        this.refreshDynamicStyle();
        if (this.hasSettingAppHue())
            if (this.settingAppHue.range instanceof HTMLInputElement)
                if (this.settingAppHue.range.value != this.hue)
                    this.settingAppHue.range.value = this.hue;
    }
    get tint() { return this.#tint; }
    set tint(v) {
        v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? v : 0;
        v = Math.min(1, Math.max(0, v));
        if (this.tint == v) return;
        this.#tint = v;
        this.refreshDynamicStyle();
        if (this.hasSettingAppTint())
            if (this.settingAppTint.range instanceof HTMLInputElement)
                if (this.settingAppTint.range.value != this.tint)
                    this.settingAppTint.range.value = this.tint;
    }
    get theme() { return [...this.#theme]; }
    set theme(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.map(v => (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(255, Math.max(0, v)) : 0);
        while (v.length < 3) v.push(255);
        while (v.length > 3) v.pop();
        this.#theme = v;
        this.refreshDynamicStyle();
    }
    get subthemes() { return Object.keys(this.#subthemes); }
    set subthemes(v) {
        this.clearSubThemes();
        v = (typeof(v) == "object" && v != null) ? v : {};
        for (let k in v) this.addSubTheme(k, v[k]);
    }
    addSubTheme(k, v) {
        k = String(k);
        v = Array.isArray(v) ? Array.from(v) : [];
        while (v.length < 3) v.push(255);
        while (v.length > 3) v.pop();
        this.#subthemes[k] = v;
        this.refreshDynamicStyle();
    }
    remSubTheme(k) {
        k = String(k);
        if (!this.hasSubTheme(k)) return;
        delete this.#subthemes[k];
        this.refreshDynamicStyle();
    }
    hasSubTheme(k) {
        k = String(k);
        return k in this.#subthemes;
    }
    getSubTheme(k) {
        k = String(k);
        if (!this.hasSubTheme(k)) return null;
        return [...this.#subthemes[k]];
    }
    refreshDynamicStyle() {
        // let themecolor = [245, 65, 100];
        // let themecolor = [0, 128, 255];
        // let themecolor = [255, 0, 60];
        // let themecolor = [128, 0, 255];
        // let themecolor = [30, 185, 85];
        let themecolor = this.theme;
        // roygcbpm
        let subthemecolors = this.subthemes;
        // let hue = [0, 270, 210][2];
        // let tint = [0.2, 1][0];
        let hue = this.hue;
        let tint = this.tint;
        let style = {};
        for (let i = 0; i < 16; i++) {
            let alpha1 = "0123456789abcdef"[i];
            for (let j = 0; j <= 16; j++) {
                if (j < 16) {
                    let alpha2 = "0123456789abcdef"[j];
                    let rgb = hsvToRgb(hue, tint, 0.5);
                    let q = (i < 7.5) ? 0 : 255, qv = Math.abs(i-7.5)/7.5;
                    // q = 255 - q;
                    rgb = rgb.map(v => v+qv*(q-v));
                    style["v"+alpha1+alpha2] = "rgba("+[...rgb, j/15].join(",")+")";
                    style["cd"+alpha1+alpha2] = "rgba("+[...themecolor.map(v => v+(0-v)*(i/15)), j/15].join(",")+")";
                    style["cl"+alpha1+alpha2] = "rgba("+[...themecolor.map(v => v+(255-v)*(i/15)), j/15].join(",")+")";
                    subthemecolors.forEach(k => {
                        style["s"+k+"d"+alpha1+alpha2] = "rgba("+[...this.getSubTheme(k).map(v => v+(0-v)*(i/15)), j/15].join(",")+")";
                        style["s"+k+"l"+alpha1+alpha2] = "rgba("+[...this.getSubTheme(k).map(v => v+(255-v)*(i/15)), j/15].join(",")+")";
                    });
                    continue;
                }
                style["v"+alpha1] = style["v"+alpha1+"f"];
                style["cd"+alpha1] = style["cd"+alpha1+"f"];
                style["cl"+alpha1] = style["cl"+alpha1+"f"];
                subthemecolors.forEach(k => {
                    style["s"+k+"d"+alpha1] = style["s"+k+"d"+alpha1+"f"];
                    style["s"+k+"l"+alpha1] = style["s"+k+"l"+alpha1+"f"];
                });
            }
            style["c"+alpha1] = "rgba("+[...themecolor, i/15].join(",")+")";
            subthemecolors.forEach(k => {
                style["s"+k+alpha1] = "rgba("+[...this.getSubTheme(k), i/15].join(",")+")";
            });
        }
        style["c"] = style["cf"];
        subthemecolors.forEach(k => {
            style["s"+k] = style["s"+k+"f"];
        });
        let styleStr = "";
        for (let k in style) styleStr += "--"+k+":"+style[k]+";";
        this.dynamicStyle.innerHTML = ":root{"+styleStr+"}";
    }

    get searchBar() { return this.#searchBar; }
    set searchBar(v) {
        v = (v instanceof HTMLInputElement) ? v : null;
        if (this.searchBar == v) return;
        this.unhookSearchBar();
        this.#searchBar = v;
        this.hookSearchBar();
    }
    hasSearchBar() { return this.searchBar instanceof HTMLInputElement; }
    hookSearchBar() {
        if (!this.hasSearchBar()) return;
        this.searchBar.dorefresh = () => {
            this.refreshSearchResults();
        };
        this.searchBar.selectall = () => {
            this.searchBar.setSelectionRange(0, this.searchBar.value.length);
        };
        this.searchBar.selectandrefresh = () => {
            this.searchBar.selectall();
            this.searchBar.dorefresh();
        };
        this.searchBar.addEventListener("input", this.searchBar.dorefresh);
        this.searchBar.addEventListener("focus", this.searchBar.selectandrefresh);
    }
    unhookSearchBar() {
        if (!this.hasSearchBar()) return;
        this.searchBar.removeEventListener("input", this.searchBar.dorefresh);
        this.searchBar.removeEventListener("focus", this.searchBar.selectandrefresh);
        delete this.searchBar.dorefresh;
        delete this.searchBar.selectall;
        delete this.searchBar.selectandrefresh;
    }
    get searchButton() { return this.#searchButton; }
    set searchButton(v) {
        v = (v instanceof HTMLButtonElement) ? v : null;
        if (this.searchButton == v) return;
        this.unhookSearchButton();
        this.#searchButton = v;
        this.hookSearchButton();
    }
    hasSearchButton() { return this.searchButton instanceof HTMLButtonElement; }
    hookSearchButton() {
        if (!this.hasSearchButton()) return;
        this.searchButton.doclick = () => {
            if (!this.hasSearchBar()) return;
            this.searchBar.focus();
        };
        this.searchButton.addEventListener("click", this.searchButton.doclick);
    }
    unhookSearchButton() {
        if (!this.hasSearchButton()) return;
        this.searchButton.removeEventListener("click", this.searchButton.doclick);
        delete this.searchButton.doclick;
    }
    get searchClear() { return this.#searchClear; }
    set searchClear(v) {
        v = (v instanceof HTMLButtonElement) ? v : null;
        if (this.searchClear == v) return;
        this.unhookSearchClear();
        this.#searchClear = v;
        this.hookSearchClear();
    }
    hasSearchClear() { return this.searchClear instanceof HTMLButtonElement; }
    hookSearchClear() {
        if (!this.hasSearchClear()) return;
        this.searchClear.doclick = () => {
            if (!this.hasSearchBar()) return;
            this.searchBar.value = "";
            this.searchBar.focus();
        };
        this.searchClear.addEventListener("click", this.searchClear.doclick);
    }
    unhookSearchClear() {
        if (!this.hasSearchClear()) return;
        this.searchClear.removeEventListener("click", this.searchClear.doclick);
        delete this.searchClear.doclick;
    }
    get searchResults() { return this.#searchResults; }
    set searchResults(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.searchResults == v) return;
        this.#searchResults = v;
        this.refreshSearchResults();
    }
    hasSearchResults() { return this.searchResults instanceof HTMLDivElement; }
    refreshSearchResults() {
        if (!this.hasSearchBar()) return;
        let q = this.searchBar.value;
        if (q.length == 0) {
            this.searchResults.innerHTML = "<div class='placeholder'>No results yet...</div>";
            return;
        }
        this.searchResults.innerHTML = "";
        let header, item, placeholder;
        let collections = this.collections
            .filter(id => !id.startsWith("*"))
            .map(id => {
                let collection = this.getCollection(id);
                let compares = [{ k: "id", q: id }];
                if (collection.hasName()) compares.push({ k: "name", q: collection.name });
                let k = null, match = null, score = -1;
                compares.forEach(o => {
                    let m, s;
                    [m, s] = similarity(q, o.q);
                    if (s > score) [k, match, score] = [o.k, m, s];
                });
                return { id: id, k: k, match: match, score: score/match.length };
            })
            .filter(o => o.score > 0.25)
            .sort((a, b) => b.score-a.score)
            .slice(0, 10);
        header = document.createElement("div");
        this.searchResults.appendChild(header);
        header.classList.add("header");
        header.textContent = "Collections";
        collections.forEach(o => {
            let collection = this.getCollection(o.id);
            item = document.createElement("button");
            this.searchResults.appendChild(item);
            item.classList.add("item");
            item.addEventListener("mousedown", e => {
                if (e.button != 0) return;
                if (item.disabled) return;
                this.setPage("collection", { id: collection.id });
            });
            let name = document.createElement("span");
            item.appendChild(name);
            const splitmatch = (elem, value) => {
                let match = false;
                let span = document.createElement("span");
                for (let i = 0; i < o.match.length; i++) {
                    let m = o.match[i];
                    if (match != m) {
                        match = m;
                        elem.appendChild(span);
                        span = document.createElement("span");
                        if (m) span.style.backgroundColor = "var(--c8)";
                    }
                    span.append(value[i]);
                }
                elem.appendChild(span);
            };
            if (collection.hasName() && o.k == "name") {
                name.innerHTML = "";
                splitmatch(name, collection.name);
            } else name.textContent = collection.hasName() ? collection.name : "Unnamed";
            let id = document.createElement("span");
            item.appendChild(id);
            if (o.k == "id") {
                id.innerHTML = "";
                splitmatch(id, collection.id);
            } else id.append(collection.id);
            id.style.opacity = "50%";
            id.style.float = "right";
        });
        if (collections.length <= 0) {
            placeholder = document.createElement("div");
            this.searchResults.appendChild(placeholder);
            placeholder.classList.add("placeholder");
            placeholder.textContent = "No collections found yet...";
        }
        let songs = this.songs
            .map(id => {
                let song = this.getSong(id);
                let compares = [{ k: "id", q: id }];
                if (song.hasName()) compares.push({ k: "name", q: song.name });
                if (song.authors.length > 0) compares.push({ k: "authors", q: song.authors.sort().join(" & ") });
                let k = null, match = null, score = -1;
                compares.forEach(o => {
                    let m, s;
                    [m, s] = similarity(q, o.q);
                    if (s > score) [k, match, score] = [o.k, m, s];
                });
                return { id: id, k: k, match: match, score: score/match.length };
            })
            .filter(o => o.score > 0.25)
            .sort((a, b) => b.score-a.score)
            .slice(0, 20);
        header = document.createElement("div");
        this.searchResults.appendChild(header);
        header.classList.add("header");
        header.textContent = "Songs";
        songs.forEach(o => {
            let song = this.getSong(o.id);
            item = document.createElement("button");
            this.searchResults.appendChild(item);
            item.classList.add("item");
            item.addEventListener("mousedown", e => {
                if (e.button != 0) return;
                if (item.disabled) return;
                this.addAudioSongToQueue(song);
            });
            let name = document.createElement("span");
            item.appendChild(name);
            const splitmatch = (elem, value) => {
                let match = false;
                let span = document.createElement("span");
                for (let i = 0; i < o.match.length; i++) {
                    let m = o.match[i];
                    if (match != m) {
                        match = m;
                        elem.appendChild(span);
                        span = document.createElement("span");
                        if (m) span.style.backgroundColor = "var(--c8)";
                    }
                    span.append(value[i]);
                }
                elem.appendChild(span);
            };
            if (song.hasName() && o.k == "name") {
                name.innerHTML = "";
                splitmatch(name, song.name);
            } else name.textContent = song.hasName() ? song.name : "Unnamed";
            let info = document.createElement("span");
            item.appendChild(info);
            info.innerHTML = "";
            if (o.k == "authors") splitmatch(info, song.authors.sort().join(" & "));
            else info.append(song.authors.sort().join(" & "));
            info.append(" - ");
            if (o.k == "id") splitmatch(info, song.id);
            else info.append(song.id);
            info.style.opacity = "50%";
            info.style.float = "right";
        });
        if (songs.length <= 0) {
            placeholder = document.createElement("div");
            this.searchResults.appendChild(placeholder);
            placeholder.classList.add("placeholder");
            placeholder.textContent = "No songs found yet...";
        }
    }
    get wifiStatus() { return this.#wifiStatus; }
    set wifiStatus(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.wifiStatus == v) return;
        this.#wifiStatus = v;
        this.refreshWifiStatus();
    }
    hasWifiStatus() { return this.wifiStatus instanceof HTMLDivElement; }
    refreshWifiStatus() {
        if (!this.hasWifiStatus()) return;
        let url = "./assets/imgs/" + (this.hasWifi ? "cloud-on" : "cloud-off") + ".svg";
        this.wifiStatus.style.setProperty("--img", "url('"+url+"')");
    }
    get hasWifi() { return this.#hasWifi; }
    set hasWifi(v) {
        this.#hasWifi = !!v;
        this.refreshWifiStatus();
    }

    get collapseToggle() { return this.#collapseToggle; }
    set collapseToggle(v) {
        v = (v instanceof HTMLButtonElement) ? v : null;
        if (this.collapseToggle == v) return;
        this.unhookCollapseToggle();
        this.#collapseToggle = v;
        this.hookCollapseToggle();
        this.openSide();
    }
    hasCollapseToggle() { return this.collapseToggle instanceof HTMLButtonElement; }
    hookCollapseToggle() {
        if (!this.hasCollapseToggle()) return;
        let toggle = this.collapseToggle.toggle = e => {
            if (this.isSideOpen()) this.closeSide();
            else this.openSide();
        };
        this.collapseToggle.addEventListener("click", toggle);
    }
    unhookCollapseToggle() {
        if (!this.hasCollapseToggle()) return;
        this.collapseToggle.removeEventListener("click", this.collapseToggle.toggle);
        delete this.collapseToggle.toggle;
    }

    get side() { return this.#side; }
    set side(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.side == v) return;
        this.#side = v;
        this.openSide();
    }
    hasSide() { return this.side instanceof HTMLDivElement; }
    isSideOpen() {
        if (!this.hasSide()) return false;
        return !this.side.classList.contains("close");
    }
    isSideClose() {
        if (!this.hasSide()) return false;
        return this.side.classList.contains("close");
    }
    openSide() {
        if (!this.hasSide()) return;
        this.side.classList.remove("close");
    }
    closeSide() {
        if (!this.hasSide()) return;
        this.side.classList.add("close");
    }
    get sideButtons() { return Object.keys(this.#sideButtons); }
    addSideButton(k, v) {
        if (!(v instanceof HTMLButtonElement)) return;
        if (this.hasSideButton(k)) this.remSideButton(k);
        this.#sideButtons[k] = v;
        this.hookSideButton(k, this.getSideButton(k));
    }
    remSideButton(k) {
        if (!(k in this.#sideButtons)) return;
        this.unhookSideButton(k, this.getSideButton(k));
        delete this.#sideButtons[k];
    }
    hasSideButton(k) {
        return k in this.#sideButtons;
    }
    getSideButton(k) {
        if (!this.hasSideButton(k)) return null;
        return this.#sideButtons[k];
    }
    clearSideButtons() {
        this.sideButtons.forEach(k => this.remSideButton(k));
    }
    hookSideButton(k, v) {
        if (!(v instanceof HTMLButtonElement)) return;
        let hookfs = {
            home: () => {
                v.isThis = () => (this.pageName == "home") && this.isPopupClose();
                v._buttonClick = e => {
                    this.pageName = "home";
                };
                v.addEventListener("click", v._buttonClick);
            },
            library: () => {
                v.isThis = () => (this.pageName == "library") && this.isPopupClose();
                v._buttonClick = e => {
                    this.pageName = "library";
                };
                v.addEventListener("click", v._buttonClick);
            },
            create: () => {
                v.isThis = () => this.popupName == "createcollection";
                v._buttonClick = e => {
                    this.openPopup("createcollection");
                };
                v.addEventListener("click", v._buttonClick);
            },
            all: () => {
                v.isThis = () => (
                    this.isPopupClose() &&
                    (this.pageName == "collection") &&
                    this.isCollectionActive("*all")
                );
                v._buttonClick = e => {
                    this.setPage("collection", { id: "*all" });
                };
                v.addEventListener("click", v._buttonClick);
            },
            favorites: () => {
                v.isThis = () => (
                    this.isPopupClose() &&
                    (this.pageName == "collection") &&
                    this.isCollectionActive("*fav")
                );
                v._buttonClick = e => {
                    this.setPage("collection", { id: "*fav" });
                };
                v.addEventListener("click", v._buttonClick);
            },
            settings: () => {
                v.isThis = () => (this.pageName == "settings") && this.isPopupClose();
                v._buttonClick = e => {
                    this.pageName = "settings";
                };
                v.addEventListener("click", v._buttonClick);
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    unhookSideButton(k, v) {
        if (!(v instanceof HTMLButtonElement)) return;
        let hookfs = {
            home: () => {
                delete v.isThis;
                v.removeEventListener("click", v._buttonClick);
                delete v._buttonClick;
            },
            library: () => {
                delete v.isThis;
                v.removeEventListener("click", v._buttonClick);
                delete v._buttonClick;
            },
            create: () => {
                delete v.isThis;
                v.removeEventListener("click", v._buttonClick);
                delete v._buttonClick;
            },
            all: () => {
                delete v.isThis;
                v.removeEventListener("click", v._buttonClick);
                delete v._buttonClick;
            },
            favorites: () => {
                delete v.isThis;
                v.removeEventListener("click", v._buttonClick);
                delete v._buttonClick;
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    get sideCollections() { return this.#sideCollections; }
    set sideCollections(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.sideCollections == v) return;
        this.#sideCollectionViews.forEach(view => view.unhook());
        this.#sideCollections = v;
        this.#sideCollectionViews.forEach(view => view.hook());
    }
    hasSideCollections() { return this.sideCollections instanceof HTMLDivElement; }
    get sideCollectionViews() { return [...this.#sideCollectionViews]; }
    set sideCollectionViews(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.filter(view => view instanceof Collection.SideView);
        v = Array.from(new Set(v));
        this.#sideCollectionViews = v;
    }
    addSideCollectionView(v) {
        if (!(v instanceof Collection.SideView)) return;
        if (this.hasSideCollectionView(v)) return;
        this.#sideCollectionViews.push(v);
        v.app = this;
    }
    remSideCollectionView(v) {
        if (!(v instanceof Collection.SideView)) return;
        if (!this.hasSideCollectionView(v)) return;
        // this.#sideCollectionViews = this.#sideCollectionViews.filter(v2 => v2 != v);
        this.#sideCollectionViews.splice(this.#sideCollectionViews.indexOf(v), 1);
        v.app = null;
    }
    hasSideCollectionView(v) {
        if (!(v instanceof Collection.SideView)) return;
        return this.#sideCollectionViews.includes(v) && v.app == this;
    }
    getSideCollectionView(i) {
        i = (typeof(i) == "number") ? Math.round(i) : i;
        if (Number.isNaN(i) || !Number.isFinite(i) || i < 0 || i >= this.#sideCollectionViews.length) return null;
        return this.#sideCollectionViews[i];
    }
    clearSideCollectionViews() {
        this.sideCollectionViews.forEach(view => this.remSideCollectionView(view));
    }

    get pages() { return this.#pages; }
    set pages(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.pages == v) return;
        this.#pages = v;
        this.refreshPages();
    }
    hasPages() {
        return this.pages instanceof HTMLDivElement;
    }
    get pageItems() { return Object.keys(this.#pageItems); }
    addPageItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        if (this.hasPageItem(k)) this.remPageItem(k);
        this.#pageItems[k] = v;
        this.hookPageItem(k, this.getPageItem(k));
        this.refreshPages();
    }
    remPageItem(k) {
        if (!(k in this.#pageItems)) return;
        this.unhookPageItem(k, this.getPageItem(k));
        delete this.#pageItems[k];
        this.refreshPages();
    }
    hasPageItem(k) {
        return k in this.#pageItems;
    }
    getPageItem(k) {
        if (!this.hasPageItem(k)) return null;
        return this.#pageItems[k];
    }
    clearPageItems() {
        this.pageItems.forEach(k => this.remPageItem(k));
    }
    hookPageItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        let hookfs = {
            home: () => {
                let explorebutton = v.explorebutton = document.getElementById("homeexplorebutton");
                let createbutton = v.createbutton = document.getElementById("homecreatebutton");
                let explore = v.explore = e => {
                    this.pageName = "library";
                };
                let create = v.create = e => {
                    this.openPopup("createcollection");
                };
                if (explorebutton instanceof HTMLButtonElement)
                    explorebutton.addEventListener("click", explore);
                if (createbutton instanceof HTMLButtonElement)
                    createbutton.addEventListener("click", create);
            },
            library: () => {
                let content = v.content = v.getElementsByClassName("content")[0];
                let backtotopbutton = v.backtotopbutton = document.getElementById("librarybacktotop");
                let backtotop = v.backtotop = e => {
                    if (!(content instanceof HTMLDivElement)) return;
                    content.scrollTo({ top: 0, behavior: "smooth" });
                };
                if (backtotopbutton instanceof HTMLButtonElement)
                    backtotopbutton.addEventListener("click", backtotop);
                let scrollable = v.scrollable = e => {
                    if (!(content instanceof HTMLDivElement)) return;
                    if (!(backtotopbutton instanceof HTMLButtonElement)) return;
                    if (content.scrollTop > content.offsetWidth) backtotopbutton.classList.remove("hidden");
                    else backtotopbutton.classList.add("hidden");
                };
                if (content instanceof HTMLDivElement)
                    content.addEventListener("scroll", scrollable);
                let recommendedsection = v.recommendedsection = document.getElementById("recommendedsection");
                let recommendedsectioncontent = v.recommendedsectioncontent = (recommendedsection instanceof HTMLDivElement) ? recommendedsection.getElementsByClassName("content")[0] : null;
                let tagssection = v.tagssection = document.getElementById("tagssection");
                let tagssectioncontent = v.tagssectioncontent = (tagssection instanceof HTMLDivElement) ? tagssection.getElementsByClassName("content")[0] : null;
                scrollable();
            },
            collection: () => {
                let top = v.top = v.getElementsByClassName("top")[0];
                let name = v.name = (top instanceof HTMLDivElement) ? top.getElementsByClassName("name")[0] : null;
                let desc = v.desc = (top instanceof HTMLDivElement) ? top.getElementsByClassName("desc")[0] : null;
                let info = v.info = (top instanceof HTMLDivElement) ? top.getElementsByClassName("info")[0] : null;
                let infonsongs = v.infonsongs = (info instanceof HTMLDivElement) ? info.getElementsByClassName("nsongs")[0] : null;
                let infoduration = v.infoduration = (info instanceof HTMLDivElement) ? info.getElementsByClassName("duration")[0] : null;
                let infocreated = v.infocreated = (info instanceof HTMLDivElement) ? info.getElementsByClassName("created")[0] : null;
                let playbutton = v.playbutton = document.getElementById("collectionplaybutton");
                let play = v.play = e => {
                    if (this.audioCollection == this.collectionActive) {
                        this.audioPaused = !this.audioPaused;
                    } else {
                        this.clearAudioSongQueue();
                        this.audioSong = null;
                        this.audioCollection = this.collectionActive;
                    }
                    v.refreshplay();
                };
                v.refreshplay = () => {
                    let text = "?";
                    if (this.audioCollection == this.collectionActive) {
                        text = this.audioPaused ? "PLAY" : "PAUSE";
                    } else {
                        text = "PLAY";
                    }
                    if (playbutton instanceof HTMLButtonElement)
                        playbutton.textContent = text;
                };
                if (playbutton instanceof HTMLButtonElement)
                    playbutton.addEventListener("click", play);
                let optionsbutton = v.optionsbutton = document.getElementById("collectionoptionsbutton");
                let optionmenu = v.optionmenu = e => {
                    this.openCollectionMenu(this.collectionActive);
                    this.collectionMenu.place(e.pageX, e.pageY);
                };
                if (optionsbutton instanceof HTMLButtonElement)
                    optionsbutton.addEventListener("click", optionmenu);
                let sortby = v.sortby = document.getElementById("collectionsortbutton");
                if (sortby instanceof HTMLDivElement)
                    sortby.onSetOption = () => {
                        if (!this.hasActiveCollection()) return;
                        let collection = this.getCollection(this.collectionActive);
                        collection.sortby = sortby.getOption();
                    };
                let bottom = v.bottom = v.getElementsByClassName("bottom")[0];
                let header = v.header = (bottom instanceof HTMLDivElement) ? bottom.getElementsByClassName("header")[0] : null;
                let content = v.content = (bottom instanceof HTMLDivElement) ? bottom.getElementsByClassName("content")[0] : null;
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    unhookPageItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        let hookfs = {
            home: () => {
                let explorebutton = v.explorebutton;
                delete v.explorebutton;
                let createbutton = v.createbutton;
                delete v.createbutton;
                if (explorebutton instanceof HTMLButtonElement)
                    explorebutton.removeEventListener("click", v.explore);
                if (createbutton instanceof HTMLButtonElement)
                    createbutton.removeEventListener("click", v.create);
                delete v.explore;
                delete v.create;
            },
            library: () => {
                let content = v.content;
                delete v.content;
                delete v.songssection;
                let backtotopbutton = v.backtotopbutton;
                delete v.backtotopbutton;
                if (backtotopbutton instanceof HTMLDivElement)
                    backtotopbutton.removeEventListener("click", v.backtotop);
                delete v.backtotop;
                if (content instanceof HTMLDivElement)
                    content.removeEventListener("scroll", v.scrollable);
                delete v.scrollable;
                delete v.recommendedsection;
                delete v.recommendedsectioncontent;
                delete v.tagssection;
                delete v.tagssectioncontent;
            },
            collection: () => {
                delete v.top;
                delete v.name;
                delete v.desc;
                delete v.info;
                delete v.infonsongs;
                delete v.infoduration;
                delete v.infocreated;
                let playbutton = v.playbutton;
                delete v.playbutton;
                if (playbutton instanceof HTMLButtonElement)
                    playbutton.removeEventListener("click", v.play);
                delete v.play;
                delete v.refreshplay;
                let optionsbutton = v.optionsbutton;
                if (optionsbutton instanceof HTMLButtonElement)
                    optionsbutton.removeEventListener("click", v.optionmenu);
                delete v.sortby;
                delete v.optionmenu;
                delete v.bottom;
                delete v.header;
                delete v.content;
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    refreshPages() {
        this.refreshSongs();
        this.refreshCollections();
        this.refreshBottom();
        if (this.hasSide()) {
            this.sideButtons.forEach(k => {
                let button = this.getSideButton(k);
                if (typeof(button.isThis) == "function" && button.isThis()) button.classList.add("this");
                else button.classList.remove("this");
            });
        }
        if (this.hasPages()) {
            this.pageItems.forEach(k => {
                let page = this.getPageItem(k);
                if (k == this.pageName) page.classList.add("this");
                else page.classList.remove("this");
                if (k == this.pageName) {
                    let pagefs = {
                        library: () => {
                            let content, n, ntotal;
                            content = page.recommendedsectioncontent;
                            let recs = [];
                            let authors = Object.keys(this.authors);
                            let rauthors = [];
                            for (let i = 0; i < Math.min(2, authors.length); i++) {
                                let j;
                                do {
                                    j = Math.floor(Math.random()*authors.length);
                                } while (rauthors.includes(j));
                                rauthors.push(j);
                            }
                            rauthors.forEach(i => {
                                recs.push({
                                    type: "author",
                                    data: {
                                        author: authors[i],
                                    },
                                });
                            });
                            let songs = this.songs;
                            let rsongs = [];
                            for (let i = 0; i < Math.min(2, songs.length); i++) {
                                let j;
                                do {
                                    j = Math.floor(Math.random()*songs.length);
                                } while (rsongs.includes(j));
                                rsongs.push(j);
                            }
                            rsongs.forEach(i => {
                                recs.push({
                                    type: "song",
                                    data: {
                                        id: songs[i],
                                    },
                                });
                            });
                            recs = shuffle(recs);
                            if (recs.length <= 0) recs.push({
                                type: "nothing",
                            });
                            n = 0, ntotal = 0;
                            while (1) {
                                let recviews = Array.from(content.getElementsByClassName("item"));
                                if (recviews.length == recs.length) break;
                                ntotal = Math.max(ntotal, Math.abs(recviews.length-recs.length));
                                if (recviews.length < recs.length) {
                                    let item = document.createElement("button");
                                    content.appendChild(item);
                                    item.style.animation = "libraryblockin 0.5s ease-out "+(n*Math.min(0.1,2/ntotal))+"s forwards";
                                    item.addEventListener("click", e => {
                                        let type = item.rectype;
                                        let data = item.recdata;
                                        type = String(type);
                                        data = (typeof(data) == "object" && data != null) ? data : {};
                                        let typefs = {
                                            author: () => {
                                                if (!this.hasCollection("*author:"+data.author.toUpperCase())) return;
                                                this.setPage("collection", { id: "*author:"+data.author.toUpperCase() });
                                            },
                                            song: () => {
                                                if (!this.hasSong(data.id)) return;
                                                this.addAudioSongToQueue(data.id);
                                            },
                                            nothing: () => {

                                            },
                                        };
                                        if (typeof(typefs[type]) == "function") typefs[type]();
                                    });
                                    item.refresh = () => {
                                        item.innerHTML = "";
                                        item.className = "";
                                        item.classList.add("item");
                                        let type = item.rectype;
                                        let data = item.recdata;
                                        type = String(type);
                                        data = (typeof(data) == "object" && data != null) ? data : {};
                                        let typefs = {
                                            author: () => {
                                                item.classList.add("single");
                                                let only = document.createElement("div");
                                                item.appendChild(only);
                                                only.classList.add("only");
                                                only.textContent = data.author;
                                            },
                                            song: () => {
                                                let song = this.getSong(data.id);
                                                item.classList.add("double");
                                                let top = document.createElement("div");
                                                item.appendChild(top);
                                                top.classList.add("top");
                                                top.textContent = (song instanceof Song) ? song.hasName() ? song.name : "Unnamed" : "?";
                                                let bottom = document.createElement("div");
                                                item.appendChild(bottom);
                                                bottom.classList.add("bottom");
                                                bottom.textContent = (song instanceof Song) ? song.authors.sort().join(" & ") : "?";
                                            },
                                            nothing: () => {
                                                item.classList.add("nothing");
                                                let icon = document.createElement("div");
                                                item.appendChild(icon);
                                                icon.classList.add("icon");
                                                let info = document.createElement("div");
                                                item.appendChild(info);
                                                info.classList.add("info");
                                                info.textContent = "Import a song";
                                            },
                                        };
                                        if (typeof(typefs[type]) == "function") typefs[type]();
                                    };
                                    item.refresh();
                                    n++;
                                }
                                if (recviews.length > recs.length) {
                                    let item = recviews.at(-1);
                                    item.remove();
                                }
                            }
                            for (let i = 0; i < recs.length; i++) {
                                let item = Array.from(content.getElementsByClassName("item"))[i];
                                let rec = recs[i];
                                if (item.rectype == rec.type && item.recdata == rec.data) continue;
                                item.rectype = rec.type;
                                item.recdata = rec.data;
                                item.refresh();
                            }
                            content = page.tagssectioncontent;
                            let tags = this.tags;
                            let tagks = Object.keys(tags).sort((a, b) => {
                                let r = tags[b].length-tags[a].length;
                                if (Math.abs(r) > 0) return r;
                                return (b>a) ? -1 : (b<a) ? +1 : 0;
                            });
                            n = 0, ntotal = 0;
                            while (1) {
                                let tagviews = Array.from(content.getElementsByClassName("item"));
                                if (tagviews.length == tagks.length) break;
                                ntotal = Math.max(ntotal, Math.abs(tagviews.length-tagks.length));
                                if (tagviews.length < tagks.length) {
                                    let item = document.createElement("button");
                                    content.appendChild(item);
                                    item.classList.add("item");
                                    item.classList.add("double");
                                    item.style.animation = "libraryblockin 0.5s ease-out "+(n*Math.min(0.1,2/ntotal))+"s forwards";
                                    let top = item.top = document.createElement("div");
                                    item.appendChild(top);
                                    top.classList.add("top");
                                    let bottom = item.bottom = document.createElement("div");
                                    item.appendChild(bottom);
                                    bottom.classList.add("bottom");
                                    n++;
                                    item.tag = null;
                                    item.addEventListener("click", e => {
                                        if (!this.hasCollection("*tag:"+item.tag)) return;
                                        this.setPage("collection", { id: "*tag:"+item.tag });
                                    });
                                }
                                if (tagviews.length > tagks.length) {
                                    let item = tagviews.at(-1);
                                    item.remove();
                                }
                            }
                            for (let i = 0; i < tagks.length; i++) {
                                let item = Array.from(content.getElementsByClassName("item"))[i];
                                let tag = tagks[i];
                                item.top.textContent = tag;
                                item.bottom.textContent = tags[tag].length+" song"+(tags[tag].length==1?"":"s");
                                item.tag = tagks[i];
                                // let color = "roygcbpm"[i%8];
                                // item.style.setProperty("--bg", "var(--s"+color+"d4)");
                                // item.style.setProperty("--bgh", "var(--s"+color+"d2)");
                            }
                        },
                        collection: () => {
                            let collection = this.getCollection(this.collectionActive);
                            let name = page.name;
                            if (name instanceof HTMLDivElement)
                                name.textContent = (collection instanceof Collection) ? collection.hasName() ? collection.name : "Unnamed" : "?";
                            let desc = page.desc;
                            if (desc instanceof HTMLDivElement)
                                desc.textContent = (collection instanceof Collection) ? collection.hasDesc() ? collection.desc : "" : "?";
                            let infonsongs = page.infonsongs;
                            if (infonsongs instanceof HTMLSpanElement)
                                infonsongs.textContent = (collection instanceof Collection) ? (collection.getNSongs()+" song"+(collection.getNSongs()==1?"":"s")) : "? songs";
                            let infoduration = page.infoduration;
                            if (infoduration instanceof HTMLSpanElement) {
                                infoduration.innerHTML = App.LOADING;
                                if (collection instanceof Collection)
                                    collection.getDuration().then(duration => {
                                        if (!this.isCollectionActive(collection)) return;
                                        let splitduration = splitTime(duration);
                                        let ms = splitduration.shift();
                                        splitduration[0] += ms/1000;
                                        while (splitduration.length > 1 && splitduration.at(-1) == 0) splitduration.pop();
                                        infoduration.textContent = splitduration
                                            .map(v => Math.round(v))
                                            .map((v, i) => v+" "+["sec","min","hr","day","yr"][i]+(v==1?"":"s"))
                                            .reverse()
                                            .join(", ");
                                    });
                            }
                            let infocreated = page.infocreated;
                            if (infocreated instanceof HTMLSpanElement) {
                                if (collection instanceof Collection && collection.id.startsWith("*")) {
                                    infocreated.textContent = "";
                                } else {
                                    let date = new Date((collection instanceof Collection) ? collection.created : 0);
                                    let y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
                                    infocreated.textContent = "Created "+[y,m,d].join("-");
                                }
                            }
                            page.refreshplay();
                        }
                    };
                    if (typeof(pagefs[this.pageName]) == "function") pagefs[this.pageName]();
                }
            });
        }
    }
    get pageName() { return this.#pageName; }
    set pageName(v) { this.setPage(v); }
    get pageData() { return this.#pageData; }
    set pageData(v) { this.#pageData = (typeof(v) == "object" && v != null) ? v : {}; }
    setPage(name, data=null) {
        name = String(name);
        if (typeof(data) != "object" || data == null) data = {};
        let same = this.pageName == name;
        let samefs = {
            collection: () => {
                return same && this.hasActiveCollection() && this.isCollectionActive(data.id);
            },
        };
        if (typeof(samefs[this.pageName]) == "function") same = samefs[this.pageName]();
        if (same) return;
        this.clearSongsSelected();
        this.closePopup();
        let page;
        page = this.getPageItem(this.pageName);
        let pageleavefs = {
            
        };
        if (typeof(pageleavefs[this.pageName]) == "function") pageleavefs[this.pageName]();
        this.#pageName = name;
        this.pageData = {};
        page = this.getPageItem(this.pageName);
        this.collectionActive = null;
        let pageenterfs = {
            home: () => {
                let title = page.getElementsByClassName("title")[0];
                if (title instanceof HTMLDivElement) {
                    let n = 0;
                    Array.from(title.children).forEach(letter => {
                        if (!(letter instanceof HTMLSpanElement)) return;
                        letter.style.animation = "";
                        letter.offsetWidth;
                        letter.style.animation = "titleletterin 0.5s ease-out "+(0.1*n)+"s forwards";
                        n++;
                    });
                    let special = title.getElementsByClassName("special")[0];
                    if (special instanceof HTMLDivElement) {
                        special.style.animation = "";
                        special.offsetWidth;
                        special.style.animation = "notejump 0.5s ease-out "+(0.1*n + 0.25)+"s forwards";
                    }
                }
            },
            library: () => {
                let content;
                content = page.recommendedsectioncontent;
                if (content instanceof HTMLDivElement)
                    content.innerHTML = "";
                /* {
                    Array.from(content.getElementsByClassName("item")).forEach((item, i) => {
                        if (!(item instanceof HTMLButtonElement)) return;
                        item.style.animation = "";
                        item.offsetWidth;
                        item.style.animation = "libraryblockin 0.5s ease-out "+(0.1*i)+"s forwards";
                    });
                }*/
                content = page.tagssectioncontent;
                if (content instanceof HTMLDivElement)
                    content.innerHTML = "";
                page.backtotop();
            },
            collection: () => {
                this.collectionActive = data.id;
                if (page.sortby instanceof HTMLDivElement)
                    page.sortby.setOption(this.hasCollection(this.collectionActive) ? this.getCollection(this.collectionActive).sortby : null);
            },
        };
        if (typeof(pageenterfs[this.pageName]) == "function") pageenterfs[this.pageName]();
        this.refreshPages();
    }
    get collectionSongs() { return this.#collectionSongs; }
    set collectionSongs(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.collectionSongs == v) return;
        this.#collectionSongViews.forEach(view => view.unhook());
        this.#collectionSongs = v;
        this.#collectionSongViews.forEach(view => view.hook());
    }
    hasCollectionSongs() { return this.collectionSongs instanceof HTMLDivElement; }
    get collectionSongViews() { return [...this.#collectionSongViews]; }
    addCollectionSongView(v) {
        if (!(v instanceof Song.CollectionView)) return;
        if (this.hasCollectionSongView(v)) return;
        this.#collectionSongViews.push(v);
        v.app = this;
    }
    remCollectionSongView(v) {
        if (!(v instanceof Song.CollectionView)) return;
        if (!this.hasCollectionSongView(v)) return;
        // this.#collectionSongViews = this.#collectionSongViews.filter(v2 => v2 != v);
        this.#collectionSongViews.splice(this.#collectionSongViews.indexOf(v), 1);
        v.app = null;
    }
    hasCollectionSongView(v) {
        if (!(v instanceof Song.CollectionView)) return;
        return this.#collectionSongViews.includes(v) && v.app == this;
    }
    getCollectionSongView(i) {
        i = (typeof(i) == "number") ? Math.round(i) : i;
        if (Number.isNaN(i) || !Number.isFinite(i) || i < 0 || i >= this.#collectionSongViews.length) return null;
        return this.#collectionSongViews[i];
    }
    clearCollectionSongViews() {
        this.collectionSongViews.forEach(view => this.remCollectionSongView(view));
    }
    get settingAppHue() { return this.#settingAppHue; }
    set settingAppHue(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.settingAppHue == v) return;
        this.unhookSettingAppHue();
        this.#settingAppHue = v;
        this.hookSettingAppHue();
    }
    hasSettingAppHue() { return this.settingAppHue instanceof HTMLDivElement; }
    hookSettingAppHue() {
        if (!this.hasSettingAppHue()) return;
        let range = this.settingAppHue.range = this.settingAppHue.getElementsByTagName("input")[0];
        this.settingAppHue.input = e => {
            if (!(range instanceof HTMLInputElement)) return;
            this.hue = parseFloat(range.value);
        };
        if (range instanceof HTMLInputElement)
            range.addEventListener("input", this.settingAppHue.input);
        let default_ = this.settingAppHue.default_ = this.settingAppHue.getElementsByClassName("restore")[0];
        this.settingAppHue.restore = e => {
            this.hue = this.defaultHue;
        };
        if (default_ instanceof HTMLButtonElement)
            default_.addEventListener("click", this.settingAppHue.restore);
    }
    unhookSettingAppHue() {
        if (!this.hasSettingAppHue()) return;
        let range = this.settingAppHue.range;
        delete this.settingAppHue.range;
        if (range instanceof HTMLInputElement)
            range.removeEventListener("input", this.settingAppHue.input);
        delete this.settingAppHue.input;
        let default_ = this.settingAppHue.default_;
        delete this.settingAppHue.default_;
        if (default_ instanceof HTMLButtonElement)
            default_.removeEventListener("click", this.settingAppHue.restore);
        delete this.settingAppHue.restore;
    }
    get settingAppTint() { return this.#settingAppTint; }
    set settingAppTint(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.settingAppTint == v) return;
        this.unhookSettingAppTint();
        this.#settingAppTint = v;
        this.hookSettingAppTint();
    }
    hasSettingAppTint() { return this.settingAppTint instanceof HTMLDivElement; }
    hookSettingAppTint() {
        if (!this.hasSettingAppTint()) return;
        let range = this.settingAppTint.range = this.settingAppTint.getElementsByTagName("input")[0];
        this.settingAppTint.input = e => {
            if (!(range instanceof HTMLInputElement)) return;
            this.tint = parseFloat(range.value);
        };
        if (range instanceof HTMLInputElement)
            range.addEventListener("input", this.settingAppTint.input);
        let default_ = this.settingAppTint.default_ = this.settingAppTint.getElementsByClassName("restore")[0];
        this.settingAppTint.restore = e => {
            this.tint = this.defaultTint;
        };
        if (default_ instanceof HTMLButtonElement)
            default_.addEventListener("click", this.settingAppTint.restore);
    }
    unhookSettingAppTint() {
        if (!this.hasSettingAppTint()) return;
        let range = this.settingAppTint.range;
        delete this.settingAppTint.range;
        if (range instanceof HTMLInputElement)
            range.removeEventListener("input", this.settingAppTint.input);
        delete this.settingAppTint.input;
        let default_ = this.settingAppTint.default_;
        delete this.settingAppTint.default_;
        if (default_ instanceof HTMLButtonElement)
            default_.removeEventListener("click", this.settingAppTint.restore);
        delete this.settingAppTint.restore;
    }
    get settingAppTheme() { return this.#settingAppTheme; }
    set settingAppTheme(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.settingAppTheme == v) return;
        this.unhookSettingAppTheme();
        this.#settingAppTheme = v;
        this.hookSettingAppTheme();
    }
    hasSettingAppTheme() { return this.settingAppTheme instanceof HTMLDivElement; }
    hookSettingAppTheme() {
        if (!this.hasSettingAppTheme()) return;
        let button = this.settingAppTheme.button = this.settingAppTheme.getElementsByClassName("colorpickerbutton")[0];
        this.settingAppTheme.click = e => {
            if (!(button instanceof HTMLButtonElement)) return;
            let rect = button.getBoundingClientRect();
            let colorpicker = new ColorPicker("Theme");
            colorpicker.useAlpha = false;
            colorpicker.rgb = this.theme;
            colorpicker.hook();
            colorpicker.place(rect.left, rect.bottom);
            colorpicker.onSet = () => {
                this.theme = colorpicker.rgb;
            };
            this.subthemes.forEach(k => {
                colorpicker.addTemplateColor(this.getSubTheme(k));
            });
        };
        if (button instanceof HTMLButtonElement)
        button.addEventListener("click", this.settingAppTheme.click);
        let default_ = this.settingAppTheme.default_ = this.settingAppTheme.getElementsByClassName("restore")[0];
        this.settingAppTheme.restore = e => {
            this.theme = this.defaultTheme;
        };
        if (default_ instanceof HTMLButtonElement)
            default_.addEventListener("click", this.settingAppTheme.restore);
    }
    unhookSettingAppTheme() {
        if (!this.hasSettingAppTheme()) return;
        let button = this.settingAppTheme.button;
        delete this.settingAppTheme.button;
        if (button instanceof HTMLButtonElement)
            button.removeEventListener("click", this.settingAppTheme.click);
        delete this.settingAppTheme.click;
        let default_ = this.settingAppTheme.default_;
        delete this.settingAppTheme.default_;
        if (default_ instanceof HTMLButtonElement)
            default_.removeEventListener("click", this.settingAppTheme.restore);
        delete this.settingAppTheme.restore;
    }

    get bottom() { return this.#bottom; }
    set bottom(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.bottom == v) return;
        this.unhookBottom();
        this.#bottom = v;
        this.hookBottom();
        this.closeBottom();
    }
    hasBottom() { return this.bottom instanceof HTMLDivElement; }
    hookBottom() {
        if (!this.hasBottom()) return;
        this.bottom.songname = document.getElementById("songname");
        this.bottom.songauthors = document.getElementById("songauthors");
        this.bottom.progress = document.getElementById("progress");
        this.bottom.progressbar = document.getElementById("progressbar");
        this.bottom.progressdragon = e => {
            const progressdragoff = e => {
                e.stopPropagation();
                document.body.removeEventListener("mouseup", progressdragoff);
                document.body.removeEventListener("mousemove", progressdrag);
            };
            const progressdrag = e => {
                e.stopPropagation();
                if (!(this.bottom.progress instanceof HTMLDivElement)) return;
                let rect = this.bottom.progress.getBoundingClientRect();
                let x = e.pageX;
                let p = (x-rect.left) / rect.width;
                this.audioProgress = p;
            };
            document.body.addEventListener("mouseup", progressdragoff);
            document.body.addEventListener("mousemove", progressdrag);
            progressdrag(e);
        };
        if (this.bottom.progress instanceof HTMLDivElement)
            this.bottom.progress.addEventListener("mousedown", this.bottom.progressdragon);
        this.bottom.timestampnow = document.getElementById("timestampnow");
        this.bottom.timestamptot = document.getElementById("timestamptot");
        let playbutton = this.bottom.playbutton = document.getElementById("playbutton");
        this.bottom.playtoggle = () => {
            if (!(playbutton instanceof HTMLButtonElement)) return;
            this.audioPaused = !this.audioPaused;
        };
        if (playbutton instanceof HTMLButtonElement)
            playbutton.addEventListener("click", this.bottom.playtoggle);
        let nextbutton = this.bottom.nextbutton = document.getElementById("nextbutton");
        this.bottom.next = () => { this.audio = null; };
        if (nextbutton instanceof HTMLButtonElement)
            nextbutton.addEventListener("click", this.bottom.next);
        let prevbutton = this.bottom.prevbutton = document.getElementById("prevbutton");
        this.bottom.prev = () => {};
        if (prevbutton instanceof HTMLButtonElement)
            prevbutton.addEventListener("click", this.bottom.prev);
        let shuffletogglebutton = this.bottom.shuffletogglebutton = document.getElementById("shuffletogglebutton");
        this.bottom.getshufflestate = () => {
            if (!(shuffletogglebutton instanceof HTMLButtonElement)) return null;
            return shuffletogglebutton.classList.contains("active");
        };
        this.bottom.setshufflestate = v => {
            if (!(shuffletogglebutton instanceof HTMLButtonElement)) return;
            if (v) shuffletogglebutton.classList.add("active");
            else shuffletogglebutton.classList.remove("active");
            this.songShuffleState = v;
        };
        this.bottom.shuffletoggle = () => {
            if (!(shuffletogglebutton instanceof HTMLButtonElement)) return;
            this.bottom.setshufflestate(!this.bottom.getshufflestate());
        };
        if (shuffletogglebutton instanceof HTMLButtonElement)
            shuffletogglebutton.addEventListener("click", this.bottom.shuffletoggle);
        let looptogglebutton = this.bottom.looptogglebutton = document.getElementById("looptogglebutton");
        this.bottom.getloopstate = () => {
            if (!(looptogglebutton instanceof HTMLButtonElement)) return null;
            if (!looptogglebutton.classList.contains("active")) return 0;
            if (!looptogglebutton.classList.contains("show")) return 1;
            return 2;
        };
        this.bottom.setloopstate = v => {
            if (!(looptogglebutton instanceof HTMLButtonElement)) return;
            v = (typeof(v) == "number" && !Number.isNaN(v) && Number.isFinite(v)) ? Math.min(2, Math.max(0, Math.round(v))) : 0;
            if (v >= 1) looptogglebutton.classList.add("active");
            else looptogglebutton.classList.remove("active");
            if (v >= 2) looptogglebutton.classList.add("show");
            else looptogglebutton.classList.remove("show");
            this.songLoopState = v;
        };
        this.bottom.looptoggle = () => {
            if (!(looptogglebutton instanceof HTMLButtonElement)) return;
            this.bottom.setloopstate((this.bottom.getloopstate()+1)%3);
        };
        if (looptogglebutton instanceof HTMLButtonElement)
            looptogglebutton.addEventListener("click", this.bottom.looptoggle);
        this.bottom.volumebox = document.getElementById("volumebox");
        this.bottom.volumebutton = document.getElementById("volumebutton");
        this.bottom.volume = document.getElementById("volume");
        this.bottom.volumebar = document.getElementById("volumebar");
        this.bottom.volumemutetoggle = () => {
            this.audioMute = !this.audioMute;
        };
        if (this.bottom.volumebutton instanceof HTMLButtonElement)
            this.bottom.volumebutton.addEventListener("click", this.bottom.volumemutetoggle);
        this.bottom.volumedragon = e => {
            const volumedragoff = e => {
                e.stopPropagation();
                document.body.removeEventListener("mouseup", volumedragoff);
                document.body.removeEventListener("mousemove", volumedrag);
            };
            const volumedrag = e => {
                e.stopPropagation();
                if (!(this.bottom.volume instanceof HTMLDivElement)) return;
                let rect = this.bottom.volume.getBoundingClientRect();
                let x = e.pageX;
                let p = (x-rect.left) / rect.width;
                this.audioVolume = Math.round(p*100)/100;
            };
            document.body.addEventListener("mouseup", volumedragoff);
            document.body.addEventListener("mousemove", volumedrag);
            volumedrag(e);
        };
        if (this.bottom.volume instanceof HTMLDivElement)
            this.bottom.volume.addEventListener("mousedown", this.bottom.volumedragon);
        this.bottom.stopbutton = document.getElementById("stopbutton");
        this.bottom.stop = () => {
            if (this.hasAudioCollection()) {
                this.audioCollection = null;
            } else {
                this.clearAudioSongQueue();
            }
            this.audioSong = null;
        };
        if (this.bottom.stopbutton instanceof HTMLButtonElement)
            this.bottom.stopbutton.addEventListener("click", this.bottom.stop);
    }
    unhookBottom() {
        if (!this.hasBottom()) return;
        delete this.bottom.songname;
        delete this.bottom.songauthors;

        let progress = this.bottom.progress;
        delete this.bottom.progress;
        if (progress instanceof HTMLDivElement) {
            progress.removeEventListener("mousedown", this.bottom.progressdragon);
            progress.removeEventListener("mouseup", this.bottom.progressdragoff);
            progress.removeEventListener("mousemove", this.bottom.progressdrag);
        }
        delete this.bottom.progressdragon;
        delete this.bottom.progressdragoff;
        delete this.bottom.progressdrag;
        delete this.bottom.progressbar;

        delete this.bottom.timestampnow;
        delete this.bottom.timestamptot;

        let playbutton = this.bottom.playbutton;
        delete this.bottom.playbutton;
        if (playbutton instanceof HTMLButtonElement)
            playbutton.removeEventListener("click", this.bottom.playtoggle);
        delete this.bottom.playtoggle;

        let nextbutton = this.bottom.nextbutton;
        delete this.bottom.nextbutton;
        if (nextbutton instanceof HTMLButtonElement)
            nextbutton.removeEventListener("click", this.bottom.next);
        delete this.bottom.next;
        let prevbutton = this.bottom.prevbutton;
        delete this.bottom.prevbutton;
        if (prevbutton instanceof HTMLButtonElement)
            prevbutton.removeEventListener("click", this.bottom.prev);
        delete this.bottom.prev;

        delete this.bottom.getshufflestate;
        delete this.bottom.setshufflestate;
        let shuffletogglebutton = this.bottom.shuffletogglebutton;
        delete this.bottom.shuffletogglebutton;
        if (shuffletogglebutton instanceof HTMLButtonElement)
            shuffletogglebutton.removeEventListener("click", this.bottom.shuffletoggle);
        delete this.bottom.shuffletoggle;

        delete this.bottom.getloopstate;
        delete this.bottom.setloopstate;
        let looptogglebutton = this.bottom.looptogglebutton;
        delete this.bottom.looptogglebutton;
        if (looptogglebutton instanceof HTMLButtonElement)
            looptogglebutton.removeEventListener("click", this.bottom.looptoggle);
        delete this.bottom.looptoggle;

        delete this.bottom.volumebox;
        let volumebutton = this.bottom.volumebutton;
        delete this.bottom.volumebutton;
        if (volumebutton instanceof HTMLButtonElement)
            volumebutton.removeEventListener("click", this.bottom.volumemutetoggle);
        delete this.bottom.volumemutetoggle;
        let volume = this.bottom.volume;
        delete this.bottom.volume;
        if (volume instanceof HTMLDivElement) {
            volume.removeEventListener("mousedown", this.bottom.volumedragon);
            volume.removeEventListener("mouseup", this.bottom.volumedragoff);
            volume.removeEventListener("mousemove", this.bottom.volumedrag);
        }
        delete this.bottom.volumedragon;
        delete this.bottom.volumedragoff;
        delete this.bottom.volumedrag;
        delete this.bottom.volumebar;

        let stopbutton = this.bottom.stopbutton;
        delete this.bottom.stopbutton;
        if (stopbutton instanceof HTMLButtonElement)
            stopbutton.removeEventListener("click", this.bottom.stop);
        delete this.bottom.stop;
    }
    isBottomOpen() {
        if (!this.hasBottom()) return false;
        return this.bottom.classList.contains("open");
    }
    isBottomClose() {
        if (!this.hasBottom()) return false;
        return !this.bottom.classList.contains("open");
    }
    openBottom() {
        if (!this.hasBottom()) return;
        this.bottom.classList.add("open");
        this.refreshBottom();
    }
    closeBottom() {
        if (!this.hasBottom()) return;
        this.bottom.classList.remove("open");
    }
    refreshBottom() {
        if (!this.hasBottom()) return;
        let song = this.getSong(this.audioSong);
        if (this.bottom.songname instanceof HTMLDivElement)
            this.bottom.songname.textContent = (song instanceof Song) ? song.hasName() ? song.name : "Unnamed" : "?";
        if (this.bottom.songauthors instanceof HTMLDivElement)
            this.bottom.songauthors.textContent = (song instanceof Song) ? song.authors.sort().join(" & ") : "?";
        if (this.bottom.playbutton instanceof HTMLButtonElement) {
            if (this.audioPaused) this.bottom.playbutton.classList.add("paused");
            else this.bottom.playbutton.classList.remove("paused");
        }
        if (this.bottom.volumebutton instanceof HTMLButtonElement) {
            this.bottom.volumebutton.classList.remove("v0");
            this.bottom.volumebutton.classList.remove("v1");
            this.bottom.volumebutton.classList.remove("v2");
            if (!this.audioMute)
                this.bottom.volumebutton.classList.add("v"+Math.min(2,Math.max(0,Math.floor(this.audioVolume*3))));
        }
        if (this.bottom.progressbar instanceof HTMLDivElement)
            this.bottom.progressbar.style.width = (this.audioProgress*100)+"%";
        if (this.bottom.volumebar instanceof HTMLDivElement) 
            this.bottom.volumebar.style.width = (this.audioVolume*100)+"%";
        if (this.bottom.timestampnow instanceof HTMLDivElement) {
            let split = splitTime(this.audioNow);
            let ms = split.shift();
            split[0] += ms/1000;
            while (split.length > 2 && split.at(-1) <= 0) split.pop();
            let t = [];
            split.map(v => Math.round(v)).forEach((v, i) => {
                let vstr = String(v);
                let vlen = String(Object.values(TIMEUNITS)[i+2]).length;
                if (i+1 < split.length) while (vstr.length < vlen) vstr = "0"+vstr;
                t.unshift(vstr);
            });
            this.bottom.timestampnow.textContent = t.join(":");
        }
        if (this.bottom.timestamptot instanceof HTMLDivElement) {
            let split = splitTime(this.audioTotal);
            let ms = split.shift();
            split[0] += ms/1000;
            while (split.length > 2 && split.at(-1) <= 0) split.pop();
            let t = [];
            split.map(v => Math.round(v)).forEach((v, i) => {
                let vstr = String(v);
                let vlen = String(Object.values(TIMEUNITS)[i+2]).length;
                if (i+1 < split.length) while (vstr.length < vlen) vstr = "0"+vstr;
                t.unshift(vstr);
            });
            this.bottom.timestamptot.textContent = t.join(":");
        }
    }

    get popup() { return this.#popup; }
    set popup(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.popup == v) return;
        this.unhookPopup();
        this.#popup = v;
        this.hookPopup();
        this.closePopup();
    }
    hookPopup() {
        if (!this.hasPopup()) return;
        let close = this.popup.close = () => {
            this.closePopup();
        };
        let escape = this.popup.escape = e => {
            if (e.code != "Escape") return;
            this.popup.close();
        };
        this.popup.addEventListener("mousedown", close);
        document.body.addEventListener("keydown", escape);
    }
    unhookPopup() {
        if (!this.hasPopup()) return;
        this.popup.removeEventListener("mousedown", this.popup.close);
        document.body.removeEventListener("keydown", this.popup.escape);
        delete this.popup.close;
        delete this.popup.escape;
    }
    hasPopup() { return this.popup instanceof HTMLDivElement; }
    isPopupOpen() {
        if (!this.hasPopup()) return false;
        return this.popup.classList.contains("open");
    }
    isPopupClose() {
        if (!this.hasPopup()) return false;
        return !this.popup.classList.contains("open");
    }
    get popupName() { return this.#popupName; }
    set popupName(v) { this.openPopup(v); }
    get popupData() { return this.#popupData; }
    set popupData(v) { this.#popupData = (typeof(v) == "object" && v != null) ? v : {}; }
    openPopup(name, data=null) {
        name = (name == null) ? null : String(name);
        if (typeof(data) != "object" || data == null) data = {};
        if (!this.hasPopupItem(name)) name = null;
        let same = this.popupName == name;
        let samefs = {
            editcollection: () => {
                return same && this.hasPopupItem("editcollection") && this.getPageItem("editcollection").id == data.id;
            },
        };
        if (typeof(samefs[this.popupName]) == "function") same = samefs[this.popupName]();
        if (same) return;
        let popupleavefs = {
            
        };
        if (typeof(popupleavefs[this.popupName]) == "function") popupleavefs[this.popupName]();
        this.#popupName = name;
        this.popupData = {};
        let popup = this.getPopupItem(name);
        let popupenterfs = {
            createcollection: () => {

            },
            editcollection: () => {
                popup.id = data.id;
                if (popup.nameinput instanceof HTMLInputElement)
                    popup.nameinput.value = this.hasCollection(popup.id) ? this.getCollection(popup.id).name : "";
                if (popup.descinput instanceof HTMLTextAreaElement)
                    popup.descinput.value = this.hasCollection(popup.id) ? this.getCollection(popup.id).desc : "";
            },
        };
        if (typeof(popupenterfs[this.popupName]) == "function") popupenterfs[this.popupName]();
        this.refreshPopups();
        this.refreshPages();
    }
    closePopup() { this.openPopup(null); }
    get popupItems() { return Object.keys(this.#popupItems); }
    addPopupItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        if (this.hasPopupItem(k)) this.remPopupItem(k);
        this.#popupItems[k] = v;
        this.hookPopupItem(k, this.getPopupItem(k));
        this.refreshPopups();
    }
    remPopupItem(k) {
        if (!(k in this.#popupItems)) return;
        this.unhookPopupItem(k, this.getPopupItem(k));
        delete this.#popupItems[k];
        this.refreshPopups();
    }
    hasPopupItem(k) {
        return k in this.#popupItems;
    }
    getPopupItem(k) {
        if (!this.hasPopupItem(k)) return null;
        return this.#popupItems[k];
    }
    clearPopupItems() {
        this.popupItems.forEach(k => this.remPopupItem(k));
    }
    hookPopupItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        let stopclose = v.stopclose = e => {
            e.stopPropagation();
        };
        v.addEventListener("mousedown", stopclose);
        let close = v.close = v.getElementsByClassName("close")[0];
        let doclose = v.doclose = () => {
            this.closePopup();
        };
        if (close instanceof HTMLButtonElement)
            close.addEventListener("click", doclose);
        let hookfs = {
            createcollection: () => {
                let confirmbutton = v.confirmbutton = v.getElementsByClassName("confirm")[0];
                let cancelbutton = v.cancelbutton = v.getElementsByClassName("cancel")[0];
                let confirm = v.confirm = () => {
                    v.doclose();
                };
                let cancel = v.cancel = () => {
                    v.doclose();
                };
                if (confirmbutton instanceof HTMLButtonElement)
                    confirmbutton.addEventListener("click", confirm);
                if (cancelbutton instanceof HTMLButtonElement)
                    cancelbutton.addEventListener("click", cancel);
                let nameinput = v.nameinput = v.getElementsByClassName("collectionname")[0];
                let descinput = v.descinput = v.getElementsByClassName("collectiondesc")[0];
                let doconfirm = v.doconfirm = e => {
                    if (e.code != "Enter") return;
                    v.confirm();
                };
                v.addEventListener("keydown", doconfirm);
            },
            editcollection: () => {
                let confirmbutton = v.confirmbutton = v.getElementsByClassName("confirm")[0];
                let cancelbutton = v.cancelbutton = v.getElementsByClassName("cancel")[0];
                let confirm = v.confirm = () => {
                    v.doclose();
                    let collection = this.getCollection(v.id);
                    if (collection instanceof Collection) {
                        if (nameinput instanceof HTMLInputElement)
                            collection.name = nameinput.value;
                        if (descinput instanceof HTMLTextAreaElement)
                            collection.desc = descinput.value;
                        this.refreshPages();
                    }
                };
                let cancel = v.cancel = () => {
                    v.doclose();
                };
                if (confirmbutton instanceof HTMLButtonElement)
                    confirmbutton.addEventListener("click", confirm);
                if (cancelbutton instanceof HTMLButtonElement)
                    cancelbutton.addEventListener("click", cancel);
                let nameinput = v.nameinput = v.getElementsByClassName("collectionname")[0];
                let descinput = v.descinput = v.getElementsByClassName("collectiondesc")[0];
                let doconfirm = v.doconfirm = e => {
                    if (e.code != "Enter") return;
                    v.confirm();
                };
                v.addEventListener("keydown", doconfirm);
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    unhookPopupItem(k, v) {
        if (!(v instanceof HTMLDivElement)) return;
        v.removeEventListener("mousedown", v.stopclose);
        delete v.stopclose;
        let close = v.close;
        delete v.close;
        if (close instanceof HTMLButtonElement)
            close.removeEventListener("click", v.doclose);
        delete v.doclose;
        let hookfs = {
            createcollection: () => {
                let confirmbutton = v.confirmbutton;
                delete v.confirmbutton;
                let cancelbutton = v.cancelbutton;
                delete v.cancelbutton;
                if (confirmbutton instanceof HTMLButtonElement)
                    confirmbutton.removeEventListener("click", v.confirm);
                delete v.confirm;
                if (cancelbutton instanceof HTMLButtonElement)
                    cancelbutton.removeEventListener("click", v.cancel);
                delete v.cancel;
                delete v.nameinput;
                delete v.descinput;
                v.removeEventListener("keydown", v.doconfirm);
                delete v.doconfirm;
            },
            editcollection: () => {
                let confirmbutton = v.confirmbutton;
                delete v.confirmbutton;
                let cancelbutton = v.cancelbutton;
                delete v.cancelbutton;
                if (confirmbutton instanceof HTMLButtonElement)
                    confirmbutton.removeEventListener("click", v.confirm);
                delete v.confirm;
                if (cancelbutton instanceof HTMLButtonElement)
                    cancelbutton.removeEventListener("click", v.cancel);
                delete v.cancel;
                delete v.nameinput;
                delete v.descinput;
                v.removeEventListener("keydown", v.doconfirm);
                delete v.doconfirm;
            },
        };
        if (typeof(hookfs[k]) == "function") hookfs[k]();
    }
    refreshPopups() {
        if (!this.hasPopup()) return;
        if (this.popupName == null) {
            this.popup.classList.remove("open");
            return;
        }
        this.popup.classList.add("open");
        this.popupItems.forEach(k => {
            let popup = this.getPopupItem(k);
            if (k == this.popupName) popup.classList.add("this");
            else popup.classList.remove("this");
        });
    }

    get notifications() { return this.#notifications; }
    set notifications(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.notifications == v) return;
        this.#notificationViews.forEach(view => view.unhook());
        this.#notifications = v;
        this.#notificationViews.forEach(view => view.hook());
    }
    hasNotifications() { return this.notifications instanceof HTMLDivElement; }
    get notificationViews() { return [...this.#notificationViews]; }
    set notificationViews(v) {
        v = Array.isArray(v) ? Array.from(v) : [];
        v = v.filter(view => view instanceof Notification);
        v = Array.from(new Set(v));
        this.#notificationViews = v;
    }
    addNotification(v) {
        if (!(v instanceof Notification)) return;
        if (this.hasNotification(v)) return;
        this.#notificationViews.push(v);
        v.app = this;
    }
    remNotification(v) {
        if (!(v instanceof Notification)) return;
        if (!this.hasNotification(v)) return;
        this.#notificationViews.splice(this.#notificationViews.indexOf(v), 1);
        v.app = null;
    }
    fadeNotification(v) {
        if (!(v instanceof Notification)) return;
        if (!this.hasNotification(v)) return;
        v.fade(() => this.remNotification(v));
    }
    hasNotification(v) {
        if (!(v instanceof Notification)) return;
        return this.#notificationViews.includes(v) && v.app == this;
    }
    getNotification(i) {
        i = (typeof(i) == "number") ? Math.round(i) : i;
        if (Number.isNaN(i) || !Number.isFinite(i) || i < 0 || i >= this.#notificationViews.length) return null;
        return this.#notificationViews[i];
    }
    clearNotifications() {
        this.#notificationViews.forEach(view => this.remNotification(view));
    }

    get loading() { return this.#loading; }
    set loading(v) {
        v = (v instanceof HTMLDivElement) ? v : null;
        if (this.loading == v) return;
        this.#loading = v;
        this.openLoading();
    }
    hasLoading() { return this.loading instanceof HTMLDivElement; }
    isLoadingOpen() {
        if (!this.hasLoading()) return false;
        return !this.loading.classList.contains("close");
    }
    isLoadingClose() {
        if (!this.hasLoading()) return false;
        return this.loading.classList.contains("close");
    }
    openLoading() {
        if (!this.hasLoading()) return;
        this.loading.classList.remove("close");
    }
    closeLoading() {
        if (!this.hasLoading()) return;
        this.loading.classList.add("close");
    }

    start1() {
        const refresh = () => {
            Array.from(document.getElementsByClassName("icon")).forEach(icon => {
                if (!(icon instanceof HTMLDivElement)) return;
                if (icon.innerHTML != "") return;
                icon.innerHTML = "<div></div>";
            });
            Array.from(document.getElementsByClassName("dropdown")).forEach(dropdown => {
                if (!(dropdown instanceof HTMLDivElement)) return;
                if (dropdown.innerHTML != "") return;
                let olist = eval(dropdown.getAttribute("options"));
                olist = Array.isArray(olist) ? Array.from(olist) : [];
                olist = olist.map(v => {
                    if (typeof(v) == "string") return { k: v, display: v };
                    if (typeof(v) == "object" && v != null) return { k: String(v.k), display: String(v.display) };
                    return { k: "?", v: "?" };
                });
                let options = {};
                olist.forEach(o => {
                    options[o.k] = o.display;
                });
                let canempty = !!eval(dropdown.getAttribute("canempty"));
                let current = dropdown.hasAttribute("current") ? dropdown.getAttribute("current") : null;
                if (!(current in options)) current = null;
                let placeholder = dropdown.hasAttribute("placeholder") ? dropdown.getAttribute("placeholder") : "";
                let displayelem = dropdown.display = document.createElement("button");
                dropdown.appendChild(displayelem);
                displayelem.classList.add("dropdowndisplay");
                displayelem.addEventListener("click", e => {
                    e.stopPropagation();
                    if (dropdown.isOpen()) dropdown.close();
                    else dropdown.open();
                });
                let dropdownelem = dropdown.dropdown = document.createElement("div");
                dropdown.appendChild(dropdownelem);
                dropdownelem.classList.add("dropdowndropdown");
                let optionelems = {};
                dropdown.options = {};
                for (let o in options) {
                    let elem = document.createElement("button");
                    optionelems[o] = dropdown.options[o] = elem;
                    dropdownelem.appendChild(elem);
                    elem.classList.add("dropdownitem");
                    elem.textContent = options[o];
                    elem.addEventListener("click", e => {
                        e.stopPropagation();
                        if (canempty && dropdown.getOption() == o) dropdown.setOption(null);
                        else dropdown.setOption(o);
                    });
                }
                dropdown.refresh = () => {
                    for (let o2 in optionelems) {
                        let elem = optionelems[o2];
                        if (o2 == current) elem.classList.add("this");
                        else elem.classList.remove("this");
                    }
                    displayelem.textContent = (current in options) ? options[current] : placeholder;
                    if (current in options) displayelem.classList.add("has");
                    else displayelem.classList.remove("has");
                };
                const clicktoclose = e => {
                    if (e.target == displayelem) return;
                    for (let o in optionelems)
                        if (e.target == optionelems[o]) return;
                    e.stopPropagation();
                    dropdown.close();
                };
                dropdown.open = () => {
                    if (dropdown.isOpen()) return;
                    dropdown.classList.add("open");
                    document.addEventListener("mousedown", clicktoclose);
                };
                dropdown.close = () => {
                    if (dropdown.isClose()) return;
                    dropdown.classList.remove("open");
                    document.removeEventListener("mousedown", clicktoclose);
                };
                dropdown.isOpen = () => dropdown.classList.contains("open");
                dropdown.isClose = () => !dropdown.isOpen();
                dropdown.getOption = () => current;
                dropdown.setOption = o => {
                    o = String(o);
                    o = (o in options) ? o : null;
                    if (current == o) return;
                    current = o;
                    dropdown.refresh();
                    if (dropdown.onSetOption) dropdown.onSetOption();
                    this.refreshPages();
                };
                dropdown.getOptionAble = o => {
                    o = String(o);
                    if (!(o in options)) return false;
                    return !optionelems[o].disabled;
                };
                dropdown.getOptionDisable = o => {
                    o = String(o);
                    if (!(o in options)) return false;
                    return optionelems[o].disabled;
                };
                dropdown.setOptionAble = (o, v) => {
                    o = String(o);
                    if (!(o in options)) return false;
                    optionelems[o].disabled = !v;
                };
                dropdown.setOptionDisable = (o, v) => {
                    o = String(o);
                    if (!(o in options)) return false;
                    optionelems[o].disabled = !!v;
                };
                dropdown.enableOption = o => dropdown.setOptionAble(o, true);
                dropdown.disableOption = o => dropdown.setOptionDisable(o, true);
                if (!canempty && !(current in options))
                    current = Object.keys(options)[0];
                dropdown.refresh();
            });
        };
        refresh();
        setInterval(() => refresh(), 1000);
        // new MutationObserver(refresh).observe(document.body, { childList: true, subtree: true });

        document.documentElement.style.setProperty("--menuleft", API.isElectron() ? "75px" : "0px");

        this.dynamicStyle = document.getElementById("dynamicstyle");
        this.searchBar = document.getElementById("menusearchbar");
        this.searchButton = document.getElementById("menusearchbutton");
        this.searchClear = document.getElementById("menusearchclear");
        this.searchResults = document.getElementById("menusearchresults");
        this.wifiStatus = document.getElementById("wifistatus");
        this.collapseToggle = document.getElementById("collapsetoggle");
        this.side = document.getElementById("side");
        this.addSideButton("home", document.getElementById("sidehome"));
        this.addSideButton("library", document.getElementById("sidelibrary"));
        this.addSideButton("create", document.getElementById("sidecreate"));
        this.addSideButton("all", document.getElementById("sideall"));
        this.addSideButton("favorites", document.getElementById("sidefavorites"));
        this.addSideButton("settings", document.getElementById("sidesettings"));
        this.sideCollections = document.getElementById("sidecollections");
        this.pages = document.getElementById("pages");
        this.addPageItem("home", document.getElementById("homepage"));
        this.addPageItem("library", document.getElementById("librarypage"));
        this.addPageItem("collection", document.getElementById("collectionpage"));
        this.addPageItem("settings", document.getElementById("settingspage"));
        this.settingAppHue = document.getElementById("apphuesetting");
        this.settingAppTint = document.getElementById("apptintsetting");
        this.settingAppTheme = document.getElementById("appthemesetting");
        this.bottom = document.getElementById("bottom");
        this.popup = document.getElementById("popupbox");
        this.addPopupItem("createcollection", document.getElementById("createcollectionpopup"));
        this.addPopupItem("editcollection", document.getElementById("editcollectionpopup"));
        this.notifications = document.getElementById("notificationsbox");

        this.loading = document.getElementById("loading");

        this.defaultHue = 210;
        this.defaultTint = 0.2;
        this.defaultTheme = [0, 128, 255];
        this.hue = this.defaultHue;
        this.tint = this.defaultTint;
        this.theme = this.defaultTheme;
        this.addSubTheme("r", [255, 0, 85]);
        this.addSubTheme("o", [255, 85, 0]);
        this.addSubTheme("y", [255, 213, 0]);
        this.addSubTheme("g", [0, 255, 85]);
        this.addSubTheme("c", [0, 213, 255]);
        this.addSubTheme("b", [0, 128, 255]);
        this.addSubTheme("p", [144, 0, 255]);
        this.addSubTheme("m", [255, 0, 153]);

        this.start2();

        let downloads = {};
        API.addGlobalDownloadCallback((url, event, data) => {
            let eventfs = {
                start: () => {
                    if (url in downloads) this.remNotification(downloads[url].notif);
                    downloads[url] = {
                        notif: new ProgressNotification("Downloading "+url, "Starting"),
                        bps: 0, bpssum: 0, bpstime: 0,
                    };
                    let cancel = downloads[url].cancel = document.createElement("button");
                    downloads[url].notif.options.appendChild(cancel);
                    cancel.classList.add("item");
                    cancel.textContent = "Cancel";
                    cancel.disabled = false;
                    cancel.addEventListener("click", e => {
                        API.cancelDownload(url);
                    });
                    downloads[url].notif.iconImg = "download";
                    downloads[url].notif.iconColor = "var(--vc)";
                    this.addNotification(downloads[url].notif);
                },
                progress: () => {
                    if (!(url in downloads)) eventfs.start();
                    downloads[url].bpssum += data.curlen;
                    if (getTime() - downloads[url].bpstime > 1000) {
                        downloads[url].bps = downloads[url].bpssum;
                        downloads[url].bpssum = 0;
                        downloads[url].bpstime = getTime();
                    }
                    let progressMBDone = (Math.round(data.donelen/100000)/10)+" MB / "+(Math.round(data.totallen/100000)/10)+" MB";
                    let progressMBps = (Math.round(downloads[url].bps/100000)/10)+" MB/s";
                    let subtitle = downloads[url].notif.subtitle;
                    subtitle.innerHTML = "";
                    subtitle.style.alignSelf = "stretch";
                    let first = document.createElement("span");
                    subtitle.appendChild(first);
                    first.textContent = progressMBDone;
                    let second = document.createElement("span");
                    subtitle.appendChild(second);
                    second.style.float = "right";
                    second.textContent = progressMBps;
                    downloads[url].notif.progressInfo = (Math.round(data.progress*1000)/10)+"%";
                    downloads[url].notif.progress = data.progress;
                },
                finish: () => {
                    if (!(url in downloads)) eventfs.start();
                    downloads[url].cancel.disabled = true;
                    let code = data.code;
                    if (code.type == "success") {
                        downloads[url].notif.iconImg = "success";
                        downloads[url].notif.iconColor = "var(--sg)";
                        downloads[url].notif.progressInfo = "Finished";
                    } else if (code.type == "cancel") {
                        downloads[url].notif.iconImg = "error";
                        downloads[url].notif.iconColor = "var(--sy)";
                        downloads[url].notif.progressInfo = "Cancelled";
                    } else {
                        let error = "?";
                        if (code.planned) {
                            let errors = {
                                alreadydownloading: "Already Downloading",
                                ytdlerr: "Error with YTDL : "+code.info,
                                ffmpegerr: "Error with FFMPEG : "+code.info,
                            };
                            if (code.err in errors) error = errors[code.err];
                            else error = code.err;
                        } else {
                            error = code.err;
                        }
                        downloads[url].notif.iconImg = "error";
                        downloads[url].notif.iconColor = "var(--sr)";
                        downloads[url].notif.progressInfo = error;
                    }
                    downloads[url].notif.subtitleValue = "";
                    downloads[url].notif.startCountdown();
                    this.addNotification(downloads[url].notif);
                    delete downloads[url];
                },
            };
            if (typeof(eventfs[event]) == "function") eventfs[event]();
        });
    }
    start2() {
        this.start2a();
    }
    start2a() {
        fetch("./data/songs.json")
            .catch(e => {
                console.log("fetch err", e);
            })
            .then(resp => resp.json())
            .catch(e => {
                console.log("json err", e);
            })
            .then(data => {
                if (!(typeof(data) == "object" && data != null)) data = {};
                this.clearSongs();
                for (let id in data) {
                    let songdata = data[id];
                    if (!(typeof(songdata) == "object" && songdata != null)) continue;
                    this.addSong(new Song(id, songdata.name, songdata.authors, songdata.tags));
                }
                this.start2b();
            })
            .catch(e => {
                console.log("prog err", e);
            });
    }
    start2b() {
        fetch("./data/collections.json")
            .catch(e => {
                console.log("fetch err", e);
            })
            .then(resp => resp.json())
            .catch(e => {
                console.log("json err", e);
            })
            .then(data => {
                if (!(typeof(data) == "object" && data != null)) data = {};
                this.clearCollections();
                for (let id in data) {
                    let collectiondata = data[id];
                    if (!(typeof(collectiondata) == "object" && collectiondata != null)) continue;
                    this.addCollection(new Collection(id, collectiondata.name, collectiondata.desc, collectiondata.songs, collectiondata.created));
                }
                this.remCollection("*all");
                // this.addCollection(new Collection("*all", "All Songs", "An auto-generated playlist of all your collected songs", this.songs));
                this.generateCoreCollections();
                // if (!this.hasCollection("*fav")) this.addCollection(new Collection("*fav", null, null, []));
                // let fav = this.getCollection("*fav");
                // fav.name = "Favorites";
                // fav.desc = "Your collection of favorite songs";
                this.refreshCollections();
                this.start2c();
            })
            .catch(e => {
                console.log("prog err", e);
            });
    }
    start2c() {
        fetch("./data/collections-meta.json")
            .catch(e => {
                console.log("fetch err", e);
            })
            .then(resp => resp.json())
            .catch(e => {
                console.log("json err", e);
            })
            .then(data => {
                if (!(typeof(data) == "object" && data != null)) data = {};
                this.refreshCollections();
                this.start3();
            })
            .catch(e => {
                console.log("prog err", e);
            });
    }
    start3() {
        setTimeout(() => {
            this.closeLoading();

            this.pageName = "home";

            window.addEventListener("online", e => this.periodicCheckWifi());
            window.addEventListener("offline", e => this.periodicCheckWifi());
            setInterval(() => {
                this.periodicCheckWifi();
            }, 5000);
            this.periodicCheckWifi();

            const refresh = () => {
                if (this.hasAudio() && this.hasAudioSong());
                else {
                    let prevsong = this.audioSong;
                    this.audioSong = null;
                    let nextsong = null;
                    if (this.songLoopState == 2) {
                        nextsong = prevsong;
                    } else if (this.hasAudioCollection()) {
                        if (!this.hasAudioCollectionNext()) {
                            let allsongs = this.getSongsFromCollection(this.audioCollection);
                            let songs = allsongs.filter(id => !this.hasSongInAudioCollectionPlayed(id));
                            if (songs.length > 0) {
                                if (this.songShuffleState) this.audioCollectionNext = songs[Math.floor(Math.random()*songs.length)];
                                else this.audioCollectionNext = allsongs[allsongs.indexOf(prevsong)+1];
                            }
                        }
                        if (this.hasAudioCollectionNext()) {
                            nextsong = this.audioCollectionNext;
                            this.audioCollectionNext = null;
                        }
                    } else nextsong = this.popAudioSongFromQueue();
                    this.audioSong = nextsong;
                    this.addSongToAudioCollectionPlayed(nextsong);
                    if (!this.hasAudioSong()) {
                        this.clearAudioCollectionPlayed();
                        if (this.songLoopState == 1);
                        else this.audioCollection = null;
                    }
                }
                if (this.hasAudio() && this.hasAudioSong()) {
                    this.openBottom();
                    this.refreshBottom();
                } else this.closeBottom();
                // window.requestAnimationFrame(refresh);
            };
            // window.requestAnimationFrame(refresh);
            setInterval(refresh, (1/60)*1000);
        }, 500);
    }

    periodicCheckWifi() {
        const r = new XMLHttpRequest();
        r.addEventListener("load", e => { this.hasWifi = e.target.status >= 200 && e.target.status < 300; });
        r.addEventListener("error", e => { this.hasWifi = false; });
        r.open("GET", "http://www.google.com");
        r.send();
    }
}
