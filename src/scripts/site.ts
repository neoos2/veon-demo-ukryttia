// Ukryttia page behaviour: layer tracking (header tone, depth index, mobile strip), objects switcher, menu, dock.
import { LAYERS } from "../data/content";

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const desktop = window.matchMedia("(min-width: 1024px)");

/* ---------- Layer tracking ---------- */
const header = document.querySelector<HTMLElement>(".site-header");
const depth = document.querySelector<HTMLElement>(".depth");
const marker = document.querySelector<HTMLElement>("[data-depth-marker]");
const strip = document.querySelector<HTMLElement>("[data-strip]");
const dock = document.querySelector<HTMLElement>("[data-dock]");
const hero = document.getElementById("hero");
const depthLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-depth]"));
const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>(".site-nav a"));
const sections = LAYERS.map((l) => document.getElementById(l.id)).filter((s): s is HTMLElement => s !== null);

let current = -1;
let ticking = false;

/** Index of the layer whose box covers viewport line y. */
function layerAt(y: number): number {
  let idx = 0;
  sections.forEach((s, k) => {
    if (s.getBoundingClientRect().top <= y) idx = k;
  });
  return idx;
}

function setLayer(i: number): void {
  if (i === current) return;
  current = i;
  const layer = LAYERS[i];
  depthLinks.forEach((a, k) => (k === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  navLinks.forEach((a) => (a.getAttribute("href") === `#${layer.id}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  if (marker) marker.style.setProperty("--y", `${i * 40}px`);
}

function update(): void {
  ticking = false;
  const headerH = header?.offsetHeight ?? 0;
  setLayer(layerAt(Math.max(headerH + 1, window.innerHeight * 0.35)));

  // header tone: the layer right under the header
  header?.setAttribute("data-tone", LAYERS[layerAt(headerH + 1)].tone);
  // the CTA in the header appears once the hero (with its own call button) has scrolled away
  if (header && hero) header.classList.toggle("past-hero", hero.getBoundingClientRect().bottom <= headerH);

  // depth index: tone of the layer beneath the index itself (its vertical centre)
  if (depth && depth.offsetParent !== null) {
    const r = depth.getBoundingClientRect();
    depth.setAttribute("data-tone", LAYERS[layerAt(r.top + r.height / 2)].tone);
  }

  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (strip) strip.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
}

function onScroll(): void {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(update);
  }
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
update();

/* ---------- Mobile dock: hidden while the hero buttons or the contacts are on screen ---------- */
if (dock) {
  const watched = [document.querySelector(".hero .actions"), document.getElementById("contacts")].filter((e): e is Element => e !== null);
  const inView = new Set<Element>();
  if ("IntersectionObserver" in window && watched.length) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) inView.add(e.target);
        else inView.delete(e.target);
      }
      dock.classList.toggle("is-on", inView.size === 0);
    });
    watched.forEach((el) => io.observe(el));
  } else {
    dock.classList.add("is-on");
  }
}

/* ---------- Objects switcher: single-open on desktop, accordion on mobile ---------- */
const objButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-obj]"));
const objPanels = Array.from(document.querySelectorAll<HTMLElement>("[data-obj-panel]"));

function openObj(i: number, focus = false): void {
  objButtons.forEach((b, k) => b.setAttribute("aria-expanded", String(k === i)));
  objPanels.forEach((p, k) => {
    const on = k === i;
    p.dataset.open = String(on);
    p.classList.remove("is-in");
    if (on && desktop.matches && !reduce) {
      void p.offsetWidth; // restart the entry animation
      p.classList.add("is-in");
    }
  });
  if (focus) objButtons[i]?.focus();
}

objButtons.forEach((btn, i) => {
  btn.addEventListener("click", () => {
    const isOpen = btn.getAttribute("aria-expanded") === "true";
    if (desktop.matches) {
      if (!isOpen) openObj(i);
    } else {
      btn.setAttribute("aria-expanded", String(!isOpen));
      const p = objPanels[i];
      if (p) p.dataset.open = String(!isOpen);
    }
  });
  btn.addEventListener("keydown", (e) => {
    if (!desktop.matches) return;
    const n = objButtons.length;
    let next = -1;
    if (e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    if (next >= 0) {
      e.preventDefault();
      openObj(next, true);
    }
  });
});

// switching from mobile (several open) to desktop: keep exactly one open
desktop.addEventListener("change", () => {
  if (!desktop.matches) return;
  const first = objButtons.findIndex((b) => b.getAttribute("aria-expanded") === "true");
  openObj(first >= 0 ? first : 2);
});

/* ---------- Mobile menu ---------- */
const menu = document.querySelector<HTMLElement>("[data-menu]");
const openBtn = document.querySelector<HTMLButtonElement>("[data-menu-open]");
const closeBtn = document.querySelector<HTMLButtonElement>("[data-menu-close]");

function closeMenu(restore = true): void {
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  openBtn?.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  if (restore) openBtn?.focus();
}
openBtn?.addEventListener("click", () => {
  if (!menu) return;
  menu.hidden = false;
  openBtn.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
  closeBtn?.focus();
});
closeBtn?.addEventListener("click", () => closeMenu());
menu?.querySelectorAll("[data-menu-link]").forEach((a) => a.addEventListener("click", () => closeMenu(false)));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
  if (e.key === "Tab" && menu && !menu.hidden) {
    const f = Array.from(menu.querySelectorAll<HTMLElement>("a, button, [tabindex='0']"));
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
});
