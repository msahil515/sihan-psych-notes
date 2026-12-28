#!/usr/bin/env python3
"""Build the offline PWA from the markdown notes in notes/.
Emits a self-contained, installable, offline web app into docs/ (GitHub Pages root).

Outputs:
  docs/index.html            self-contained app (notes inlined, search + nav)
  docs/manifest.webmanifest  PWA manifest (installable, standalone)
  docs/sw.js                 service worker (cache-first, full offline)
  docs/icon-192.png/512.png  app icons (copied from scripts/icons/, drawn by sihan-met-flashcards scripts/app_icons.cjs)
"""
import html as htmllib, json, re, shutil, time, pathlib, markdown

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUILD = time.strftime("%Y-%m-%d %H:%M")  # stamps each deploy so the SW cache auto-busts
NOTES = ROOT / "notes"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)
MAN = json.load(open(NOTES / "manifest.json"))
GLOSS_PATH = NOTES / "glossary.json"
GLOSS = json.load(open(GLOSS_PATH)) if GLOSS_PATH.exists() else {}

md = markdown.Markdown(extensions=["tables", "fenced_code", "sane_lists", "toc"])

def build_docs():
    docs = []
    for key, b in MAN.items():
        for c in b["chapters"]:
            if b.get("locked"):  # paid book: only the names are public, the text is in docs/locked/ (scripts/lock_book.py)
                docs.append({"book": key, "bookTitle": b["title"], "subject": b["subject"],
                             "num": c["num"], "title": c["title"], "html": None, **{k: c[k] for k in ("part", "pics") if k in c}})
                continue
            f = NOTES / key / (c["slug"] + ".md")
            fh = NOTES / key / (c["slug"] + ".html")
            if fh.exists():
                # books copied from the prep site's Library are already HTML (import_library_books.py)
                html = fh.read_text()
            elif f.exists():
                raw = f.read_text()
                body = re.sub(r'^---\n.*?\n---\n', '', raw, count=1, flags=re.S)
                md.reset()
                html = md.convert(body)
                # the reader template already renders the chapter title as its masthead <h1>,
                # so strip the markdown body's own leading <h1> to avoid a duplicated title.
                html = re.sub(r'^\s*<h1[^>]*>.*?</h1>\s*', '', html, count=1, flags=re.S)
            else:
                continue
            doc = {
                "book": key, "bookTitle": b["title"], "subject": b["subject"],
                "num": c["num"], "title": c["title"],
                "html": html,
            }
            if "part" in c:  # the Final Textbook groups its sections by subject
                doc["part"] = c["part"]
            docs.append(doc)
    return docs

def main():
    if any("added" not in b for b in MAN.values()):  # a new book: remember the day, for its New label
        for b in MAN.values():
            b.setdefault("added", time.strftime("%Y-%m-%d"))
        (NOTES / "manifest.json").write_text(json.dumps(MAN, indent=2, ensure_ascii=False) + "\n")
    docs = build_docs()
    books = [{"key": k, "title": v["title"], "subject": v["subject"], "added": v["added"]} for k, v in MAN.items()]
    for b in books:
        if MAN[b["key"]].get("archive"):  # old version of a replaced book: hidden shelf, never deleted
            b["archive"] = True
        if MAN[b["key"]].get("locked"):
            b["locked"] = MAN[b["key"]]["locked"]
            if "picsMB" in MAN[b["key"]]:  # its pictures (docs/lockpics/) are fetched chapter by chapter, not precached
                b["picsMB"] = MAN[b["key"]]["picsMB"]
            if MAN[b["key"]].get("scan"):
                b["scan"] = True
        if (DOCS / "covers" / f'{b["key"]}.webp').exists():  # drawn cover (scripts/covers/render.cjs)
            b["cover"] = f'covers/{b["key"]}.webp'
    # course/allsearch.js in the M.Clin.Psy app also reads this payload (one line, after "const DATA = ") to search every book
    payload = json.dumps({"books": books, "docs": docs, "build": BUILD, "gloss": GLOSS}, ensure_ascii=False)

    shell = (ROOT / "scripts" / "app_shell.html").read_text()
    marks = (ROOT / "scripts" / "marks.js").read_text()  # S Pen marking, the same file as notes-app/marks.js on the prep site
    flip = (ROOT / "scripts" / "flip.js").read_text()  # real page turning, from notes-app/flip.js
    (DOCS / "index.html").write_text(shell.replace("__MARKS__", marks).replace("__FLIP__", flip).replace("__PAYLOAD__", payload))

    manifest = {
        "name": "Textbooks", "short_name": "Textbooks",
        "start_url": "./index.html", "scope": "./", "display": "standalone",
        "background_color": "#000000", "theme_color": "#000000",
        "description": "Offline psychology textbook notes for MET 2026 Clinical Psych prep.",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
        ],
    }
    (DOCS / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2))

    # precache the real textbook figures so they work fully offline
    figs = sorted(f"./figs/{p.name}" for p in (DOCS / "figs").glob("*.jpg"))
    core = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './fonts/inter-var.woff2']
    covers = sorted(f"./covers/{p.name}" for p in (DOCS / "covers").glob("*.webp"))
    locked = sorted(f"./locked/{p.name}" for p in (DOCS / "locked").glob("*.bin"))
    assets = json.dumps(core + figs + covers + locked)
    # cache name carries the build stamp so a new deploy installs a fresh SW,
    # which drops this app's old caches on activate -> the app self-updates, no reinstall needed.
    # Only psych-notes-* caches: every app on msahil515.github.io shares one CacheStorage,
    # so deleting every other name wiped the Notes and Psych Arcade offline copies.
    cache_ver = "psych-notes-" + BUILD.replace(" ", "-").replace(":", "")
    sw = f"""const CACHE='{cache_ver}';
const ASSETS={assets};
// "Save everything offline" in the M.Clin.Psy app fills this cache before the worker installs, so only add what isn't there
self.addEventListener('install',e=>{{e.waitUntil(caches.open(CACHE).then(async c=>{{const have=new Set((await c.keys()).map(r=>r.url));return c.addAll(ASSETS.filter(a=>!have.has(new URL(a,self.location).href)));}}));self.skipWaiting();}});
const IMG='psych-notes-img';
self.addEventListener('activate',e=>{{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('psych-notes-')&&k!==CACHE&&k!==IMG).map(k=>caches.delete(k)))));self.clients.claim();}});
// Psycho Didi's diagrams load from the prep site (too big to precache): keep each one once seen, so it works offline after
// look only in this app's own caches: every app on msahil515.github.io shares one CacheStorage, and a bare
// caches.match() could return an older copy (the old icon kept coming back after a reinstall)
const own=q=>caches.open(CACHE).then(c=>c.match(q)).then(r=>r||caches.open(IMG).then(c=>c.match(q))).then(r=>r||caches.open('offline-extra').then(c=>c.match(q)));
self.addEventListener('fetch',e=>{{e.respondWith(own(e.request).then(r=>r||fetch(e.request).then(res=>{{
  if(res.ok&&e.request.destination==='image'){{const c=res.clone();caches.open(IMG).then(x=>x.put(e.request,c));}}return res;}})));}});
"""
    (DOCS / "sw.js").write_text(sw)
    # the list "Save everything offline" in the M.Clin.Psy app (course/offline.js) downloads: the files above, the locked
    # books' pictures, and Psycho Didi's diagrams on the prep site
    (DOCS / "offline.json").write_text(json.dumps({
        "cache": cache_ver, "assets": core + figs + covers + locked,
        "pics": sorted(f"lockpics/{p.name}" for p in (DOCS / "lockpics").glob("*.bin")),
        "shared": sorted(set(re.findall(r"/sihan-met-flashcards/notes/psycho-didi-figs/[\w.-]+", (DOCS / "index.html").read_text()))),
    }))

    make_icons()
    print(f"built docs/: {len(docs)} chapters across {len(books)} books, "
          f"index.html {(DOCS/'index.html').stat().st_size/1048576:.1f} MB")

def make_icons():
    """App icons: the blue brain made of points of light (Sihan's pick, 9 Dec 2026), kept in scripts/icons/."""
    for sz in (192, 512):
        shutil.copyfile(ROOT / "scripts" / "icons" / f"icon-{sz}.png", DOCS / f"icon-{sz}.png")

if __name__ == "__main__":
    main()
