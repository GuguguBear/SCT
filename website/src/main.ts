import { ABOUT, ABOUT_SITES, CONDUCT_URL } from "./about";
import { demoHtml, DEMO_THEMES, mountDemo, stopDemo, type DemoPage, type DemoTheme } from "./demo";
import { GUIDE } from "./guide";
import { COPY, detectLang, LANGS, normalizeLang, type Lang } from "./i18n";
import "./demo.css";

const STORE_KEY = "sct-site-lang";
const SITE = location.origin;
const GITHUB = "https://github.com/GuguguBear/SCT";
const RELEASES = "https://github.com/GuguguBear/SCT-releases";
const DISCORD = "https://discord.com/invite/nK3shTrhx4";
const LANG_PATH: Record<Lang, string> = {
  "zh-CN": "/",
  "zh-TW": "/zh-tw",
  en: "/en",
  de: "/de",
  ko: "/ko",
  ja: "/ja",
  ru: "/ru",
};
const OG_LOCALE: Record<Lang, string> = {
  "zh-CN": "zh_CN",
  "zh-TW": "zh_TW",
  en: "en_US",
  de: "de_DE",
  ko: "ko_KR",
  ja: "ja_JP",
  ru: "ru_RU",
};

type Page = "home" | "guide" | "about";

const app = document.querySelector("#app")!;
let lang: Lang = "zh-CN";
let page: Page = "home";
let shotId: DemoPage = "dashboard";
let demoTheme: DemoTheme = "bridge";
let version = "";
let menuOpen = false;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function homePath(next: Lang) {
  return LANG_PATH[next];
}

function guidePath(next: Lang) {
  return next === "zh-CN" ? "/guide" : `${LANG_PATH[next]}/guide`;
}

function aboutPath(next: Lang) {
  return next === "zh-CN" ? "/about" : `${LANG_PATH[next]}/about`;
}

function pagePath(next: Lang, nextPage: Page) {
  if (nextPage === "guide") return guidePath(next);
  if (nextPage === "about") return aboutPath(next);
  return homePath(next);
}

function parseLocation(pathname: string): { lang: Lang | null; page: Page } {
  const raw = pathname.replace(/\/$/, "") || "/";
  const about = raw === "/about" || raw.endsWith("/about");
  const guide = !about && (raw === "/guide" || raw.endsWith("/guide"));
  const page: Page = about ? "about" : guide ? "guide" : "home";
  const path = about ? raw.replace(/\/about$/, "") || "/" : guide ? raw.replace(/\/guide$/, "") || "/" : raw;
  if (path === "/" || path === "/zh-cn") return { lang: path === "/zh-cn" ? "zh-CN" : null, page };
  if (path === "/zh-tw") return { lang: "zh-TW", page };
  if (path === "/en" || path === "/de" || path === "/ko" || path === "/ja" || path === "/ru") {
    return { lang: path.slice(1) as Lang, page };
  }
  return { lang: null, page };
}

function readLang(): Lang {
  const parsed = parseLocation(location.pathname);
  if (parsed.lang) return parsed.lang;
  const saved = localStorage.getItem(STORE_KEY);
  return saved ? normalizeLang(saved) : detectLang();
}

function pageUrl(next: Lang, nextPage: Page) {
  return `${SITE}${pagePath(next, nextPage)}`;
}

function setMeta(selector: string, attr: string, value: string) {
  const node = document.querySelector(selector);
  if (node) node.setAttribute(attr, value);
}

function updateSeo(next: Lang, nextPage: Page) {
  const t = COPY[next];
  const g = GUIDE[next];
  const url = pageUrl(next, nextPage);
  const about = ABOUT[next];
  const title = nextPage === "guide" ? g.seoTitle : nextPage === "about" ? about.seoTitle : t.seoTitle;
  const description = nextPage === "guide" ? g.description : nextPage === "about" ? about.description : t.description;
  const image = `${SITE}/screenshots/${next}/dashboard.png`;
  document.documentElement.lang = next;
  document.title = title;
  setMeta('meta[name="description"]', "content", description);
  setMeta('link[rel="canonical"]', "href", url);
  setMeta('meta[property="og:title"]', "content", title);
  setMeta('meta[property="og:description"]', "content", description);
  setMeta('meta[property="og:url"]', "content", url);
  setMeta('meta[property="og:image"]', "content", image);
  setMeta('meta[property="og:locale"]', "content", OG_LOCALE[next]);
  setMeta('meta[name="twitter:title"]', "content", title);
  setMeta('meta[name="twitter:description"]', "content", description);
  setMeta('meta[name="twitter:image"]', "content", image);
}

function headerHtml() {
  const t = COPY[lang];
  const home = homePath(lang);
  return `
    <a class="skip" href="#main">${escapeHtml(t.skipNav)}</a>
    <header class="top">
      <div class="wrap top-inner">
        <a class="brand" href="${home}">
          <img src="/icon.png" alt="" width="36" height="36" />
          <span>SCT</span>
        </a>
        <button class="menu-btn" type="button" aria-expanded="${menuOpen ? "true" : "false"}" aria-controls="site-nav">${escapeHtml(t.menu)}</button>
        <nav class="nav ${menuOpen ? "open" : ""}" id="site-nav">
          <a href="${home}#features">${escapeHtml(t.navFeatures)}</a>
          <a href="${home}#shots">${escapeHtml(t.navShots)}</a>
          <a href="${guidePath(lang)}">${escapeHtml(t.navGuide)}</a>
          <a href="${aboutPath(lang)}">${escapeHtml(t.navAbout)}</a>
          <a href="${home}#download">${escapeHtml(t.navDownload)}</a>
        </nav>
        <a class="nav-cta" href="/download">${escapeHtml(t.navDownload)}</a>
        <label class="lang">${escapeHtml(t.langLabel)}
          <select id="lang">${LANGS.map((item) => `<option value="${item.id}" ${item.id === lang ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("")}</select>
        </label>
      </div>
    </header>
  `;
}

function contactHtml(withGithub = false) {
  const t = COPY[lang];
  const channel = lang === "zh-CN"
    ? escapeHtml(t.qq)
    : `<a href="${DISCORD}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.discord)}</a>`;
  const github = withGithub
    ? ` · <a href="${GITHUB}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.github)}</a>`
    : "";
  return `<p>${channel}${github}</p>`;
}

function footerHtml() {
  const t = COPY[lang];
  return `
    <footer>
      <div class="wrap footer-inner">
        <span>${escapeHtml(t.footer)}</span>
        <span><a href="${aboutPath(lang)}">${escapeHtml(t.navAbout)}</a> · ${escapeHtml(location.host)}</span>
      </div>
    </footer>
  `;
}

function homeHtml() {
  const t = COPY[lang];
  const shot = t.shots.find((item) => item.id === shotId) ?? t.shots[0];
  return `
    <main id="main">
      <section class="hero" id="top">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <p class="kicker">${escapeHtml(t.kicker)}</p>
            <h1>${escapeHtml(t.heroTitle)}</h1>
            <p class="lead">${escapeHtml(t.heroLead)}</p>
            <div class="cta">
              <a class="btn primary" href="/download">${escapeHtml(t.download)}</a>
              <a class="btn" href="${guidePath(lang)}">${escapeHtml(t.navGuide)}</a>
              <a class="btn" href="${GITHUB}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.github)}</a>
            </div>
            <div class="meta">
              <span>${escapeHtml(t.versionLabel)}: <b id="version">${escapeHtml(version || t.versionPending)}</b></span>
              <span>${escapeHtml(t.alphaBadge)}</span>
            </div>
          </div>
          <figure class="hero-reel" data-hero-reel>
            <div class="hero-reel-frame">
              <video class="hero-reel-video" muted loop playsinline preload="metadata" aria-label="${escapeHtml(t.heroReel)}">
                <source src="/media/hero-loop.webm" type="video/webm" />
                <source src="/media/hero-loop.mp4" type="video/mp4" />
              </video>
              <div class="hero-reel-wait" aria-hidden="true">
                <span class="hero-reel-mark">SCT</span>
              </div>
              <figcaption>${escapeHtml(t.heroReel)}</figcaption>
            </div>
          </figure>
        </div>
        <div class="wrap trust-strip">
          <h2>${escapeHtml(t.trustTitle)}</h2>
          <div class="trust-grid">
            ${t.trust.map((item) => `<article><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <div class="wrap">
        <aside class="alpha">
          <span class="badge">${escapeHtml(t.alphaBadge)}</span>
          <div>
            <h2>${escapeHtml(t.alphaTitle)}</h2>
            <p>${escapeHtml(t.alphaBody)}</p>
          </div>
        </aside>
      </div>
      <section id="features">
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(t.featuresTitle)}</h2>
            <p>${escapeHtml(t.featuresLead)}</p>
          </div>
          <div class="cards">
            ${t.features.map((item) => `<article class="card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section id="shots">
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(t.shotsTitle)}</h2>
            <p>${escapeHtml(t.shotsLead)}</p>
          </div>
          <div class="demo-run">
            <div class="demo-scenes">
              ${t.shots.map((item) => `<button class="thumb ${item.id === shot.id ? "active" : ""}" data-shot="${item.id}" type="button"><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.body)}</small></button>`).join("")}
            </div>
            <div class="demo-pane">
              <div class="stage demo-stage">${demoHtml(lang, demoTheme, shot.id as DemoPage)}</div>
              <p class="caption">${escapeHtml(shot.title)} · ${escapeHtml(shot.body)}</p>
            </div>
          </div>
        </div>
      </section>
      <section id="setup">
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(t.setupTitle)}</h2>
            <p>${escapeHtml(t.setupLead)}</p>
          </div>
          <div class="setup-grid">
            <div>
              <div class="steps">
                ${t.setup.map((item) => `<div class="step"><div>${escapeHtml(item)}</div></div>`).join("")}
              </div>
              <p class="guide-link"><a href="${guidePath(lang)}">${escapeHtml(t.navGuide)}</a></p>
            </div>
            <div>
              <div class="section-head">
                <h2>${escapeHtml(t.limitsTitle)}</h2>
              </div>
              <div class="limits">${t.limits.map((item) => `<div>${escapeHtml(item)}</div>`).join("")}</div>
            </div>
          </div>
        </div>
      </section>
      <section id="download">
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(t.downloadTitle)}</h2>
            <p>${escapeHtml(t.downloadLead)}</p>
          </div>
          <div class="download-band">
            <div>
              <div class="cta">
                <a class="btn primary" href="/download">${escapeHtml(t.windows)}</a>
                <span class="btn soon" aria-disabled="true">${escapeHtml(t.apk)} · ${escapeHtml(t.apkSoon)}</span>
                <a class="btn" href="${GITHUB}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.source)}</a>
              </div>
              <p class="note">${escapeHtml(t.apkBody)}</p>
              <div class="section-head follow">
                <h2>${escapeHtml(t.communityTitle)}</h2>
                <p>${escapeHtml(t.communityLead)}</p>
              </div>
              <p>${escapeHtml(t.maker)}</p>
              ${contactHtml()}
              <p><a href="${aboutPath(lang)}">${escapeHtml(t.navAbout)}</a></p>
            </div>
            <div class="link-list">
              <a href="/download"><span>${escapeHtml(t.windows)}</span><span>↓</span></a>
              <div class="soon-row"><span>${escapeHtml(t.apk)}</span><span>${escapeHtml(t.apkSoon)}</span></div>
              <a href="${GITHUB}" target="_blank" rel="noopener noreferrer"><span>${escapeHtml(t.source)}</span><span>↗</span></a>
              <a href="${RELEASES}" target="_blank" rel="noopener noreferrer"><span>${escapeHtml(t.updateChannel)}</span><span>↗</span></a>
            </div>
          </div>
          <div class="section-head follow">
            <h2>${escapeHtml(t.legalTitle)}</h2>
          </div>
          <div class="legal">${t.legal.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</div>
        </div>
      </section>
    </main>
  `;
}

function guideHtml() {
  const t = COPY[lang];
  const g = GUIDE[lang];
  return `
    <main id="main" class="guide">
      <section class="hero guide-hero">
        <div class="wrap">
          <p class="kicker">${escapeHtml(g.kicker)}</p>
          <h1>${escapeHtml(g.title)}</h1>
          <p class="lead">${escapeHtml(g.lead)}</p>
        </div>
      </section>
      <section>
        <div class="wrap">
          <div class="trust-grid">
            ${g.highlights.map((item) => `<article><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section>
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(g.telemetryTitle)}</h2>
            <p>${escapeHtml(g.telemetryLead)}</p>
          </div>
          <div class="steps">
            ${g.telemetrySteps.map((item) => `<div class="step"><div>${escapeHtml(item)}</div></div>`).join("")}
          </div>
          <p class="note">${escapeHtml(g.telemetryNote)}</p>
        </div>
      </section>
      <section>
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(g.useTitle)}</h2>
            <p>${escapeHtml(g.useLead)}</p>
          </div>
          <div class="cards">
            ${g.useSteps.map((item) => `<article class="card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section>
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(g.customTitle)}</h2>
            <p>${escapeHtml(g.customLead)}</p>
          </div>
          <div class="trust-grid">
            ${g.customItems.map((item) => `<article><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section>
        <div class="wrap guide-close">
          <article>
            <h2>${escapeHtml(g.langTitle)}</h2>
            <p>${escapeHtml(g.langBody)}</p>
          </article>
          <article>
            <h2>${escapeHtml(g.openTitle)}</h2>
            <p>${escapeHtml(g.openBody)}</p>
            <div class="cta">
              <a class="btn primary" href="/download">${escapeHtml(t.download)}</a>
              <a class="btn" href="${GITHUB}" target="_blank" rel="noopener noreferrer">${escapeHtml(g.openCta)}</a>
            </div>
          </article>
        </div>
      </section>
    </main>
  `;
}

function aboutHtml() {
  const t = COPY[lang];
  const about = ABOUT[lang];
  return `
    <main id="main" class="guide">
      <section class="hero guide-hero">
        <div class="wrap">
          <p class="kicker">${escapeHtml(about.kicker)}</p>
          <h1>${escapeHtml(about.title)}</h1>
          <p class="lead">${escapeHtml(about.lead)}</p>
        </div>
      </section>
      <section>
        <div class="wrap about-top">
          <div class="about-contact">
            <div class="section-head">
              <h2>${escapeHtml(about.makerTitle)}</h2>
              <p>${escapeHtml(about.makerBody)}</p>
            </div>
            <p>${escapeHtml(t.maker)}</p>
            ${contactHtml(true)}
          </div>
          <div class="about-fankit">
            <img src="/fankit/MadeByTheCommunity_White.png" alt="${escapeHtml(about.communityAlt)}" width="132" height="132" />
            <p>${escapeHtml(about.unofficial)}</p>
            <p>${escapeHtml(about.trademark)}</p>
            <p><a href="https://robertsspaceindustries.com" target="_blank" rel="noopener noreferrer">${escapeHtml(about.official)}</a></p>
          </div>
        </div>
      </section>
      <section id="conduct">
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(about.conductTitle)}</h2>
            <p>${escapeHtml(about.conductLead)}</p>
          </div>
          <div class="about-conduct">
            ${about.conduct.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}
            <p><a href="${CONDUCT_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(about.conductCite)}</a></p>
          </div>
        </div>
      </section>
      <section>
        <div class="wrap">
          <div class="section-head">
            <h2>${escapeHtml(about.sitesTitle)}</h2>
            <p>${escapeHtml(about.sitesLead)}</p>
          </div>
          <div class="about-sites">
            ${ABOUT_SITES.map((site) => {
              const item = about.sites[site.id];
              const host = site.href.replace(/^https:\/\//, "");
              return `<article class="about-site"><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.body)}</p><p class="host">${escapeHtml(host)}</p></div><a class="btn" href="${site.href}" target="_blank" rel="noopener noreferrer">${escapeHtml(about.visit)}</a></article>`;
            }).join("")}
          </div>
        </div>
      </section>
    </main>
  `;
}

function bind() {
  app.querySelector("#lang")?.addEventListener("change", (event) => {
    lang = normalizeLang((event.target as HTMLSelectElement).value);
    localStorage.setItem(STORE_KEY, lang);
    history.replaceState({}, "", pagePath(lang, page));
    menuOpen = false;
    render();
  });
  app.querySelector(".menu-btn")?.addEventListener("click", () => {
    menuOpen = !menuOpen;
    render();
  });
  app.querySelectorAll<HTMLAnchorElement>(".nav a").forEach((link) => {
    link.addEventListener("click", () => {
      menuOpen = false;
    });
  });
  app.querySelectorAll<HTMLButtonElement>("[data-shot]").forEach((button) => {
    button.addEventListener("click", () => {
      shotId = (button.dataset.shot as DemoPage) || "dashboard";
      render();
      document.querySelector("#shots")?.scrollIntoView({ block: "start" });
    });
  });
  app.querySelectorAll<HTMLButtonElement>("[data-demo-page]").forEach((button) => {
    button.addEventListener("click", () => {
      shotId = (button.dataset.demoPage as DemoPage) || "dashboard";
      render();
    });
  });
  app.querySelectorAll("[data-demo-theme]").forEach((node) => {
    node.addEventListener("change", (event) => {
      const next = (event.target as { value?: string }).value ?? "";
      demoTheme = DEMO_THEMES.includes(next as DemoTheme) ? (next as DemoTheme) : "bridge";
      render();
    });
  });
  app.querySelectorAll("[data-demo-lang]").forEach((node) => {
    node.addEventListener("change", (event) => {
      lang = normalizeLang((event.target as { value?: string }).value ?? lang);
      localStorage.setItem(STORE_KEY, lang);
      history.replaceState({}, "", pagePath(lang, page));
      render();
    });
  });
  app.querySelectorAll("[data-demo-action]").forEach((node) => {
    node.addEventListener("click", () => {
      const caption = document.querySelector("#shots .caption");
      if (caption) caption.textContent = COPY[lang].shotsLead;
    });
  });
}

function render() {
  stopDemo();
  updateSeo(lang, page);
  app.innerHTML = `${headerHtml()}${page === "guide" ? guideHtml() : page === "about" ? aboutHtml() : homeHtml()}${footerHtml()}`;
  bind();
  if (page === "home") {
    mountDemo(lang, shotId);
    mountHeroReel();
  }
}

function mountHeroReel() {
  const reel = document.querySelector<HTMLElement>("[data-hero-reel]");
  const video = reel?.querySelector<HTMLVideoElement>("video");
  if (!reel || !video) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ready = () => {
    reel.classList.add("has-video");
    if (!reduce) void video.play().catch(() => undefined);
  };
  video.addEventListener("loadeddata", ready);
  video.addEventListener("error", () => {
    reel.classList.remove("has-video");
    video.removeAttribute("src");
  });
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) ready();
}

async function loadVersion() {
  try {
    const response = await fetch("/api/latest");
    const data = (await response.json()) as { version?: string | null };
    if (data.version && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(data.version)) {
      version = data.version;
      const node = document.querySelector("#version");
      if (node) node.textContent = version;
    }
  } catch {
    version = "";
  }
}

const parsed = parseLocation(location.pathname);
page = parsed.page;
lang = readLang();
if (!parsed.lang) {
  history.replaceState({}, "", pagePath(lang, page));
}
render();
void loadVersion();
