const $ = (e) => document.getElementById(e);
const q = (e) => document.querySelectorAll(e);
const iG = (e) => localStorage.getItem(e);
const iS = (e, v) => localStorage.setItem(e, v);
const delay = (e) => new Promise(r => setTimeout(r, e));

// hhee

async function main() {
    const last_progress = parseInt(iG("l"));

    // get all elements inside main
    const p = [...$("main").children];
    for (let x of p) {
        x.style.opacity = 0;
    }
    $("main").style.display = "inline";
    for (let i = 0; i < p.length; i++) {
        await delay(1000);
        p[i].style.opacity = 1;
    }
}

document.addEventListener("DOMContentLoaded", async () => { await main(); });
