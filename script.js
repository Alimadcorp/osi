const $ = (e) => document.getElementById(e);
const q = (e) => document.querySelectorAll(e);
const iG = (e) => localStorage.getItem(e);
const iS = (e, v) => localStorage.setItem(e, v);
const delay = (e) => new Promise(r => setTimeout(r, e));

// hhee

async function main() {
    const last_progress = parseInt(iG("l", "0"));

    // get all elements inside main and make them invis
    const p = [...$("main").children];
    for (let x of p) { x.style.opacity = 0; }
    // make main visible
    $("main").style.display = "block";

    // wait till browser registers the element's opacities
    await delay(20);

    // one by one reveal the elements
    for (let i = 0; i < p.length; i++) {
        await reveal(p[i]);
    }
}

async function reveal(p) {
    let length = p.textContent.split(" ").length + 1; // amount of words
    let type = p.tagName;
    p.style.opacity = 1;

    if (type != "span") {
        await delay(length * 500);
    } else {
        let answer = await new Promise(r => {
            const i = p.querySelector("input");
            const b = p.querySelector("button");
            function submit () {
                i.disabled = true;
                b.disabled = true;
                r(i.value);
            }
            p.querySelector("input").addEventListener("keydown", e => {
                if (e.key == 'Enter') { submit() }
            });
            p.querySelector("button").addEventListener("click", submit);
        });
    }
}



document.addEventListener("DOMContentLoaded", main);
