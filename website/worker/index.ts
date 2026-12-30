const LATEST_JSON =
  "https://github.com/GuguguBear/SCT/releases/latest/download/latest.json";
const FALLBACK_LATEST_JSON =
  "https://github.com/GuguguBear/SCT-releases/releases/latest/download/latest.json";
const RELEASES = "https://github.com/GuguguBear/SCT/releases/latest";
const APK = "https://github.com/GuguguBear/SCT/releases/latest/download/SCT-tablet.apk";
const DOWNLOAD_PREFIXES = [
  "https://github.com/GuguguBear/SCT/releases/download/",
  "https://github.com/GuguguBear/SCT-releases/releases/download/",
];
const PRIMARY_HOST = "starcitizentools.app";
const SITE_HOSTS = new Set([PRIMARY_HOST, "www.starcitizentools.app", "sct.cltbbs.com"]);

type LatestManifest = {
  version?: string;
  notes?: string;
  platforms?: {
    "windows-x86_64"?: {
      url?: string;
    };
  };
};

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'sha256-rDDGM28u5joWLgBsRb3+g0qBD3kDbzd++uxvOvfiYxY='; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

async function readLatestFrom(url: string): Promise<LatestManifest | null> {
  const response = await fetch(url, {
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!response.ok) return null;
  return (await response.json()) as LatestManifest;
}

async function readLatest(): Promise<LatestManifest | null> {
  return (await readLatestFrom(LATEST_JSON)) ?? (await readLatestFrom(FALLBACK_LATEST_JSON));
}

function installerUrl(manifest: LatestManifest | null): string | null {
  const url = manifest?.platforms?.["windows-x86_64"]?.url;
  if (typeof url !== "string") return null;
  if (!DOWNLOAD_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    return null;
  }
  return url;
}

function withSecurity(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function siteOrigin(url: URL) {
  return SITE_HOSTS.has(url.hostname) ? `https://${url.hostname === "www.starcitizentools.app" ? PRIMARY_HOST : url.hostname}` : `https://${PRIMARY_HOST}`;
}

async function rewriteSiteUrls(response: Response, origin: string) {
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html") && !type.includes("xml") && !type.includes("text/plain")) {
    return response;
  }
  const text = await response.text();
  const next = text.replaceAll(`https://${PRIMARY_HOST}`, origin).replaceAll(`https://sct.cltbbs.com`, origin);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  if (type.includes("text/html")) {
    const script = next.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (script) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script[1]));
      const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
      const csp = headers.get("Content-Security-Policy");
      if (csp) headers.set("Content-Security-Policy", csp.replace(/'sha256-[^']+'/, `'sha256-${hash}'`));
    }
  }
  return new Response(next, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === "www.starcitizentools.app") {
      url.hostname = PRIMARY_HOST;
      return withSecurity(Response.redirect(url.toString(), 301));
    }

    if (url.pathname === "/api/latest") {
      const manifest = await readLatest();
      if (!manifest) {
        return withSecurity(
          Response.json(
            { version: null, download: "/download" },
            { headers: { "cache-control": "no-store" } },
          ),
        );
      }
      return withSecurity(
        Response.json(
          {
            version: manifest.version ?? null,
            notes: manifest.notes ?? "",
            download: "/download",
          },
          { headers: { "cache-control": "public, max-age=300" } },
        ),
      );
    }

    if (url.pathname === "/download" || url.pathname === "/download/") {
      const installer = installerUrl(await readLatest());
      return withSecurity(Response.redirect(installer ?? RELEASES, 302));
    }

    if (url.pathname === "/download/apk" || url.pathname === "/download/apk/") {
      return withSecurity(Response.redirect(APK, 302));
    }

    const asset = await env.ASSETS.fetch(request);
    return rewriteSiteUrls(withSecurity(asset), siteOrigin(url));
  },
} satisfies ExportedHandler<Env>;
