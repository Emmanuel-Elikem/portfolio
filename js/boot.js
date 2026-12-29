import { startPortrait, whenPortraitReady, flushPortrait } from "./portrait.js?v=ready";
import { startTableball } from "./tableball.js?v=pads";
import { mountGlass } from "./glass.js?v=onerim";

const canvas = document.getElementById("loader-tableball");
const game = startTableball(canvas, { line1: "AS I BUILD", line2: "I CREATE" });
game.play();

let portraitStarted = false;
try {
  startPortrait();
  portraitStarted = true;
} catch (error) {}

const loader = document.getElementById("loader");
if (loader) mountGlass(loader);

window.__portfolioBoot = {
  game,
  portraitStarted,
  async whenReady() {
    if (!portraitStarted) return;
    await whenPortraitReady();
    flushPortrait();
  },
};
