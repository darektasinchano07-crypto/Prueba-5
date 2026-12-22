{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const hasGsap = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";
const still = !hasGsap || matchMedia("(prefers-reduced-motion: reduce)").matches;
const count = SURGEONS.length;

/* ---------- Photos: a flat box carries the file name until the file exists ---------- */
function setPhoto(box, src) {
  box.classList.remove("missing");
  box.dataset.file = src.split("/").pop();
  box.firstElementChild.src = src;
}
function photo(src, alt) {
  const box = document.createElement("span"), img = new Image(800, 1000);
  box.className = "ph"; img.alt = alt; img.loading = "lazy"; img.draggable = false;
  box.append(img);
  setPhoto(box, src);
  return box;
}

/* ---------- Build from data ---------- */
const portraits = $(".portraits"), thumbs = $(".thumbs"), section = $(".surgeons");
SURGEONS.forEach((s, i) => {
  if (i) {
    const shot = photo(s.image, `Portrait of ${s.name}`);
    shot.setAttribute("aria-hidden", "true");
    portraits.append(shot);
  }

  const tab = document.createElement("button");
  tab.type = "button"; tab.id = `tab-${i}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "surgeon-panel");
  tab.setAttribute("aria-label", `${s.name}, ${s.area}`);
  tab.append(photo(s.image, ""), s.area);
  tab.addEventListener("click", () => select(i));
  thumbs.append(tab);
});
const star = "M12 2.6l2.75 6.05 6.6.7-4.93 4.45 1.38 6.5L12 16.98 6.2 20.3l1.38-6.5L2.65 9.35l6.6-.7z";
$(".stars").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${star}"/><path class="f" d="${star}"/></svg>`.repeat(5);

const shots = $$(".ph", portraits), tabs = $$("[role=tab]"), lights = $$(".lights i");
const items = $$("[data-item]"), fields = $$("[data-f]"), stars = $$(".stars .f"), bookBtn = $("#surgeon-book");

/* ---------- Choose your surgeon ---------- */
let cur = 0, tl, asleep = !still; // asleep until the section is reached

function paint() {
  const s = SURGEONS[cur];
  fields.forEach(el => { el.textContent = s[el.dataset.f]; });
  bookBtn.textContent = `Book with ${s.name}`;
  $("#surgeon-panel").setAttribute("aria-labelledby", `tab-${cur}`);
  tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === cur); t.tabIndex = i === cur ? 0 : -1; });
  lights.forEach((l, i) => l.classList.toggle("on", i === cur));
  shots.forEach((m, i) => { m.classList.toggle("on", i === cur); m.toggleAttribute("aria-hidden", i !== cur); if (i !== cur) m.setAttribute("aria-hidden", "true"); });
}

function reveal(delay = 0) {
  tl?.kill();
  if (still) return;
  gsap.set(items, { opacity: 0, y: 10 });
  gsap.set(stars, { opacity: 0, scale: .4, transformOrigin: "50% 50%" });
  tl = gsap.timeline({ defaults: { ease: "power3.out" } })
    .to(items, { opacity: 1, y: 0, duration: .6, stagger: .09 }, delay + .12)
    .to(stars, { opacity: 1, scale: 1, duration: .45, stagger: .13 }, delay + .5);
}

function select(next, dir) {
  next = (next + count) % count;
  if (next === cur) return;
  dir ??= next > cur ? 1 : -1;
  cur = next;
  paint();
  if (asleep) return;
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

/* The stage lights come up and the first surgeon steps in */
function wake() {
  if (!asleep) return;
  asleep = false;
  gsap.to(".lights", { opacity: 1, duration: 2, ease: "power1.inOut" });
  gsap.fromTo(shots[cur], { opacity: 0, x: 0, scale: .965 }, { opacity: 1, scale: 1, duration: 1.7, ease: "power2.out", delay: .25 });
  gsap.to(".intro", { opacity: 1, duration: .9 });
  gsap.to([".picker", bookBtn], { opacity: 1, duration: .9, delay: .9 });
  reveal(.8);
}

/* ---------- Treatments ---------- */
$$("[data-pick]").forEach(a => a.addEventListener("click", () => select(+a.dataset.pick)));

/* ---------- Before and after ---------- */
{
  const box = $(".compare"), range = $("#compare"), before = $(".compare .before"), after = $(".compare .after");
  const set = v => {
    box.style.setProperty("--pos", `${v}%`);
    range.setAttribute("aria-valuetext", `${Math.round(v)}% before`);
  };
  range.addEventListener("input", () => { if (!still) gsap.killTweensOf(range); set(+range.value); });
  $$("[data-case]").forEach(b => b.addEventListener("click", () => {
    const name = b.dataset.case;
    $$("[data-case]").forEach(x => x.setAttribute("aria-pressed", x === b));
    const swap = () => {
      for (const [box, side] of [[before, "before"], [after, "after"]]) {
        const img = box.firstElementChild;
        setPhoto(box, `images/result-${name}-${side}.jpg`);
        img.alt = `Sample image of ${name === "skin" ? "skin" : `a ${name}`}, ${side}`;
      }
      range.value = 50; set(50);
    };
    if (still) return swap();
    gsap.killTweensOf([before, after]);
    gsap.to([before, after], { opacity: 0, duration: .25, onComplete: () => {
      swap();
      Promise.all([before, after].map(b => b.firstElementChild.decode().catch(() => {}))).then(() => gsap.to([before, after], { opacity: 1, duration: .5, overwrite: true }));
    } });
  }));
  if (!still) ScrollTrigger.create({ trigger: box, start: "top 60%", once: true, onEnter: () => {
    const o = { v: 50 }; // one slow pass shows the change and that it moves
    gsap.timeline({ onUpdate: () => { if (document.activeElement !== range) { range.value = o.v; set(o.v); } } })
      .to(o, { v: 4, duration: 1.5, ease: "power2.inOut" }, .3).to(o, { v: 50, duration: 1.6, ease: "power2.inOut" }, "+=.5");
  } });
}

/* ---------- Booking (demonstration only: nothing is sent or stored) ---------- */
{
  const form = $("#booking"), done = $(".done"), chosen = $(".chosen");
  SURGEONS.forEach(s => {
    const label = document.createElement("label"), radio = document.createElement("input"), text = document.createElement("span"), area = document.createElement("small");
    label.className = "option";
    radio.type = "radio"; radio.name = "surgeon"; radio.value = s.id;
    area.textContent = s.area; text.append(s.name, area);
    label.append(radio, photo(s.image, ""), text);
    $(".options").append(label);
  });
  const current = () => SURGEONS.find(s => s.id === form.elements.surgeon.value);
  const show = () => {
    const s = current();
    chosen.hidden = !s;
    if (!s) return;
    setPhoto($(".ph", chosen), s.image);
    $("strong", chosen).textContent = s.name;
    $("p span", chosen).textContent = s.specialty;
  };
  form.addEventListener("change", show);
  bookBtn.addEventListener("click", () => {
    if (form.hidden) restart();
    form.elements.surgeon.value = SURGEONS[cur].id;
    show();
  });

  const name = $("#f-name"), email = $("#f-email");
  const check = el => {
    const v = el.value.trim();
    const msg = el === name ? (v ? "" : "Please enter your name.")
      : !v ? "Please enter your email." : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "This email looks incomplete, for example name@example.com.";
    $(`#e-${el.name}`).textContent = msg;
    el.setAttribute("aria-invalid", !!msg);
    return !msg;
  };
  [name, email].forEach(el => el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") check(el); }));

  form.addEventListener("submit", e => {
    e.preventDefault();
    const bad = [name, email].filter(el => !check(el));
    if (bad.length) return bad[0].focus();
    const s = current();
    $("#done-name").textContent = `, ${name.value.trim()}`;
    $("#done-text").textContent = `In a real clinic, we would now arrange your consultation with ${s ? s.name : "the surgeon best suited to you"}.`;
    form.hidden = true; done.hidden = false;
    if (!still) { ScrollTrigger.refresh(); gsap.from(done.children, { opacity: 0, y: 14, duration: .7, stagger: .1, ease: "power3.out" }); }
    done.focus({ preventScroll: true });
    done.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  });
  function restart() {
    form.reset(); show();
    [name, email].forEach(el => { el.removeAttribute("aria-invalid"); $(`#e-${el.name}`).textContent = ""; });
    done.hidden = true; form.hidden = false;
    if (!still) ScrollTrigger.refresh();
  }
  $("#again").addEventListener("click", () => { restart(); name.focus(); });
}

/* ---------- Links inside the page ----------
   Smooth scrolling is asked for per click. Setting it in CSS makes ScrollTrigger measure wrong after a resize. */
document.addEventListener("click", e => {
  const link = e.target.closest?.('a[href^="#"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  try { history.pushState(null, "", link.hash); } catch {}
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: still ? "auto" : "smooth" });
});

/* ---------- Header, menu and mobile booking bar ---------- */
{
  const top = $(".top"), btn = $(".menu-btn");
  const toggle = open => { top.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); btn.textContent = open ? "Close" : "Menu"; };
  btn.addEventListener("click", () => toggle(!top.classList.contains("open")));
  $$("nav a", top).forEach(a => a.addEventListener("click", () => toggle(false)));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && top.classList.contains("open")) { toggle(false); btn.focus(); } });
  document.addEventListener("pointerdown", e => { if (!top.contains(e.target)) toggle(false); });

  const solid = () => top.classList.toggle("solid", scrollY > 40);
  addEventListener("scroll", solid, { passive: true }); solid();

  const links = $$(".top nav a:not(.top-book)");
  const spy = new IntersectionObserver(es => es.forEach(e => {
    const a = links.find(l => l.hash === `#${e.target.id}`);
    if (a) e.isIntersecting ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  }), { rootMargin: "-45% 0px -54%" });
  $$("main > section").forEach(s => spy.observe(s));

  // Hidden only while the hero buttons or the booking form itself are on screen
  const seen = new Set(), bar = $(".bar");
  const io = new IntersectionObserver(es => {
    es.forEach(e => seen[e.isIntersecting ? "add" : "delete"](e.target));
    bar.classList.toggle("off", seen.size > 0);
  });
  io.observe($("#hero-book")); io.observe($(".form-side"));
}

/* ---------- Dashed marking lines under the titles ---------- */
{
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.nextElementSibling.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12%" });
  $$(".wrap .stroke, .intro .stroke, .belief .stroke").forEach(s => io.observe(s.previousElementSibling));
  $$(".seam").forEach(s => { if (still) s.style.setProperty("--drawn", 1); });
}

/* ---------- Scroll and light ---------- */
paint();
if (!still) {
  gsap.registerPlugin(ScrollTrigger);

  // Hero: the photo moves closer, very slowly
  gsap.from(".hero-copy > *", { y: 22, opacity: 0, duration: 1.3, stagger: .14, ease: "power3.out" });
  gsap.to(".shot", { scale: 1.14, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 1 } });
  $$(".seam").forEach(s => gsap.fromTo(s, { "--drawn": 0 }, { "--drawn": 1, ease: "none", scrollTrigger: { trigger: s, start: "top 88%", end: "top 38%", scrub: .6 } }));

  // Introduction: each photo drifts at its own pace, no fade, so they can never stay hidden
  [[".b-main", 0, -5], [".b-hands", 9, -9], [".b-touch", 34, -26]].forEach(([el, from, to]) =>
    gsap.fromTo(`${el} .ph`, { yPercent: from }, { yPercent: to, ease: "none", scrollTrigger: { trigger: ".belief", start: "top bottom", end: "bottom top", scrub: .8 } }));
  gsap.fromTo(".belief img", { scale: 1.14 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".belief", start: "top bottom", end: "bottom top", scrub: .8 } });

  gsap.set([items, shots, stars, ".lights", ".intro", ".picker", bookBtn], { opacity: 0 });
  // Reveals ask the browser what is on screen, so they do not depend on measured positions
  const onView = (els, margin, fn) => {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      io.unobserve(e.target); fn(e.target);
    }), { rootMargin: margin });
    els.forEach(el => io.observe(el));
  };
  onView([section], "0px 0px -60%", wake);

  // Everything after the surgeons stays calm: one soft rise per block
  const calm = $$(".wrap > h2, .wrap > .lead, .card, .split > *, .journey-pic, .journey li, .foot .wrap");
  gsap.set(calm, { opacity: 0, y: 22 });
  onView(calm, "0px 0px -6%", el => gsap.to(el, { opacity: 1, y: 0, duration: 1, ease: "power3.out", clearProps: "transform,opacity" }));
  gsap.fromTo(".journey ol", { "--done": 0 }, { "--done": 1, ease: "none", scrollTrigger: { trigger: ".journey ol", start: "top 78%", end: "bottom 55%", scrub: .5 } });

  $$("details").forEach(d => d.addEventListener("toggle", () => setTimeout(() => ScrollTrigger.refresh(), 450)));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
}
