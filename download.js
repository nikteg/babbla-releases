// Points the download links at the installers the apps' update feeds name (updates/*.yml on this
// site, which the release writes: latest*.yml for the Electron app, flutter*.yml for the Flutter
// app, bbl-8pm1x), and the main button at the visitor's platform. Each platform follows its own
// feed, so a release that left a platform out still links that platform's newest installer. A
// link whose feed is missing stays on the releases page, which works too.
(() => {
  // Per download suffix (data-asset, data-flutter-asset): the feed that names its release.
  const ELECTRON = {
    "arm64.dmg": "latest-mac.yml",
    "x64.exe": "latest.yml",
    "x86_64.AppImage": "latest-linux.yml",
    "x64.pacman": "latest-linux.yml",
  };
  const FLUTTER = {
    "universal.dmg": "flutter-mac.yml",
    "x64.exe": "flutter.yml",
    "x86_64.AppImage": "flutter-linux.yml",
    "amd64.deb": "flutter-linux.yml",
    "x64.pacman": "flutter-linux.yml",
  };

  const LABELS = {
    "arm64.dmg": "Download for macOS",
    "x64.exe": "Download for Windows",
    "x86_64.AppImage": "Download for Linux",
  };

  function guessPlatform() {
    const ua = navigator.userAgent;
    const platform = navigator.userAgentData?.platform ?? navigator.platform ?? "";
    if (/Android|iPhone|iPad|iPod/i.test(ua)) return null;
    // Apple silicon only: there is no Intel build since 0.3.21.
    if (/Mac/i.test(platform)) return "arm64.dmg";
    if (/Win/i.test(platform)) return "x64.exe";
    if (/Linux/i.test(platform)) return "x86_64.AppImage";
    return null;
  }

  // A feed's version and the folder its files are in (their GitHub release), or null.
  function parseFeed(text) {
    const version = /^version:\s*['"]?([^'"\s]+)/m.exec(text)?.[1];
    const url = /^\s*-\s+url:\s*['"]?(https:\/\/[^'"\s]+)/m.exec(text)?.[1];
    if (!version || !url) return null;
    return { version, folder: url.slice(0, url.lastIndexOf("/") + 1) };
  }

  const feeds = {};
  function feed(name) {
    feeds[name] ??= fetch(`updates/${name}`, { cache: "no-cache" })
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then(parseFeed)
      .catch(() => null);
    return feeds[name];
  }

  // Points each link at Babbla-<version>-<suffix> in its feed's release; returns the versions.
  async function point(attribute, table) {
    const links = [...document.querySelectorAll(`[${attribute}]`)];
    const infos = await Promise.all(
      links.map((link) => {
        const name = table[link.getAttribute(attribute)];
        return name ? feed(name) : null;
      }),
    );
    const found = {};
    links.forEach((link, i) => {
      const info = infos[i];
      if (!info) return;
      const suffix = link.getAttribute(attribute);
      link.href = `${info.folder}Babbla-${info.version}-${suffix}`;
      found[suffix] = { href: link.href, version: info.version };
    });
    return found;
  }

  async function apply() {
    const [electron] = await Promise.all([
      point("data-asset", ELECTRON),
      point("data-flutter-asset", FLUTTER),
    ]);
    const versions = Object.values(electron).map((f) => f.version);
    if (versions.length === 0) return;
    const newest = versions.toSorted((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
    document.getElementById("release-info").textContent =
      `Version ${newest}, for macOS, Windows and Linux. The app updates itself.`;

    const suggested = guessPlatform();
    if (!suggested) return;
    document.querySelector(`[data-asset="${suggested}"]`)?.classList.add("suggested");
    const mine = electron[suggested];
    if (!mine) return;
    const primary = document.getElementById("primary-download");
    primary.href = mine.href;
    primary.textContent = LABELS[suggested];
    document.getElementById("primary-hint").innerHTML =
      `Version ${mine.version}. <a href="#download">Other platforms</a>, or open your server in any browser.`;
  }

  apply().catch(() => {});
})();
