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

renderBinary($("b1"), hex2bin(packet));

const parts = [

];

function renderBinary(el, b, parts) {
    el.innerHTML = "";
    const bytes = b.replace(/\s+/g, "").match(/.{1,8}/g) || [];

    for (const byte of bytes) {
        const group = document.createElement("div");
        group.style.cssText = "display: grid; grid-template-columns: repeat(8, 20px);";
        for (const bit of byte) {
            let c = parts ? parts.color : (bit == '0' ? '#222222' : '#dddddd');
            let t = !dark(c) ? '#000000' : '#dddddd';
            group.innerHTML += `<div class="bit" style="background: ${c}; color: ${t}">${bit}</div>`;
        }
        el.appendChild(group);
    }
}

document.addEventListener("DOMContentLoaded", main);
