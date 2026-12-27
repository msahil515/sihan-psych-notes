#!/usr/bin/env python3
"""Add a paid book to Textbooks as a locked book (Sihan, 22 Dec 2026: "I need textbooks as it is").
This repo and its site are public, so only the encrypted file goes in: docs/locked/<key>-<hash>.bin = 12-byte IV +
AES-256-GCM(gzip(JSON [[num, html], ...])), under the Your files master key (~/.sihan-files/master.key). The app opens it
with the key the M.Clin.Psy app keeps on the phone, or with the Your files passphrase. Never put the plain chapters here.
Usage: lock_book.py <chapters.json> <key> <title> <subject> <pages> <put after this book> [pictures.json]   then build.py
chapters.json: [{num, title, start, html, part (optional, a section heading in the chapter list)}]
pictures.json (a book with too many pictures to save with the app): {num: [base64 webp, ...]}, shown by <img data-lk="N"> in that
chapter. Each chapter's go in one file, docs/lockpics/<key>-<num>-<hash>.bin = IV + AES-256-GCM(uint32 count, uint32 sizes,
the pictures), which the app fetches when the chapter is opened."""
import base64, collections, gzip, hashlib, json, pathlib, secrets, struct, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
R = pathlib.Path(__file__).resolve().parent.parent
src, key, title, subject, pages, after, *pics = sys.argv[1:]
ch = json.load(open(src))
master = base64.b64decode((pathlib.Path.home() / ".sihan-files" / "master.key").read_text())
plain = json.dumps([[c["num"], f'<div class="cd">{c["html"]}</div>'] for c in ch], ensure_ascii=False, separators=(",", ":")).encode()
iv = secrets.token_bytes(12)
blob = iv + AESGCM(master).encrypt(iv, gzip.compress(plain, 9), None)
out = R / "docs" / "locked"
out.mkdir(exist_ok=True)
for f in out.glob(f"{key}-*.bin"): f.unlink()
name = f"{key}-{hashlib.sha256(blob).hexdigest()[:10]}.bin"
(out / name).write_bytes(blob)
lp = R / "docs" / "lockpics"
for f in lp.glob(f"{key}-*.bin"): f.unlink()
pf = {}
for num, ps in (json.load(open(pics[0])) if pics else {}).items():
    ps = [base64.b64decode(x) for x in ps]; iv = secrets.token_bytes(12)
    b = iv + AESGCM(master).encrypt(iv, struct.pack(f"<{len(ps) + 1}I", len(ps), *map(len, ps)) + b"".join(ps), None)
    lp.mkdir(exist_ok=True)
    pf[num] = f"{key}-{num if num.isascii() else 'front'}-{hashlib.sha256(b).hexdigest()[:10]}.bin"
    (lp / pf[num]).write_bytes(b)
M = R / "notes" / "manifest.json"
man = json.load(open(M), object_pairs_hook=collections.OrderedDict)
old = man.pop(key, {})
items = list(man.items()); pos = [k for k, _ in items].index(after) + 1
book = {"title": title, "subject": subject, "pages": int(pages), "locked": name, **({"added": old["added"]} if "added" in old else {}),
        "chapters": [{"num": c["num"], "title": c["title"], "start": c["start"], **({"part": c["part"]} if "part" in c else {}),
                      **({"pics": pf[str(c["num"])]} if str(c["num"]) in pf else {})} for c in ch]}
if any('<div class="pgs">' in c["html"] for c in ch): book["scan"] = True   # pictures of the printed pages, see goPage() in the app
if pf: book["picsMB"] = round(sum((lp / f).stat().st_size for f in pf.values()) / 1e6)
M.write_text(json.dumps(collections.OrderedDict(items[:pos] + [(key, book)] + items[pos:]), indent=2, ensure_ascii=False) + "\n")
print(name, len(ch), "chapters", round(len(blob) / 1024), "KB")
