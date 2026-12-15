const $ = (e) => document.getElementById(e);
const q = (e) => document.querySelectorAll(e);
const iG = (e) => localStorage.getItem(e);
const iS = (e, v) => localStorage.setItem(e, v);
const delay = (e) => new Promise(r => setTimeout(r, e));

// global constants
window.base_delay = 1500; // base delay per spawning item
window.word_delay = 50; // extra delay added per word

async function main() {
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
    let length = p.textContent.split(" ").length - 1; // amount of words
    let type = p.tagName;
    p.style.pointerEvents = "auto";
    p.style.opacity = 1;

    if (type !== "SPAN") {
        await delay(window.base_delay + length * window.word_delay);
    } else {
        let answer = await new Promise(r => {
            const i = p.querySelector("input");
            const b = p.querySelector("button");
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
    }
}

document.addEventListener("DOMContentLoaded", main);
