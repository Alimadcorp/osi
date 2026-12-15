const $ = (e) => document.getElementById(e);
const q = (e) => document.querySelectorAll(e);
const iG = (e) => localStorage.getItem(e);
const iS = (e, v) => localStorage.setItem(e, v);
const delay = (e) => new Promise(r => setTimeout(r, e));
const focus = () => new Promise(r => {
    let f = () => document.visibilityState == "visible" && document.hasFocus() && (onfocus = document.onvisibilitychange = null, r());
    f() || (onfocus = document.onvisibilitychange = f);
});
const dark = h => ((h = parseInt(h.replace('#', ''), 16)) >> 16) * .299 + (h >> 8 & 255) * .587 + (h & 255) * .114 < 128;
const hex2bin = h => h.replace(/[\da-f]{2}/gi, b => parseInt(b, 16).toString(2).padStart(8, 0));
const fmtSize = b => {
    if (b % 8) return `${b} bits`;
    let v = b / 8, i = 0, u = ["bytes", "KB", "MB", "GB", "TB"];
    while (v >= 1024 && i < u.length - 1) v /= 1024, i++;
    return `${+v.toFixed(2)} ${u[i]}`;
};
const cleanHex = s => String(s).replace(/[:\-\s]/g, "").toLowerCase();
const isHex = (s, len) => /^[0-9a-f]+$/.test(s) && (!len || s.length === len);
const getMacInfo = async mac => {
    try {
        const r = await fetch("https://api.alimad.co/mac/" + mac);
        const j = await r.json();
        if (j.success && j.found) { return j; }
    } catch (e) {
        return {
            found: false,
            success: false
        }
    }
}
const formatMac = d => d?.error ? `error: ${d.error.toLowerCase()}` : !d?.found ? "no registered manufacturer found for this mac address." : `registered to ${d.company} under oui prefix ${d.macPrefix}, updated ${d.updated}.`;
const checkMac = (id, mac) => {
    const p = $(id).querySelector("p");
    clearTimeout(p._d);
    p.style.color = "#555";
    typewrite(p, "looking up mac vendor...");
    p._d = setTimeout(async () => {
        const info = formatMac(await getMacInfo(cleanHex(mac)));
        if (cleanHex($(id).querySelector("input").value) === cleanHex(mac)) typewrite(p, info);
    }, 250);
};
const typewrite = (el, txt) => {
    cancelAnimationFrame(el._t);
    let dur = txt.length * 14, start = performance.now();
    const tick = now => {
        let t = Math.min((now - start) / dur, 1);
        el.textContent = txt.slice(0, Math.round((1 - Math.pow(1 - t, 3)) * txt.length));
        if (t < 1) el._t = requestAnimationFrame(tick);
    };
    el._t = requestAnimationFrame(tick);
};

// global constants
window.base_delay = 0//1500; // base delay per spawning item
window.word_delay = 0//50; // extra delay added per word

async function main() {
    // wait for browser to register frame
    await delay(20);
    $("loading").style.opacity = 0;
    const last_progress = parseInt(iG("l", "0"));

    // get all elements inside main and make them invis
    const p = [...$("main").children];
    for (let x of p) { x.style.opacity = 0; x.style.pointerEvents = "none"; }

    // now we parse the objects into different lines
    // so when the user answers, we continue with that specific line
    // a line spec starts after a qN
    // a line spans from aN.Y to the next aN.Y 
    // and we basically define for each q a function that returns a number when given the answer
    // and given that number Y for the question N, we continue with that line
    // till we hit the end of the section or we hit the next q where lines meet again
    let parsed = []; let current = "";
    for (let i = 0; i < p.length; i++) {
        const el = p[i];
        if (el.className === "default") {
            current = "default";
        } else if (el.id.length > 0 && !el.id.startsWith("b")) {
            current = el.id;
        }
        parsed.push({el, id: current});
    }

    // make main visible
    $("main").style.display = "block";

    // wait till loading fades out
    await new Promise(r => $("loading").addEventListener("transitionend", r, { once: true }));
    $("loading").style.display = "none";

    // one by one reveal the elements
    for (let i = 0; i < parsed.length; i++) {
        const r = await reveal(parsed[i].el);
        if (r) {
            // response to a question
            let qIdx = parseInt(parsed[i].id.replace(/^q/, ""));
            let aIdx = parseInt(r);
            // remove chain of unrelated answers
            for (let y = i + 1; y < parsed.length; y++) {
                if (parsed[y].id !== `a${qIdx}.${aIdx}`) { 
                    if (parsed[y].id == "default" || parsed[y].id.startsWith("q")) { break } 
                    parsed[y].el.style.display = "none"; 
                    parsed.splice(y, 1); 
                    y--; 
                }
            }
            console.log(r, parsed);
        }
    }
}

async function reveal(p) {
    let length = p.textContent.split(" ").length - 1; // amount of words
    let type = p.tagName;
    p.style.pointerEvents = "auto";
    p.style.opacity = 1;

    if (!["SPAN", "DIV"].includes(type)) {
        await delay(window.base_delay + length * window.word_delay);
        await focus(); // only continue when theres focus
    } else if (type === "DIV") {
        await new Promise(r => {
            const b = p.querySelector("button.submit");
            async function submit() {
                b.disabled = true;
                await delay(500); // random ahh suspense
                r();
            }
            b.addEventListener("click", submit);
        });
    } else {
        let a = await new Promise(r => {
            const i = p.querySelector("input");
            const b = p.querySelector("button");
            i.value = "";
            async function submit () {
                i.disabled = true;
                b.disabled = true;
                await delay(500); // random ahh suspense
                r(i.value);
            }
            p.querySelector("input").addEventListener("keydown", e => {
                if (e.key == 'Enter') { submit() }
            });
            p.querySelector("button").addEventListener("click", submit);
        });
        return a;
    }
}

async function vanish(p) {

}

function frame(dstMac, srcMac, payload = "") {
    const dst = cleanHex(dstMac), src = cleanHex(srcMac);
    if (!isHex(dst, 12)) return { field: "dmac", msg: "destination mac must be 12 hex characters (0-9, a-f), e.g., 00:1a:2b:3c:4d:5e." };
    if (!isHex(src, 12)) return { field: "smac", msg: "source mac must be 12 hex characters (0-9, a-f), e.g., 08:00:27:8e:75:11." };

    let payHex = /^0x/i.test(payload)
        ? cleanHex(payload.slice(2))
        : [...new TextEncoder().encode(payload)].map(b => b.toString(16).padStart(2, "0")).join("");

    if (payHex && !isHex(payHex)) return { field: "frame-msg", msg: "hex payload (starting with 0x) can only contain 0-9 and a-f." };
    if (payHex.length % 2) return { field: "frame-msg", msg: "hex of the message must have an even number of characters (2 per byte)." };
    if (payHex.length > 2984) return { field: "frame-msg", msg: `message is ${payHex.length / 2} bytes; maximum 802.3 llc+snap payload is 1492 bytes.` };

    const llcSnap = "aaaa030000000800"; // hardcoded
    const llcPayload = llcSnap + payHex;
    const dataLen = llcPayload.length / 2;
    const lenHex = dataLen.toString(16).padStart(4, "0");

    const rawPayLen = payHex.length / 2;
    const padBytes = Math.max(0, 46 - dataLen);
    const headerAndPayload = dst + src + lenHex + llcPayload + "00".repeat(padBytes);

    const crc32 = hex => { // quick crc calculator
        let crc = 0xffffffff;
        for (let i = 0; i < hex.length; i += 2) {
            crc ^= parseInt(hex.slice(i, i + 2), 16);
            for (let b = 0; b < 8; b++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        return (~crc >>> 0).toString(16).padStart(8, "0").match(/../g).reverse().join("");
    };

    const fcs = crc32(headerAndPayload);
    const binary = (headerAndPayload + fcs).replace(/[\da-f]{2}/gi, b => parseInt(b, 16).toString(2).padStart(8, 0));

    return {
        binary,
        parts: [
            { name: "destination mac", length: 48, color: "#e63946", desc: `recipient computer's mac address` },
            { name: "source mac", length: 48, color: "#457b9d", desc: `sender computer's mac address` },
            { name: "length", length: 16, color: "#2a9d8f", desc: `message is ${dataLen} bytes (including llc and snap header)` },
            { name: "llc header", length: 24, color: "#f4a261", desc: `it is 0xaaaa03 which means that a snap extension header follows` },
            { name: "snap oui", length: 24, color: "#e76f51", desc: `0x000000 indicates standard ethernet protocol ids follow` },
            { name: "protocol id", length: 16, color: "#2a9d8f", desc: `0x0800 indicates we are using ipv4` },
            ...(rawPayLen > 0 ? [{ name: "payload", length: rawPayLen * 8, color: "#e9c46a", desc: null }] : []),
            ...(padBytes > 0 ? [{ name: "padding", length: padBytes * 8, color: "#333333" }] : []),
            { name: "crc-32 frame checksum", length: 32, color: "#9b5de5", desc: `0x${fcs}` }
        ]
    };
}

const [sIn, dIn, mIn] = ["smac", "dmac", "frame-msg"].map(id => $(id).querySelector("input"));
[sIn.value, dIn.value, mIn.value] = ["08:00:27:8e:75:11", "00:1a:2b:3c:4d:5e", "hi!"];
let lastSrc, lastDst;

const updateFrame = () => {
    const res = frame(dIn.value, sIn.value, mIn.value);
    q(".play p").forEach(p => {
        if (p.parentElement.id === res.field || (!res.field && p.parentElement.id === "frame-msg")) {
            cancelAnimationFrame(p._t); clearTimeout(p._d); p.textContent = "";
        }
    });
    if (res.msg) {
        const p = $(res.field).querySelector("p");
        cancelAnimationFrame(p._t); clearTimeout(p._d);
        p.style.color = "#d62828";
        p.textContent = res.msg;
        if (res.field === "smac") lastSrc = null;
        if (res.field === "dmac") lastDst = null;
        return;
    }
    renderBinary($("b1"), res.binary, "ieee 802.3 frame", res.parts);
    if (cleanHex(sIn.value) !== lastSrc) checkMac("smac", lastSrc = cleanHex(sIn.value));
    if (cleanHex(dIn.value) !== lastDst) checkMac("dmac", lastDst = cleanHex(dIn.value));
};
[sIn, dIn, mIn].forEach(el => el.addEventListener("input", updateFrame));
updateFrame();

// parts will be an array of objects that go like:
// { name: string, length: int, color: string } where length is in bits
// if name is null, that part is unlabeled
const parts = frame("00:1a:2b:3c:4d:5e", "08:00:27:8e:75:11", "0800", "Hi!");
if (typeof parts === "string") {
    console.error("Frame error:", parts);
} else {
    renderBinary($("b1"), parts.binary, "ethernet II frame", parts.parts);
}

function renderBinary(oel, b, desc, parts = []) {
    el = oel.children[0];
    const cleanB = b.replace(/\s+/g, "");
    const existing = el.querySelectorAll(".bit");
    const reuse = existing.length === cleanB.length;
    if (!reuse) el.innerHTML = "";

    let partIdx = 0, rem = parts[0]?.length || 0, group;
    for (let i = 0; i < cleanB.length; i++) {
        if (!reuse && i % 8 === 0) {
            group = document.createElement("div");
            group.style.cssText = "display:grid;grid-template-columns:repeat(8,14px)";
            el.appendChild(group);
        }
        while (partIdx < parts.length && rem <= 0) rem = parts[++partIdx]?.length || 0;
        const part = parts[partIdx], bit = cleanB[i];
        const c = part?.color || (bit === "0" ? "#222222" : "#dddddd");
        const t = !dark(c) ? "#000000" : "#dddddd";

        const cell = reuse ? existing[i] : document.createElement("div");
        const changed = reuse && cell.textContent !== bit;
        cell.className = "bit";
        if (part?.name) cell.dataset.p = partIdx; else delete cell.dataset.p;
        cell.style.background = c;
        cell.style.color = t;
        cell.textContent = bit;
        if (changed) {
            void cell.offsetWidth;
            cell.classList.add("flash");
        }
        if (!reuse) group.appendChild(cell);
        rem--;
    }

    const description = oel.querySelector(":scope > p") || oel.insertBefore(document.createElement("p"), oel.querySelector("button"));
    desc = desc + " | ";
    description.textContent = desc + "hover to view details";
    description.style.color = "#000c";
    description.style.fontWeight = 600;
    const uD = e => description.innerHTML = desc + e;
    let hT, tI, curP;

    el.onmouseover = el.onmouseout = e => {
        const p = e.target.dataset.p;
        if (!p) return;
        const x = parts[p];
        const cells = [...el.querySelectorAll(`[data-p="${p}"]`)];
        const on = e.type === "mouseover";
        if (!on) {
            if (e.relatedTarget?.dataset?.p === p) return; // ignore moving between bits in same part
            clearTimeout(hT); clearInterval(tI); curP = null;
            cells.forEach(n => { n.style.boxShadow = ""; n.style.filter = ""; });
            uD("hover to view details");
            return;
        }
        if (curP !== p) {
            curP = p;
            clearTimeout(hT); cancelAnimationFrame(tI);
            const base = `${x.name} (${fmtSize(x.length)})`;
            uD(base);
            if (x.desc) {
                hT = setTimeout(() => {
                    let extra = ` | ${x.desc}`, dur = extra.length * 14, start = performance.now();
                    const tick = now => {
                        let t = Math.min((now - start) / dur, 1);
                        let ease = 1 - Math.pow(1 - t, 3); // reverse cubic (ease-out)
                        uD(base + extra.slice(0, Math.round(ease * extra.length)));
                        if (t < 1) tI = requestAnimationFrame(tick);
                    };
                    tI = requestAnimationFrame(tick);
                }, 700);
            }
        }
        const rects = cells.map(n => n.getBoundingClientRect());
        const key = (x, y) => `${Math.round(x)},${Math.round(y)}`;
        const occupied = new Set(rects.map(r => key(r.left, r.top)));
        cells.forEach((n, i) => {
            const r = rects[i], w = r.width, h = r.height;
            const shadows = [];
            // draw shadows on every side to create a outline
            if (!occupied.has(key(r.left, r.top - h))) shadows.push("inset 0 2px 0px #000");
            if (!occupied.has(key(r.left, r.top + h))) shadows.push("inset 0 -2px 0px #000");
            if (!occupied.has(key(r.left - w, r.top))) shadows.push("inset 2px 0 0 #000");
            if (!occupied.has(key(r.left + w, r.top))) shadows.push("inset -2px 0 0 #000");

            n.style.boxShadow = shadows.join(",");
            n.style.filter = "brightness(1.4)";
        });
    };
}

document.addEventListener("DOMContentLoaded", main);
