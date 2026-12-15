(() => {
  "use strict";

  const initialFragment = new URLSearchParams(location.hash.slice(1));
  const token = initialFragment.get("k");
  const opening = document.getElementById("opening");
  const allowedRoute = /^(?:top|place|previews|films|photos|shots|bonus|files|video[0-6]|shots-0[1-7])$/;
  const text = new TextDecoder("utf-8", { fatal: true });
  const encoder = new TextEncoder();
  const galleryBase = new URL("./", location.href);
  const objectName = /^data\/(?:manifest|[a-f0-9]{32})\.bin$/;
  const mime = {
    png: "image/png", jpg: "image/jpeg", mp4: "video/mp4", woff2: "font/woff2",
  };

  function from64(value) {
    return Uint8Array.from(atob(value), c => c.charCodeAt(0));
  }

  function readRoute(hash = location.hash) {
    const route = new URLSearchParams(hash.slice(1)).get("r") || "";
    return allowedRoute.test(route) ? route : "";
  }

  function routeURL(route) {
    return "#k=" + token + (allowedRoute.test(route) ? "&r=" + route : "");
  }

  function setRoute(route, push = false) {
    history[push ? "pushState" : "replaceState"](history.state, "", routeURL(route));
  }

  async function decrypt(key, path, {signal, fresh = false} = {}) {
    if (!objectName.test(path)) throw new Error("Invalid object");
    const response = await fetch(new URL(path, galleryBase), {
      cache: fresh ? "no-store" : "default",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal
    });
    if (!response.ok) throw new Error("Unavailable object");
    const sealed = new Uint8Array(await response.arrayBuffer());
    if (sealed.length < 32 || sealed.length > 38_000_000) throw new Error("Invalid object length");
    const envelope = await crypto.subtle.decrypt({
      name: "AES-GCM",
      iv: sealed.subarray(0, 12),
      additionalData: encoder.encode("private-gallery:v2:" + path),
    }, key, sealed.subarray(12));
    if (envelope.byteLength < 4) throw new Error("Invalid payload");
    const length = new DataView(envelope).getUint32(0, true);
    if (length > envelope.byteLength - 4) throw new Error("Invalid payload size");
    return new Uint8Array(envelope, 4, length);
  }

  function makeStatus() {
    const row = document.createElement("div");
    row.setAttribute("role", "status");
    row.setAttribute("aria-live", "polite");
    Object.assign(row.style, {
      position: "fixed", left: "50%", transform: "translateX(-50%)",
      bottom: "max(12px, env(safe-area-inset-bottom))", width: "max-content",
      maxWidth: "min(550px, 92vw)", zIndex: "2147483647", padding: "10px 16px",
      borderRadius: "16px", background: "Canvas", color: "CanvasText",
      boxShadow: "0 3px 24px #0004", boxSizing: "border-box", font: "16px/1.4 system-ui",
    });
    const message = document.createElement("span");
    const action = document.createElement("a");
    const control = document.createElement("button");
    Object.assign(action.style, { marginInlineStart: "10px", textDecoration: "underline" });
    Object.assign(control.style, { marginInlineStart: "10px", padding: "4px 8px" });
    row.append(message, action, control);
    row.hidden = true;
    document.body.append(row);
    return {row, message, action, control};
  }

  async function start(key) {
    const manifest = JSON.parse(text.decode(await decrypt(key, "data/manifest.bin", { fresh: true })));
    if (manifest.version !== 2) throw new Error("Invalid package");

    async function readAsset(path, signal) {
      const entry = manifest.assets[path];
      if (!entry) throw new Error("Unknown file");
      const bytes = await decrypt(key, entry.object, {signal});
      if (bytes.byteLength !== entry.bytes) throw new Error("Incomplete file");
      return bytes;
    }

    async function assetBlob(path, signal) {
      const suffix = path.split(".").pop();
      return new Blob([await readAsset(path, signal)], {type: mime[suffix] || "application/octet-stream"});
    }

    const smallURLs = new Map();
    function smallURL(path) {
      if (!smallURLs.has(path)) {
        smallURLs.set(path, assetBlob(path).then(blob => URL.createObjectURL(blob)).catch(error => {
          smallURLs.delete(path);
          throw error;
        }));
      }
      return smallURLs.get(path);
    }

    function poster(element, path) {
      smallURL(path).then(url => {
        if (element.isConnected) element.poster = url;
      }).catch(() => {});
    }

    let activeViewer;
    function loadViewer(item, element, original, onError) {
      const abort = new AbortController();
      let url;
      let openedOriginal = false;
      const usedOriginal = () => { openedOriginal = true; };
      original.addEventListener("click", usedOriginal, {signal: abort.signal});
      const ready = assetBlob(item.src, abort.signal).then(blob => {
        if (abort.signal.aborted) throw new DOMException("Cancelled", "AbortError");
        url = URL.createObjectURL(blob);
        element.src = url;
        original.href = url;
        return {blob, url};
      }).catch(error => {
        if (!abort.signal.aborted) onError("Could not open this file. Try Download.");
        throw error;
      });
      ready.catch(() => {});
      const view = {
        item, ready,
        release() {
          abort.abort();
          if (url) {
            const last = url;
            setTimeout(() => URL.revokeObjectURL(last), openedOriginal ? 10_000 : 0);
          }
          if (activeViewer === view) activeViewer = undefined;
        }
      };
      activeViewer = view;
      return view;
    }

    // Rewrite references inside an inert template so no original path can be requested.
    const template = document.createElement("template");
    template.innerHTML = manifest.markup;
    const logoSrcsets = [];
    for (const element of template.content.querySelectorAll("[src], [srcset], [poster]")) {
      if (element.hasAttribute("src")) {
        element.dataset.sealed = element.getAttribute("src");
        element.removeAttribute("src");
      }
      if (element.hasAttribute("srcset")) {
        logoSrcsets.push([element, element.getAttribute("srcset")]);
        element.removeAttribute("srcset");
      }
      if (element.hasAttribute("poster")) {
        element.dataset.sealedPoster = element.getAttribute("poster");
        element.removeAttribute("poster");
      }
    }

    for (const link of template.content.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href");
      if (href.startsWith("#") && allowedRoute.test(href.slice(1))) {
        link.href = routeURL(href.slice(1));
      } else if (manifest.packs[href]) {
        link.href = "#";
        link.dataset.downloadPath = href;
      }
    }

    const fonts = [...manifest.css.matchAll(/url\((theme\/[\w-]+\.woff2)\)/g)];
    const fontURLs = new Map(await Promise.all(fonts.map(async ([, path]) => [path, await smallURL(path)])));
    const style = document.createElement("style");
    style.textContent = manifest.css.replace(/url\((theme\/[\w-]+\.woff2)\)/g, (_, path) => 'url("' + fontURLs.get(path) + '")');

    const hydrated = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        hydrated.unobserve(target);
        if (target.dataset.sealedPoster) poster(target, target.dataset.sealedPoster);
        if (target.dataset.sealed) {
          smallURL(target.dataset.sealed).then(url => {
            if (target.isConnected) {
              // The observer has already waited until this tile is near the screen.
              if (target instanceof HTMLImageElement) target.loading = "eager";
              target.src = url;
            }
          }).catch(() => {
            // A one-off fetch/decrypt failure must not leave a visible photo blank forever.
            const retries = Number(target.dataset.hydrationRetries || 0);
            if (target.isConnected && retries < 2) {
              target.dataset.hydrationRetries = String(retries + 1);
              setTimeout(() => {
                if (target.isConnected) hydrated.observe(target);
              }, 150 * (2 ** retries));
            }
          });
        }
      }
    }, {rootMargin: "240px 0px"});

    function watch(node) {
      if (!(node instanceof HTMLElement)) return;
      if (node.matches("[data-sealed], [data-sealed-poster]")) hydrated.observe(node);
      for (const element of node.querySelectorAll("[data-sealed], [data-sealed-poster]")) {
        hydrated.observe(element);
      }
    }

    for (const [name, value] of Object.entries(manifest.html)) document.documentElement.setAttribute(name, value);
    for (const [name, value] of Object.entries(manifest.body)) document.body.setAttribute(name, value);
    document.title = manifest.title;
    document.head.append(style);
    document.getElementById("shell-css").remove();
    document.body.replaceChildren(template.content);
    for (const [source, path] of logoSrcsets) {
      smallURL(path).then(url => { source.srcset = url; }).catch(() => {});
    }
    watch(document.body);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) watch(node);
    }).observe(document.body, {subtree: true, childList: true});

    const downloads = makeStatus();
    let abortDownload;
    let readyURL;
    let clearReady;
    function showDownload(message, control, action) {
      // A modal makes the page inert. Keep its download feedback in the active viewer.
      const dialog = document.querySelector("dialog[open]");
      (dialog || document.body).append(downloads.row);
      downloads.message.textContent = message;
      downloads.action.hidden = !action;
      downloads.action.removeAttribute("href");
      if (action) {
        downloads.action.textContent = action.label;
        downloads.action.href = action.url;
        downloads.action.download = action.name;
      }
      downloads.control.textContent = control.label;
      downloads.control.onclick = control.click;
      downloads.row.hidden = false;
    }

    function dismissDownload() {
      if (readyURL) {
        const url = readyURL;
        readyURL = undefined;
        clearTimeout(clearReady);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
      downloads.row.hidden = true;
      downloads.action.removeAttribute("href");
    }

    function downloadURL(name, url) {
      readyURL = url;
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      const close = {label: "Close", click: dismissDownload};
      showDownload("Download ready.", close, {label: "Save file", url, name});
      // This direct link also gives browsers that require a fresh tap a way to save.
      (document.querySelector("dialog[open]") || document.body).append(link);
      link.click();
      link.remove();
      clearReady = setTimeout(dismissDownload, 180_000);
    }

    async function download(path, name) {
      if (abortDownload) return;
      dismissDownload();
      const job = new AbortController();
      abortDownload = job;
      const stop = {label: "Cancel", click: () => job.abort()};
      const close = {label: "Close", click: dismissDownload};
      const pack = manifest.packs[path];
      showDownload("Preparing download…", stop);
      try {
        if (!pack) {
          const view = activeViewer?.item.src === path ? activeViewer : undefined;
          const result = view ? await view.ready : {blob: await assetBlob(path, job.signal)};
          if (job.signal.aborted) return;
          downloadURL(name, URL.createObjectURL(result.blob));
          return;
        }

        // Save directly to disk where supported. Else use exact Blob slices in memory.
        const picker = typeof window.showSaveFilePicker === "function" && pack.bytes > 80_000_000;
        let writable;
        if (picker) {
          try {
            const handle = await window.showSaveFilePicker({
              suggestedName: name,
              types: [{description: "ZIP archive", accept: {"application/zip": [".zip"]}}],
            });
            writable = await handle.createWritable();
          } catch (error) {
            if (error.name === "AbortError") {
              dismissDownload();
              return;
            }
          }
        }
        const parts = [];
        let completed = 0;
        let bytes = 0;
        const write = async part => {
          bytes += part instanceof Blob ? part.size : part.byteLength;
          if (writable) await writable.write(part);
          else parts.push(part);
        };
        try {
          for (const [header, asset] of pack.members) {
            if (job.signal.aborted) throw new DOMException("Cancelled", "AbortError");
            await write(from64(header));
            await write(await assetBlob(asset, job.signal));
            completed++;
            downloads.message.textContent = "Preparing download " + completed + " of " + pack.members.length + "…";
          }
          if (job.signal.aborted) throw new DOMException("Cancelled", "AbortError");
          await write(from64(pack.tail));
          if (bytes !== pack.bytes) throw new Error("Incomplete archive");
          if (writable) {
            await writable.close();
            showDownload("Download saved.", close);
          } else {
            downloadURL(name, URL.createObjectURL(new Blob(parts, {type: "application/zip"})));
          }
        } catch (error) {
          if (writable) await writable.abort().catch(() => {});
          throw error;
        }
      } catch (error) {
        if (job.signal.aborted || error.name === "AbortError") dismissDownload();
        else showDownload("Could not prepare the download. Try again.", close);
      } finally {
        abortDownload = undefined;
      }
    }

    document.addEventListener("click", event => {
      const link = event.target.closest("a[data-download-path]");
      if (!link) return;
      event.preventDefault();
      download(link.dataset.downloadPath, link.getAttribute("download"));
    });

    window.privateGallery = {loadViewer, poster, readRoute, routeURL, setRoute};
    window.galleryCollection = manifest.data;
    window.gallerySettings = {frame: manifest.frame};
    const script = document.createElement("script");
    const scriptURL = URL.createObjectURL(new Blob([manifest.script], {type: "text/javascript"}));
    script.onload = script.onerror = () => URL.revokeObjectURL(scriptURL);
    script.src = scriptURL;
    document.head.append(script);
  }

  async function unlock() {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      opening.textContent = "Open the full link you were given.";
      return;
    }
    if (!window.isSecureContext || !crypto.subtle) {
      opening.textContent = "Open the secure link in Safari or Chrome.";
      return;
    }
    try {
      const bytes = from64(token.replace(/-/g, "+").replace(/_/g, "/") + "=");
      const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]);
      bytes.fill(0);
      await start(key);
    } catch {
      opening.textContent = "This link could not open the gallery. Check you have the full link.";
    }
  }

  window.addEventListener("hashchange", () => {
    if (new URLSearchParams(location.hash.slice(1)).get("k") !== token) location.reload();
  });
  unlock();
})();
