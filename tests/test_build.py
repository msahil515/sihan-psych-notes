#!/usr/bin/env python3
"""Build verification tests for the Psych Notes PWA.
Run: python3 tests/test_build.py  (builds first, then asserts). Exit 0 = all pass."""
import collections, json, math, re, subprocess, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
NOTES = ROOT / "notes"
EXPECT = {"ahuja-text": 30, "famous-text": 50, "ksguide-text": 59, "tripathi-text": 31, "richards-text": 305, "ewen-text": 31, "eysenck-text": 31, "schultz-text": 27, "baron-text": 25, "pinel-text": 32, "singh-text": 28, "sharf-text": 23, "barlow-text": 29, "dsm5tr-text": 347, "ksph-text": 37, "sims-text": 29, "fish-text": 15, "icd11-cddr-text": 247, "india-mental-health": 10, "who-prevention": 8, "kaplan-sadock-pocket": 33, "icd11-cddr": 25, "sims-symptoms": 21, "fish-psychopathology": 11, "final-textbook": 115, "statistics-research": 28, "dsm5tr-exam-cut": 21, "psycho-didi": 12, "rml-study-material": 15, "sgt-study-material": 15, "schultz-personality": 15, "baron-social-psychology": 12, "pinel-biopsychology": 19, "key-acts-law": 11, "cognitive-eysenck-keane": 22, "singh-research-methods": 24, "counselling-sharf": 16, "schultz-personality": 15, "barlow-durand-abnormal": 16, "amity": 18, "archive-pinel-biopsychology": 18, "archive-schultz-personality": 15, "archive-key-acts-law": 1}

fails = []
def check(name, cond, detail=""):
    print(("PASS" if cond else "FAIL"), name, ("" if cond else "-> " + detail))
    if not cond:
        fails.append(name)

# build fresh
r = subprocess.run([sys.executable, str(ROOT / "scripts" / "build.py")], capture_output=True, text=True)
check("build runs cleanly", r.returncode == 0, r.stderr[-300:])

# source notes present and full-length
LOCK = {k: v for k, v in json.load(open(NOTES / "manifest.json")).items() if v.get("locked")}
for book, n in EXPECT.items():
    if book in LOCK:  # paid book: names in the manifest, text only in the encrypted file
        blob = (DOCS / "locked" / LOCK[book]["locked"]).read_bytes()
        check(f"{book} has {n} chapters, no plain copy", len(LOCK[book]["chapters"]) == n and not (NOTES / book).exists())
        check(f"{book} file is encrypted", b"<p>" not in blob and blob[:2] != b"\x1f\x8b" and 7.9 < -sum(c / len(blob) * math.log2(c / len(blob)) for c in collections.Counter(blob).values()))
        check(f"{book} saved for offline", LOCK[book]["locked"] in (DOCS / "sw.js").read_text())
        pics = [c["pics"] for c in LOCK[book]["chapters"] if "pics" in c]
        if pics:  # fetched chapter by chapter: there, encrypted, and not saved on every visitor's phone
            blobs = [(DOCS / "lockpics" / f).read_bytes() for f in pics]
            check(f"{book} pictures are encrypted, not precached", not any(b"WEBP" in b or b"ftypavif" in b for b in blobs) and "lockpics/" not in (DOCS / "sw.js").read_text()
                  and {f.name for f in (DOCS / "lockpics").glob(f"{book}-*")} == set(pics))
        continue
    mds = sorted((NOTES / book).glob("ch*.md")) + sorted((NOTES / book).glob("ch*.html"))
    check(f"{book} has {n} chapter notes", len(mds) == n, f"found {len(mds)}")
    # 8KB catches a generation dud in the .md notes; the .html chapters are the Library's own
    # sections copied as-is, and a few real ones are short (e.g. "How to attack it from here")
    small = [f.name for f in mds if f.stat().st_size < (8000 if f.suffix == ".md" else 0 if book == "icd11-cddr-text" else 1500)]  # WHO's own short sections
    check(f"{book} notes all >=8KB (no duds)", not small, f"undersized: {small}")

# built artifacts exist
for art in ("index.html", "manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png"):
    check(f"docs/{art} exists", (DOCS / art).exists())

# index.html self-contained + all 45 chapters embedded
if (DOCS / "index.html").exists():
    html = (DOCS / "index.html").read_text()
    check("index.html has no external script src", "src=\"http" not in html and "src='http" not in html)
    ndocs=sum(EXPECT.values()); check(f"index.html embeds {ndocs} docs", html.count('"title":') == ndocs + len(EXPECT), f'count={html.count(chr(34)+"title"+chr(34))}')  # docs + books
    check("index.html registers service worker", "serviceWorker" in html)
    check("locked books carry no text", all(d["html"] is None for d in json.JSONDecoder().raw_decode(html, html.index('const DATA = ') + 13)[0]["docs"] if d["book"] in LOCK))
    check("the payload is one line (the M.Clin.Psy app's search reads it)", html[html.index("const DATA = "):].split("\n", 1)[0].endswith("};"))
    check("no chapter is searched only in part", "20000" not in (ROOT / "scripts" / "build.py").read_text() and "d.lt=plain(d.html)" in html)
    check("S Pen marking is in the page", (ROOT / "scripts" / "marks.js").read_text() in html and "__MARKS__" not in html)
    check("index.html has search box", 'id="q"' in html)
    # old versions of replaced books are kept on the hidden Archive shelf, flagged so the app hides them
    man = json.load(open(NOTES / "manifest.json"))
    arch = [k for k, v in man.items() if v.get("archive")]
    check("archive shelf holds the entrance prep and the old Pinel, Schultz and Key Acts", set(arch) == {"archive-pinel-biopsychology", "archive-schultz-personality", "archive-key-acts-law", "final-textbook", "amity", "psycho-didi", "rml-study-material", "sgt-study-material"}, f"{arch}")
    check("archive books flagged in the app payload", all(re.search(r'"key": "%s"[^{}]*"archive": true' % k, html) for k in arch) and html.count('"archive": true') == len(arch))

# manifest validity
if (DOCS / "manifest.webmanifest").exists():
    m = json.load(open(DOCS / "manifest.webmanifest"))
    check("manifest display standalone", m.get("display") == "standalone")
    check("manifest has 192+512 icons", {i["sizes"] for i in m.get("icons", [])} >= {"192x192", "512x512"})
    check("manifest start_url set", bool(m.get("start_url")))

# sw caches core assets
if (DOCS / "sw.js").exists():
    sw = (DOCS / "sw.js").read_text()
    check("sw caches index.html", "index.html" in sw)
    check("sw has fetch handler", "addEventListener('fetch'" in sw)

# our own notes in coloured boxes (kit ~/sihan-fx/tbox): every chapter of a finished book, each with its endings kept
BOXED = {"fish-psychopathology": EXPECT["fish-psychopathology"], "sims-symptoms": EXPECT["sims-symptoms"], "icd11-cddr": EXPECT["icd11-cddr"], "kaplan-sadock-pocket": 33, "india-mental-health": 10, "key-acts-law": 11, "who-prevention": 8, "baron-social-psychology": 12, "counselling-sharf": 16, "barlow-durand-abnormal": 16, "singh-research-methods": 24, "cognitive-eysenck-keane": 22, "pinel-biopsychology": 18}
# the glossary chapter (it has "apperception") never had Key terms or Exam angles
for book, want in BOXED.items():
    hs = [f.read_text() for f in (NOTES / book).glob("ch*.html")]
    check(f"{book} is in boxes ({want} chapters)", len(hs) == want and all(h.count('class="bx ') > 20 and all(f">{e}</h2>" in h for e in (("Key terms", "Likely exam points") if book[:5] in ("baron", "barlo", "singh", "schul", "cogni", "pinel") else ("Key terms", "Traps and exam points", "Test yourself") if book == "counselling-sharf" else ("Key terms", "Traps and look-alikes", "Exam angles")) if e[0] == "T" or "apperception</div>" not in h.lower()) for h in hs))
# the DSM exam cut has no such endings: 82 disorder cards, each with its criteria, course and changes in boxes
dsm = "".join(f.read_text() for f in (NOTES / "dsm5tr-exam-cut").glob("ch*.html"))
check("dsm5tr-exam-cut is in boxes (82 disorders)", 'class="dx"' not in dsm and dsm.count('<p class="bh">Criteria</p>') == 83  # one of them is the colour key
        and dsm.count('<p class="bh">Course</p>') == 81 and dsm.count("What DSM-5 and DSM-5-TR changed</p>") == 81)

# the Pinel rewrite still covers every topic in Pinel's contents (scripts/pinel_coverage.py)
sys.path.insert(0, str(ROOT / "scripts"))
import pinel_coverage
_, hit, total, bad = pinel_coverage.check(quiet=True)
check(f"Pinel rewrite covers all {total} contents topics", hit == total and not bad, f"{hit}/{total}, passages not found: {bad}")

print()
if fails:
    print(f"{len(fails)} FAILED: {fails}"); sys.exit(1)
print("ALL TESTS PASSED")
