// ---------- Dark mode toggle ----------
// The initial theme is set by a small inline script in index.html (to avoid a flash).
// This only handles clicks on the toggle button and remembers the choice.

type Theme = "light" | "dark";

const root = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>(".theme-toggle");

function applyTheme(theme: Theme): void {
  root.setAttribute("data-theme", theme);
  toggle?.setAttribute("aria-pressed", String(theme === "dark"));
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#1b1b1b" : "#ededed");
}

applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");

toggle?.addEventListener("click", () => {
  const next: Theme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem("theme", next);
  } catch {
    // storage blocked (private mode etc.) — theme still switches for this visit
  }
});

// ---------- Copy email button ----------
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fallback for browsers/contexts without the Clipboard API (e.g. opened from file://)
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  }
}

document.querySelectorAll<HTMLButtonElement>(".copy-btn").forEach((button) => {
  const label = button.querySelector(".copy-label");
  let resetTimer: number | undefined;

  button.addEventListener("click", async () => {
    const ok = await copyText(button.dataset.copy ?? "");
    if (!label) return;
    label.textContent = ok ? "Copied!" : "Failed";
    button.classList.toggle("copied", ok);
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      label.textContent = "Copy";
      button.classList.remove("copied");
    }, 2000);
  });
});

// ---------- Nav underline for the current section ----------
const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]'));
const navSections = navLinks
  .map((link) => document.querySelector<HTMLElement>(link.getAttribute("href") ?? ""))
  .filter((section): section is HTMLElement => section !== null);

function updateActiveLink(): void {
  // the section crossing a line ~35% down the screen is the "current" one
  const line = window.innerHeight * 0.35;
  let current: HTMLElement | null = null;

  for (const section of navSections) {
    const rect = section.getBoundingClientRect();
    if (rect.top <= line && rect.bottom > line) current = section;
  }

  // at the very bottom, the last section counts even if it's too short to reach the line
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  if (atBottom && navSections.length) {
    current = navSections.reduce((a, b) => (a.offsetTop > b.offsetTop ? a : b));
  }

  navLinks.forEach((link) => {
    const isActive = current !== null && link.getAttribute("href") === `#${current.id}`;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

let navTicking = false;
window.addEventListener(
  "scroll",
  () => {
    if (navTicking) return;
    navTicking = true;
    window.requestAnimationFrame(() => {
      updateActiveLink();
      updateBackToTop();
      navTicking = false;
    });
  },
  { passive: true }
);
window.addEventListener("resize", updateActiveLink);
updateActiveLink();

// ---------- Back-to-top button ----------
const backToTop = document.querySelector<HTMLElement>(".back-to-top");

function updateBackToTop(): void {
  backToTop?.classList.toggle("visible", window.scrollY > 600);
}
updateBackToTop();

// ---------- Hamburger menu (tablets & phones) ----------
const header = document.querySelector<HTMLElement>(".header");
const menuToggle = document.querySelector<HTMLButtonElement>(".menu-toggle");

function setMenuOpen(open: boolean): void {
  header?.classList.toggle("menu-open", open);
  menuToggle?.setAttribute("aria-expanded", String(open));
  menuToggle?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menuToggle?.addEventListener("click", () => {
  setMenuOpen(!header?.classList.contains("menu-open"));
});

// close the menu after picking a section, pressing Escape, or tapping outside it
navLinks.forEach((link) => link.addEventListener("click", () => setMenuOpen(false)));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && header?.classList.contains("menu-open")) {
    setMenuOpen(false);
    menuToggle?.focus();
  }
});

document.addEventListener("click", (event) => {
  if (header?.classList.contains("menu-open") && !header.contains(event.target as Node)) {
    setMenuOpen(false);
  }
});

// if the window grows past the hamburger breakpoint, reset the menu
window.matchMedia("(min-width: 861px)").addEventListener("change", (event) => {
  if (event.matches) setMenuOpen(false);
});

// ---------- Footer year ----------
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Typing animation ("I am Ajithkumar") ----------
const typedEl = document.querySelector<HTMLElement>(".typed-text");

if (typedEl && !reduceMotion) {
  const fullText = typedEl.textContent ?? "";
  typedEl.textContent = "";
  let index = 0;

  const typeNext = (): void => {
    index += 1;
    typedEl.textContent = fullText.slice(0, index);
    if (index < fullText.length) {
      // slightly uneven speed feels more like real typing
      window.setTimeout(typeNext, 70 + Math.random() * 60);
    }
  };

  // start once the heading has faded in
  window.setTimeout(typeNext, 700);
}

// ---------- Scroll-in reveal for cards and section headings ----------
// selector → delay (ms) between siblings, so items in a row enter one after another
const revealTargets: Array<[string, number]> = [
  [".section-title", 0],
  [".section-subtitle", 0],
  [".contact-status", 0],
  [".skill-group", 120],
  [".skill", 50],
  [".exp-card", 150],
  [".project-card", 120],
  [".edu-card", 120],
  [".contact-card", 80],
];

if (!reduceMotion && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        observer.unobserve(el);
        el.classList.add("revealed");

        // once the entrance is done, hand control back to the hover styles
        const delay = parseFloat(el.style.transitionDelay) || 0;
        window.setTimeout(() => {
          el.classList.remove("reveal", "revealed");
          el.style.transitionDelay = "";
        }, delay + 900);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  revealTargets.forEach(([selector, step]) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const position = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
      el.classList.add("reveal");
      el.style.transitionDelay = `${Math.min(position, 10) * step}ms`;
      observer.observe(el);
    });
  });
}
