// En escritorio cada zona es un botón que abre su retrato.
// En móvil todo está a la vista, así que el título vuelve a ser texto.
const surgeons = [...document.querySelectorAll(".surgeon")];
const desktop = matchMedia("(min-width: 48rem)");

function open(chosen) {
  for (const s of surgeons) {
    s.classList.toggle("is-open", s === chosen);
    s.querySelector("h3 button")?.setAttribute("aria-expanded", String(s === chosen));
  }
}

function setMode() {
  for (const s of surgeons) {
    const title = s.querySelector("h3");
    const label = title.textContent;
    if (!desktop.matches) {
      title.textContent = label;
      continue;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-controls", s.querySelector(".detail").id);
    button.setAttribute("aria-expanded", String(s.classList.contains("is-open")));
    button.addEventListener("click", () => open(s));
    title.replaceChildren(button);
  }
}

desktop.addEventListener("change", setMode);
setMode();
