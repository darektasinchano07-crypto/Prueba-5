{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const hasGsap = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";
const still = !hasGsap || matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const count = SURGEONS.length;

/* ---------- Build from data ---------- */
const lineup = $(".lineup"), portraits = $(".portraits"), thumbs = $(".thumbs"), section = $(".surgeons");
SURGEONS.forEach((s, i) => {
  const fig = document.createElement("div");
  fig.className = "fig";
  fig.style.setProperty("--i", i);
  for (const layer of ["dark", "lit"]) {
    const img = new Image(800, 1000);
    img.className = layer; img.alt = ""; img.src = s.image;
    fig.append(img);
  }
  lineup.append(fig);

  if (i) {
    const img = new Image(800, 1000);
    img.alt = `Placeholder studio portrait of ${s.name}`; img.src = s.image; img.draggable = false;
    img.setAttribute("aria-hidden", "true");
    portraits.append(img);
  }

  const tab = document.createElement("button");
  tab.type = "button"; tab.id = `tab-${i}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "surgeon-panel");
  tab.setAttribute("aria-label", `${s.name}, ${s.area}`);
  const crop = document.createElement("span"), pic = new Image(800, 1000);
  pic.alt = ""; pic.src = s.image; pic.draggable = false; pic.style.height = "auto";
  crop.append(pic);
  tab.append(crop, s.area);
  tab.addEventListener("click", () => select(i));
  thumbs.append(tab);
});
const star = "M12 2.6l2.75 6.05 6.6.7-4.93 4.45 1.38 6.5L12 16.98 6.2 20.3l1.38-6.5L2.65 9.35l6.6-.7z";
$(".stars").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${star}"/><path class="f" d="${star}"/></svg>`.repeat(5);

const figs = $$(".fig"), lit = $$(".fig .lit"), shots = $$("img", portraits), tabs = $$("[role=tab]"), lights = $$(".lights i");
const items = $$("[data-item]"), fields = $$("[data-f]"), stars = $$(".stars .f"), bookBtn = $("#surgeon-book");

/* ---------- Choose your surgeon ---------- */
let cur = 0, tl;

function paint() {
  const s = SURGEONS[cur];
  fields.forEach(el => { el.textContent = s[el.dataset.f]; });
  bookBtn.textContent = `Book with ${s.name}`;
  $("#surgeon-panel").setAttribute("aria-labelledby", `tab-${cur}`);
  tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === cur); t.tabIndex = i === cur ? 0 : -1; });
  lights.forEach((l, i) => l.classList.toggle("on", i === cur));
  shots.forEach((m, i) => { m.classList.toggle("on", i === cur); m.toggleAttribute("aria-hidden", i !== cur); if (i !== cur) m.setAttribute("aria-hidden", "true"); });
}

function reveal() {
  tl?.kill();
  if (still) return;
  gsap.set(items, { opacity: 0, y: 10 });
  gsap.set(stars, { opacity: 0, scale: .4, transformOrigin: "50% 50%" });
  tl = gsap.timeline({ defaults: { ease: "power3.out" } })
    .to(items, { opacity: 1, y: 0, duration: .6, stagger: .09 }, .12)
    .to(stars, { opacity: 1, scale: 1, duration: .45, stagger: .13 }, .5);
}

function select(next, dir) {
  next = (next + count) % count;
  if (next === cur) return;
  dir ??= next > cur ? 1 : -1;
  cur = next;
  land();
  paint();
  reveal();
  if (!still) {
    // Starts from whatever is on screen, so quick changes never jump.
    shots.forEach((m, i) => {
      if (i === cur) {
        if (+gsap.getProperty(m, "opacity") < .05) gsap.set(m, { x: 28 * dir });
        gsap.to(m, { opacity: 1, x: 0, duration: .95, ease: "power2.out", overwrite: true });
      } else gsap.to(m, { opacity: 0, x: -14 * dir, duration: .55, ease: "power2.out", overwrite: true });
    });
  }
}

$$("[data-step]").forEach(b => b.addEventListener("click", () => select(cur + +b.dataset.step, +b.dataset.step)));

document.addEventListener("keydown", e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.("input,textarea,select")) return;
  const onTabs = thumbs.contains(e.target);
  const r = section.getBoundingClientRect(), mid = innerHeight / 2;
  if (!onTabs && !(r.top < mid && r.bottom > mid)) return;
  if (e.key === "ArrowRight") select(cur + 1, 1);
  else if (e.key === "ArrowLeft") select(cur - 1, -1);
  else if (onTabs && e.key === "Home") select(0);
  else if (onTabs && e.key === "End") select(count - 1);
  else return;
  e.preventDefault();
  if (onTabs) tabs[cur].focus({ preventScroll: true });
});

/* Swipe: the portrait follows the finger, a short flick is enough */
{
  let drag = null;
  const move = x => { portraits.style.transform = x ? `translateX(${x}px)` : ""; };
  const settle = () => {
    if (still) return move(0);
    gsap.to(portraits, { x: 0, duration: .5, ease: "power3.out", clearProps: "transform" });
  };
  portraits.addEventListener("pointerdown", e => {
    if (e.button || drag) return;
    if (!still) gsap.killTweensOf(portraits);
    drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp };
    portraits.setPointerCapture(e.pointerId);
  });
  portraits.addEventListener("pointermove", e => {
    if (drag?.id === e.pointerId) move((e.clientX - drag.x) * .45);
  });
  const end = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, v = Math.abs(dx) / Math.max(1, e.timeStamp - drag.t);
    drag = null;
    if (e.type === "pointerup" && (Math.abs(dx) > 56 || (Math.abs(dx) > 18 && v > .35))) select(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    settle();
  };
  portraits.addEventListener("pointerup", end);
  portraits.addEventListener("pointercancel", end);
}

/* ---------- Booking ---------- */
const chosen = $("#chosen");
function prefer(id) {
  const s = SURGEONS.find(x => x.id === id);
  if (!s) return;
  chosen.textContent = s.name;
  document.body.dataset.surgeon = id; // the form in section 7 reads this
}
bookBtn.addEventListener("click", () => prefer(SURGEONS[cur].id));

const bar = $(".bar");
new IntersectionObserver(([e]) => bar.classList.toggle("off", e.isIntersecting)).observe($("#hero-book"));

/* ---------- Hero light and the walk from line-up to stage ---------- */
let landed = true, forced = false, p = 0, paths = [];
const glow = $(".glow"), intro = $(".intro"), sweep = { c: .5 };

function land() { // a choice made mid-scroll puts the portrait on stage at once
  if (still || p >= 1) return;
  forced = true;
  drawScroll();
}

function drawLight() {
  const w = innerWidth;
  glow.style.transform = `translateX(${sweep.c * w}px)`;
  figs.forEach((f, i) => {
    const d = (paths[i]?.mid ?? .5) - sweep.c;
    const near = Math.exp(-d * d / .035);
    lit[i].style.opacity = i === cur ? Math.max(near, ramp(p, .05, .6)) : near;
  });
}

function measure() {
  figs.forEach(f => { f.style.transform = ""; });
  const to = portraits.getBoundingClientRect();
  paths = figs.map(f => {
    const r = f.getBoundingClientRect();
    return { x: to.left - r.left, y: to.top - r.top, s: to.width / r.width, mid: (r.left + r.width / 2) / innerWidth };
  });
}

function drawScroll() {
  if (p <= .02) forced = false;
  landed = forced || p >= 1;
  section.classList.toggle("waiting", !landed);
  const e = ramp(p, 0, 1), gone = ramp(p, .04, .5);
  figs.forEach((f, i) => {
    const t = paths[i];
    if (i === cur) {
      f.style.transform = `translate(${t.x * e}px,${t.y * p}px) scale(${1 + (t.s - 1) * e})`;
      f.style.opacity = 1;
      f.style.zIndex = p > .45 ? 9 : "";
      f.style.visibility = landed ? "hidden" : "";
    } else {
      f.style.transform = `translate(${(i - 1.5) * 9 * gone}vw,0)`;
      f.style.opacity = 1 - gone;
      f.style.zIndex = "";
      f.style.visibility = gone === 1 ? "hidden" : "";
    }
  });
  intro.style.opacity = landed ? 1 : ramp(p, .8, 1);
  drawLight();
}

paint();
if (still) {
  lit.forEach(l => { l.style.opacity = .9; });
} else {
  gsap.registerPlugin(ScrollTrigger);
  gsap.set(items, { opacity: 0 });
  gsap.set(stars, { opacity: 0 });
  measure();

  sweep.c = -.1;
  const light = gsap.timeline({ onUpdate: drawLight })
    .to(sweep, { c: .62, duration: 5, ease: "power2.out" })
    .to(sweep, { c: .12, duration: 9, ease: "sine.inOut", repeat: -1, yoyo: true });

  ScrollTrigger.create({
    trigger: ".hero", start: "top top", endTrigger: section, end: "top top",
    onRefreshInit: measure,
    onRefresh: s => { p = s.progress; drawScroll(); },
    onUpdate: s => { p = s.progress; drawScroll(); }
  });
  // Stop the light when the hero is off screen
  ScrollTrigger.create({ trigger: ".hero", start: "top bottom", end: "bottom top", onToggle: s => light.paused(!s.isActive) });
  ScrollTrigger.create({ trigger: ".panel .who", start: "top 92%", once: true, onEnter: () => { if (!tl) reveal(); } });

  gsap.from(".hero-copy > *", { y: 18, opacity: 0, duration: 1.1, stagger: .12, ease: "power3.out" });
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
}
