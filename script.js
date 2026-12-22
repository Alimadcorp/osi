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
const isLocalhost = () => ["localhost", "127.0.0.1", "[::1]", ""].includes(window.location.hostname);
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
window.base_delay = 1100; // base delay per spawning item
window.word_delay = 240; // extra delay added per word

async function main() {
    // if (isLocalhost()) { window.base_delay = window.word_delay = 0; }
    await delay(20);
    $("loading").style.opacity = 0;

    const sections = [...q("#main > section")];
    sections.forEach(sec => {
        sec.style.display = "none";
        [...sec.children].forEach(el => {
            el.style.opacity = 0;
            el.style.pointerEvents = "none";
        });
    });

    // make main visible
    $("main").style.display = "block";

    // wait till loading fades out
    await new Promise(r => $("loading").addEventListener("transitionend", r, { once: true }));
    $("loading").style.display = "none";

    // run each section in order
    for (let s = 0; s < sections.length; s++) {
        await runSection(sections[s]);
        if (s < sections.length - 1) {
            await vanish(sections[s]);
            window.scrollTo({ top: 0, behavior: "smooth" });
            await delay(250);
        }
    }

    // hook up replay button on last section
    const restart = $("restart");
    if (restart) {
        restart.onclick = () => {
            iS("l", "0");
            window.location.reload();
        };
    }
}

async function runSection(section) {
    section.style.display = "block";
    await delay(20); // let browser register display:block before animating opacity

    const p = [...section.children];
    let parsed = [];
    let current = "";
    let skipped = false;

    for (let i = 0; i < p.length; i++) {
        const el = p[i];
        if (el.classList.contains("default")) {
            current = "default";
        } else if (el.id && el.id.length > 0 && !el.id.startsWith("b") && el.id !== "restart") {
            current = el.id;
        }
        parsed.push({ el, id: current });
    }

    const skipBtn = section.querySelector(".skip-to-widget");
    if (skipBtn) {
        skipBtn.onclick = () => {
            if (skipped) return;
            skipped = true;
            skipBtn.disabled = true;
            section.querySelectorAll("*").forEach(n => {
                n.style.opacity = 1;
                n.style.pointerEvents = "auto";
            });
            const widget = section.querySelector("[data-step]");
            if (widget) {
                if (!widget.classList.contains("widget")) buildStep(widget);
                widget.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        };
    }

    for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        // if skipped, fast-forward until we hit the widget so we don't double-build or re-wait
        if (skipped && !item.el.dataset.step) continue;

        if (item.el.id === "restart") {
            item.el.style.pointerEvents = "auto";
            item.el.style.opacity = 1;
            continue;
        }

        const r = await reveal(item.el);
        if (r !== undefined) {
            let qIdx = parseInt(item.id.replace(/^q/, ""));
            if (!isNaN(qIdx) && questions[qIdx]) {
                let aIdx = questions[qIdx](r);
                for (let y = i + 1; y < parsed.length; y++) {
                    if (parsed[y].id !== `a${qIdx}.${aIdx}`) {
                        if (parsed[y].id === "default" || parsed[y].id.startsWith("q")) { break; }
                        parsed[y].el.style.display = "none";
                        parsed.splice(y, 1);
                        y--;
                    }
                }
            }
        }
    }
}

async function reveal(p) {
    let length = p.textContent.split(" ").length - 1;
    let type = p.tagName;
    p.style.pointerEvents = "auto";
    p.style.opacity = 1;

    if (type === "BUTTON" && p.classList.contains("next-sec")) {
        await new Promise(r => {
            async function submit() {
                p.disabled = true;
                await delay(300);
                r();
            }
            p.addEventListener("click", submit, { once: true });
        });
        return;
    }

    if (!["SPAN", "DIV"].includes(type)) {
        await delay(window.base_delay + length * window.word_delay);
        await focus();
    } else if (type === "DIV" && p.dataset.step) {
        if (!p.classList.contains("widget")) buildStep(p);
        await new Promise(r => {
            const b = p.querySelector("button.submit");
            async function submit() {
                b.disabled = true;
                await delay(400);
                r();
            }
            b.addEventListener("click", submit, { once: true });
        });
    } else if (type === "DIV") {
        await delay(0);
        await focus();
     } else {
        let a = await new Promise(r => {
            const i = p.querySelector("input");
            const b = p.querySelector("button");
            i.value = "";
            async function submit() {
                i.disabled = true;
                b.disabled = true;
                await delay(400);
                r(i.value);
            }
            i.addEventListener("keydown", e => {
                if (e.key === "Enter") submit();
            });
            b.addEventListener("click", submit);
        });
        return a;
    }
}

async function vanish(section) {
    const items = [...section.children].filter(el => el.style.display !== "none");
    for (let i = 0; i < items.length; i++) {
        items[i].classList.add("vanish");
        items[i].style.pointerEvents = "none";
        await delay(50);
    }
    // wait for the last item's transition to finish
    await delay(500);
    section.style.display = "none";
}

function renderBinary(oel, b, desc, parts = [], hex = null) {
    const key = `hex_${oel.id}`;
    if (hex === null) hex = iG(key) === "1";
    else iS(key, hex ? "1" : "0");

    el = oel.children[0];
    const cleanB = b.replace(/\s+/g, "");
    const step = hex ? 8 : 1;
    const data = hex
        ? (cleanB.match(/.{1,8}/g) || []).map(byte => parseInt(byte.padEnd(8, "0"), 2).toString(16).padStart(2, "0"))
        : cleanB;

    const existing = [...el.querySelectorAll(".bit, .byte")];
    const prevHex = el.dataset.hex === String(hex);
    const prevVals = prevHex ? existing.map(n => n.textContent) : null;
    const reuse = prevHex && existing.length === data.length;

    if (!reuse) { el.innerHTML = ""; el.dataset.hex = String(hex); }

    let partIdx = 0, rem = parts[0]?.length || 0, group;
    for (let i = 0; i < data.length; i++) {
        if (!reuse && i % 8 === 0) {
            group = document.createElement("div");
            group.style.cssText = `display:grid;grid-template-columns:repeat(8,${hex ? 22 : 14}px)`;
            el.appendChild(group);
        }
        while (partIdx < parts.length && rem <= 0) rem = parts[++partIdx]?.length || 0;
        const part = parts[partIdx], bit = data[i];
        const c = part?.color || (bit === "0" || bit === "00" ? "#222222" : "#dddddd");
        const t = !dark(c) ? "#000000" : "#dddddd";

        const cell = reuse ? existing[i] : document.createElement("div");
        const changed = prevVals !== null && (i >= prevVals.length || prevVals[i] !== bit);

        cell.className = hex ? "byte" : "bit";
        if (part?.name) cell.dataset.p = partIdx; else delete cell.dataset.p;
        cell.style.background = c;
        cell.style.color = t;
        cell.textContent = bit;

        if (!reuse) group.appendChild(cell);
        if (changed) {
            cell.classList.remove("flash");
            void cell.offsetWidth;
            cell.classList.add("flash");
        }
        rem -= step;
    }

    let sw = oel.querySelector(".mode-sw");
    if (!sw) {
        sw = document.createElement("button");
        sw.className = "mode-sw";
        oel.appendChild(sw);
    }
    sw.title = hex ? "switch to binary" : "switch to hex";
    sw.innerHTML = hex
        ? `<i class="fa-solid fa-0"></i><i class="fa-solid fa-1"></i>`
        : `<i class="fa-solid fa-hashtag"></i>`;
    sw.onclick = () => renderBinary(oel, b, desc, parts, !hex);

    const description = oel.querySelector(":scope > p") || oel.insertBefore(document.createElement("p"), oel.querySelector("button"));
    desc = desc.endsWith(" | ") ? desc : (desc + " | ");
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
            if (e.relatedTarget?.dataset?.p === p) return;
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
                        let ease = 1 - Math.pow(1 - t, 3);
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
            if (!occupied.has(key(r.left, r.top - h))) shadows.push("inset 0 2px 0px #000");
            if (!occupied.has(key(r.left, r.top + h))) shadows.push("inset 0 -2px 0px #000");
            if (!occupied.has(key(r.left - w, r.top))) shadows.push("inset 2px 0 0 #000");
            if (!occupied.has(key(r.left + w, r.top))) shadows.push("inset -2px 0 0 #000");

            n.style.boxShadow = shadows.join(",");
            n.style.filter = "brightness(1.4)";
        });
    };
}

const resolveHostIp = async domain => {
    const d = String(domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    if (!d) return { ok: false, error: "enter a domain name to resolve." };
    try {
        const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(d)}&type=A`, {
            headers: { accept: "application/dns-json" }
        });
        const j = await r.json();
        const ans = (j.Answer || []).find(a => a.type === 1 && a.data);
        if (ans) return { ok: true, ip: ans.data, ttl: ans.TTL };
        return { ok: false, error: `failed to resolve ${d} (no A record found, status ${j.Status ?? "err"}).` };
    } catch {
        return { ok: false, error: `failed to resolve ${d} (network or dns error).` };
    }
};

document.addEventListener("DOMContentLoaded", main);
