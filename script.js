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

getMacInfo("3c:46:45:90:67:2").then(e => console.log(e));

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
        } else if (el.id.length > 0) {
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

    if (type !== "SPAN") {
        await delay(window.base_delay + length * window.word_delay);
        await focus(); // only continue when theres focus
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

let packet = `
00 1a 2b 3c 4d 5e 08 00 27 8e 75 11 08 00 48 69
21 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 89 2b 67 e5
`;


// parts will be an array of objects that go like:
// { name: string, length: int, color: string } where length is in bits
// if name is null, that part is unlabeled
function frame(dstMac, srcMac, etherType = "0800", payload = "") {
    const dst = cleanHex(dstMac);
    const src = cleanHex(srcMac);
    const type = cleanHex(etherType);
    if (!isHex(dst, 12)) return "invalid destination mac";
    if (!isHex(src, 12)) return "invalid source mac";
    if (!isHex(type, 4)) return "invalid ethertype";
    let payHex = payload.startsWith("0x")
        ? cleanHex(payload.slice(2))
        : [...String(payload)].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");

    if (!isHex(payHex) || payHex.length % 2) return "invalid characters or odd payload length";
    if (payHex.length > 3000) return "payload exceeds 1500 bytes";

    // padding
    const rawPayLen = payHex.length / 2;
    const padBytes = Math.max(0, 46 - rawPayLen);
    const paddedPay = payHex + "00".repeat(padBytes);

    const headerAndPayload = dst + src + type + paddedPay;

    // crc calculation
    const crc32 = hex => {
        let crc = 0xffffffff;
        for (let i = 0; i < hex.length; i += 2) {
            crc ^= parseInt(hex.slice(i, i + 2), 16);
            for (let b = 0; b < 8; b++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        const fcs = (~crc >>> 0).toString(16).padStart(8, "0");
        return fcs.match(/../g).reverse().join("");
    };

    const fcs = crc32(headerAndPayload);
    const fullHex = headerAndPayload + fcs;
    const binary = fullHex.replace(/[\da-f]{2}/gi, b => parseInt(b, 16).toString(2).padStart(8, "0"));

    const parts = [
        { name: "destination MAC", length: 48, color: "#e63946", desc: `target's hardware address (${dstMac})` },
        { name: "source MAC", length: 48, color: "#457b9d", desc: `sender's hardware address (${srcMac})` },
        { name: "ether type", length: 16, color: "#2a9d8f", desc: `encapsulated protocol (0x${type.toUpperCase()})` },
        ...(rawPayLen > 0 ? [{ name: "payload", length: rawPayLen * 8, color: "#e9c46a", desc: `data payload (${rawPayLen} B)` }] : []),
        ...(padBytes > 0 ? [{ name: "padding", length: padBytes * 8, color: "#333333" }] : []),
        { name: "FCS", length: 32, color: "#9b5de5", desc: `CRC-32 frame checksum (0x${fcs.toUpperCase()})` }
    ];

    return { binary, parts };
}

const parts = frame("00:1a:2b:3c:4d:5e", "08:00:27:8e:75:11", "0800", "Hi!");

if (typeof parts === "string") {
    console.error("Frame error:", parts);
} else {
    renderBinary($("b1"), parts.binary, "ethernet II frame", parts.parts);
}

function renderBinary(oel, b, desc, parts = []) {
    el = oel.children[0];
    el.innerHTML = "";
    const bytes = b.replace(/\s+/g, "").match(/.{1,8}/g) || [];
    let partIdx = 0, rem = parts[0]?.length || 0;
    for (const byte of bytes) {
        const group = document.createElement("div");
        group.style.cssText = "display: grid; grid-template-columns: repeat(8, 14px);";
        
        for (const bit of byte) {
            while (partIdx < parts.length && rem <= 0) rem = parts[++partIdx]?.length || 0;
            const part = parts[partIdx];
            
            let c = part?.color || (bit == '0' ? '#222222' : '#dddddd');
            let t = !dark(c) ? '#000000' : '#dddddd';
            let attr = part?.name ? `data-p="${partIdx}"` : "";
            
            group.innerHTML += `<div class="bit" ${attr} style="background: ${c}; color: ${t}">${bit}</div>`;
            rem--;
        }
        el.appendChild(group);
    }
    const description = document.createElement("p");
    desc = desc + " | ";
    description.textContent = desc + "hover to view details";
    description.style.opacity = 0.8;
    description.style.fontWeight = 600;
    oel.appendChild(description);
    const uD = e => description.textContent = desc + e;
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
