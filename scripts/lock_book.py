#!/usr/bin/env python3
"""Add a paid book to Textbooks as a locked book (Sihan, 22 Dec 2026: "I need textbooks as it is").
This repo and its site are public, so only the encrypted file goes in: docs/locked/<key>-<hash>.bin = 12-byte IV +
AES-256-GCM(gzip(JSON [[num, html], ...])), under the Your files master key (~/.sihan-files/master.key). The app opens it
with the key the M.Clin.Psy app keeps on the phone, or with the Your files passphrase. Never put the plain chapters here.
Usage: lock_book.py <chapters.json> <key> <title> <subject> <pages> <put after this book>   then build.py
chapters.json: [{num, title, start, html, part (optional, a section heading in the chapter list)}]"""
import base64, collections, gzip, hashlib, json, pathlib, secrets, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
R = pathlib.Path(__file__).resolve().parent.parent
src, key, title, subject, pages, after = sys.argv[1:]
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
M = R / "notes" / "manifest.json"
man = json.load(open(M), object_pairs_hook=collections.OrderedDict)
man.pop(key, None)
items = list(man.items()); pos = [k for k, _ in items].index(after) + 1
book = {"title": title, "subject": subject, "pages": int(pages), "locked": name,
        "chapters": [{"num": c["num"], "title": c["title"], "start": c["start"], **({"part": c["part"]} if "part" in c else {})} for c in ch]}
M.write_text(json.dumps(collections.OrderedDict(items[:pos] + [(key, book)] + items[pos:]), indent=2, ensure_ascii=False) + "\n")
print(name, len(ch), "chapters", round(len(blob) / 1024), "KB")
