import { ABOUT, ABOUT_SITES, CONDUCT_URL } from "./about";
import { bindDemo, demoHtml, heroHudHtml, mountDemo, mountTape, stopDemo, type DemoPage, type DemoTheme } from "./demo";
import { mountFx } from "./fx";
import { GUIDE } from "./guide";
import { COPY, detectLang, LANGS, normalizeLang, type Lang } from "./i18n";
import "./demo.css";

const STORE_KEY = "sct-site-lang";
const SITE = location.origin;
const GITHUB = "https://github.com/GuguguBear/SCT";
const RELEASES = "https://github.com/GuguguBear/SCT/releases";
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
const GALLERY = ["dashboard", "overlay", "favorites", "actions", "hud-settings", "threat", "arrival", "comms"] as const;

type Page = "home" | "guide" | "about";

const app = document.querySelector("#app")!;
let lang: Lang = "zh-CN";
let page: Page = "home";
let shotId: DemoPage = "dashboard";
let demoTheme: DemoTheme = "bridge";
let version = "";
let menuOpen = false;
const FEATURE_SCENES: DemoPage[] = ["dashboard", "overlay", "actions", "threat", "hud-settings", "actions", "comms", "tablet", "arrival"];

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

function currentShot() {
  const shots = COPY[lang].shots;
  return shots.find((item) => item.id === shotId) ?? shots.find((item) => item.id === "settings") ?? shots[0];
}

function shotIsActive(id: string) {
  const ids = new Set(COPY[lang].shots.map((item) => item.id));
  return ids.has(shotId) ? id === shotId : id === "settings";
}

function galleryShot(id: string) {
  const t = COPY[lang];
  if (id === "favorites") {
    const [title, body] = t.galleryFavorites.split(" · ");
    return { title: title || t.galleryFavorites, body: body || t.galleryFavorites };
  }
  const shot = t.shots.find((item) => item.id === id);
  return shot ?? { title: id, body: id };
}

function fxHtml() {
  return `<canvas id="starfield" aria-hidden="true"></canvas>
    <div class="fx" aria-hidden="true">
      <div class="fx-grid"></div>
      <div class="fx-radar"></div>
      <div class="fx-scan"></div>
      <div class="fx-glow"></div>
      <div class="fx-frame"></div>
    </div>`;
}

function tapeHtml() {
  const t = COPY[lang];
  const items = `
    <span class="live">${escapeHtml(t.tapeLive)}</span>
    <span>SPD <b data-site-live="speed">486.0</b></span>
    <span>ALT <b data-site-live="alt">1240</b></span>
    <span>HDG <b data-site-live="heading">084</b></span>
    <span>SHD <b data-site-live="shields">76%</b></span>
    <span>H2 <b data-site-live="fuel">81%</b></span>
    <span>Port Olisar</span>
    <span>DemoPilot</span>
  `;
  return `<div class="tape" aria-hidden="true"><div class="tape-track"><div class="tape-group">${items}</div><div class="tape-group">${items}</div></div></div>`;
}

function fillTape() {
  const tape = document.querySelector<HTMLElement>(".tape");
  const track = document.querySelector<HTMLElement>(".tape-track");
  if (!tape || !track) return;
  const groups = [...track.querySelectorAll<HTMLElement>(".tape-group")];
  if (groups.length !== 2) return;
  const unit = groups[0].dataset.unit ?? groups[0].innerHTML;
  groups[0].dataset.unit = unit;
  groups[0].innerHTML = unit;
  groups[1].innerHTML = unit;
  let guard = 0;
  while (groups[0].scrollWidth < tape.clientWidth && guard < 12) {
    groups[0].insertAdjacentHTML("beforeend", unit);
    groups[1].innerHTML = groups[0].innerHTML;
    guard += 1;
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    groups[0].innerHTML = unit;
    groups[1].innerHTML = "";
  }
  tape.classList.toggle("is-centered", reduce && groups[0].scrollWidth <= tape.clientWidth);
}

function headerHtml() {
  const t = COPY[lang];
  const home = homePath(lang);
  return `
    ${fxHtml()}
    <a class="skip" href="#main">${escapeHtml(t.skipNav)}</a>
    <header class="top">
      <div class="wrap top-inner">
        <a class="brand" href="${home}">
          <img src="/icon.png" alt="" width="36" height="36" />
          <span>SCT</span>
        </a>
        <button class="menu-btn" type="button" aria-expanded="${menuOpen ? "true" : "false"}" aria-controls="site-nav">${escapeHtml(t.menu)}</button>
        <nav class="nav ${menuOpen ? "open" : ""}" id="site-nav">
          <a href="${home}#latest">${escapeHtml(t.navLatest)}</a>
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
    ${tapeHtml()}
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
  const shot = currentShot();
  return `
    <main id="main">
      <section class="hero" id="top">
        <div class="wrap">
          <div class="hero-grid">
            <div class="hero-copy">
              <p class="kicker">${escapeHtml(t.kicker)}</p>
              <h1>${escapeHtml(t.heroTitle)}</h1>
              <p class="lead">${escapeHtml(t.heroLead)}</p>
              <div class="cta">
                <a class="btn primary" href="/download">${escapeHtml(t.download)}</a>
                <a class="btn" href="#shots">${escapeHtml(t.enterBridge)}</a>
                <a class="btn" href="${guidePath(lang)}">${escapeHtml(t.navGuide)}</a>
              </div>
              <div class="meta">
                <span>${escapeHtml(t.versionLabel)}: <b id="version">${escapeHtml(version || t.versionPending)}</b></span>
                <span>${escapeHtml(t.alphaBadge)}</span>
              </div>
            </div>
            <aside class="hero-console">
              <p class="section-index">${escapeHtml(t.heroHud)}</p>
              ${heroHudHtml(lang)}
              <div class="cta">
                <a class="btn primary" href="#shots">${escapeHtml(t.enterBridge)}</a>
              </div>
            </aside>
          </div>
          <div class="hud-strip" aria-hidden="true">
            ${t.hudCards.map((item) => `<span>${escapeHtml(item.title)}</span>`).join("")}
          </div>
          <div class="trust-strip" data-reveal>
            <h2>${escapeHtml(t.trustTitle)}</h2>
            <div class="trust-grid">
              ${t.trust.map((item) => `<article><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
            </div>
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
      <section id="latest">
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">01 / ${escapeHtml(t.navLatest)}</p>
            <h2>${escapeHtml(t.latestTitle)}</h2>
            <p>${escapeHtml(t.latestLead)}</p>
          </div>
          <div class="latest-grid">
            ${t.latest.map((item, index) => `<article class="latest-card"><span class="idx">0${index + 1}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section id="features">
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">02 / MFD</p>
            <h2>${escapeHtml(t.featuresTitle)}</h2>
            <p>${escapeHtml(t.featuresLead)}</p>
          </div>
          <div class="cards">
            ${t.features.map((item, index) => `<button class="card mfd" type="button" data-feature="${index}"><span class="idx">0${index + 1}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p><small>${escapeHtml(t.openFeature)}</small></button>`).join("")}
          </div>
        </div>
      </section>
      <section id="hud">
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">03 / HUD</p>
            <h2>${escapeHtml(t.hudTitle)}</h2>
            <p>${escapeHtml(t.hudLead)}</p>
          </div>
          <div class="hud-grid">
            ${t.hudCards.map((item) => `<article class="hud-card"><span class="badge ${item.styles > 1 ? "" : "one"}">${escapeHtml(item.badge)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("")}
          </div>
        </div>
      </section>
      <section id="shots">
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">04 / BRIDGE</p>
            <h2>${escapeHtml(t.shotsTitle)}</h2>
            <p>${escapeHtml(t.shotsLead)}</p>
          </div>
          <div class="demo-run">
            <div class="demo-scenes">
              ${t.shots.map((item) => `<button class="thumb ${shotIsActive(item.id) ? "active" : ""}" data-shot="${item.id}" type="button"><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.body)}</small></button>`).join("")}
            </div>
            <div class="demo-pane">
              <div class="demo-bezel"><div class="stage demo-stage">${demoHtml(lang, demoTheme, shotId)}</div></div>
              <p class="caption">${escapeHtml(shot.title)} · ${escapeHtml(shot.body)}</p>
            </div>
          </div>
          <div class="section-head follow">
            <h2>${escapeHtml(t.galleryTitle)}</h2>
            <p>${escapeHtml(t.galleryLead)}</p>
          </div>
          <div class="gallery">
            ${GALLERY.map((id) => {
              const shot = galleryShot(id);
              return `<figure><img src="/screenshots/${lang}/${id}.png" alt="${escapeHtml(`${shot.title} · ${shot.body}`)}" /><figcaption><b>${escapeHtml(shot.title)}</b>${escapeHtml(shot.body)}</figcaption></figure>`;
            }).join("")}
          </div>
        </div>
      </section>
      <section id="setup">
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">05 / PREFLIGHT</p>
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
        <div class="wrap" data-reveal>
          <div class="section-head">
            <p class="section-index">06 / HANGAR</p>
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
  app.querySelectorAll<HTMLButtonElement>("[data-feature]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.feature ?? "0");
      shotId = FEATURE_SCENES[index] ?? "dashboard";
      render();
      document.querySelector("#shots")?.scrollIntoView({ block: "start" });
    });
  });
  if (page === "home") {
    bindDemo({
      onPage: (next) => {
        shotId = next;
        refreshDemo();
      },
      onTheme: (next) => {
        demoTheme = next;
        refreshDemo();
      },
      onLang: (next) => {
        lang = normalizeLang(next);
        localStorage.setItem(STORE_KEY, lang);
        history.replaceState({}, "", pagePath(lang, page));
        render();
      },
      onLocal: () => refreshDemo(),
    });
  }
}

function refreshDemo() {
  const stage = document.querySelector(".demo-stage");
  const caption = document.querySelector("#shots .caption");
  const shot = currentShot();
  if (!stage) {
    render();
    return;
  }
  stopDemo();
  stage.innerHTML = demoHtml(lang, demoTheme, shotId);
  if (caption) caption.textContent = `${shot.title} · ${shot.body}`;
  const shotIds = new Set(COPY[lang].shots.map((item) => item.id));
  document.querySelectorAll<HTMLButtonElement>("[data-shot]").forEach((button) => {
    const id = button.dataset.shot ?? "";
    const active = shotIds.has(shotId) ? id === shotId : id === "settings";
    button.classList.toggle("active", active);
  });
  bindDemo({
    onPage: (next) => {
      shotId = next;
      refreshDemo();
    },
    onTheme: (next) => {
      demoTheme = next;
      refreshDemo();
    },
    onLang: (next) => {
      lang = normalizeLang(next);
      localStorage.setItem(STORE_KEY, lang);
      history.replaceState({}, "", pagePath(lang, page));
      render();
    },
    onLocal: () => refreshDemo(),
  });
  mountDemo(lang, shotId);
}

function render() {
  stopDemo();
  updateSeo(lang, page);
  app.innerHTML = `${headerHtml()}${page === "guide" ? guideHtml() : page === "about" ? aboutHtml() : homeHtml()}${footerHtml()}`;
  bind();
  fillTape();
  mountFx();
  if (page === "home") mountDemo(lang, shotId);
  else mountTape();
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
window.addEventListener("resize", () => fillTape());
