#!/usr/bin/env python3
"""The real WHO CDDR (ICD-11), word for word, as the Textbooks book icd11-cddr-text (Sihan, 22 Dec 2026: "I need textbooks as it is").
Source: icd11app/www/cddr.json in sihan-met-flashcards, already checked letter by letter against WHO's PDF.
WHO's licence is CC BY-NC-ND 3.0 IGO: copy the words unchanged, credit WHO, never edit them here.
Writes notes/icd11-cddr-text/chNNN-*.html + the manifest entry. Then run build.py. Rerunnable."""
import collections, html, json, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
APP = R.parent / "sihan-met-flashcards" / "icd11app" / "www"
KEY = "icd11-cddr-text"
MIN = 900   # a coded entry this short, or an "Other specified" / "unspecified" one, stays in the chapter of the entry before it
C = json.loads((APP / "cddr.json").read_text())
plain = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t or ""))).strip()
esc = html.escape
bad = lambda b: f'<span class="cd-bad">WHO misprint. Code table: {esc(b["bad"])}</span>' if b.get("bad") else ""
code = lambda b: f'<span class="cd-c">{esc(b["c"])}</span> ' if b.get("c") else ""


def cell(ps):
    o, ul = "", False
    for k, t in ps:
        li = k[0] == "l"
        if li != ul:
            o += "<ul>" if li else "</ul>"; ul = li
        o += f"<li>{t}</li>" if li else "<p>" + {"b": f"<b>{t}</b>", "i": f"<i>{t}</i>"}.get(k, t) + "</p>"
    return o + ("</ul>" if ul else "")


def table(rows):
    n = len(rows[0])
    longest = max((len(p[1]) for r in rows for c in r[1:] for p in c), default=0)
    stack = longest > 100    # long cells: on a phone each row becomes a card
    head = [" ".join(plain(p[1]) for p in c) for c in rows[0]]
    o = ""
    for i, r in enumerate(rows):
        o += "<tr>" + "".join(
            f'<{"td" if i else "th"}' + (f' data-h="{esc(head[j])}"' if stack and i and j and c else "") + f'>{cell(c)}</{"td" if i else "th"}>'
            for j, c in enumerate(r)) + "</tr>"
    return f'<div class="cd-t{" stack" if stack else ""}"><table>{o}</table></div>'


def body(d):
    """One WHO entry. Same mapping as the ICD-11 app: h4 = section heading, h3/hd = sub-entry, h5 = minor heading."""
    o, level, box, pg = "", 0, False, d["p"]
    def lists(to):
        nonlocal o, level
        while level > to: o += "</li></ul>"; level -= 1
    for b in d["b"]:
        k, t = b["k"], b.get("t", "")
        if k != "li": lists(0)
        if box and not b.get("x"): lists(0); o += "</div>"; box = False
        if b["p"] != pg:
            pg = b["p"]
            mark = f'<span class="cd-p">p. {pg}</span>'
            t = mark + t if k == "li" else t
            if k != "li": o += f'<div class="cd-pp">{mark}</div>'
        if b.get("x") and not box: o += '<div class="cd-box">'; box = True
        if k == "li":
            l = b.get("l") or 1
            if l > level:
                while level < l: o += "<ul><li>" if level == l - 1 else '<ul><li class="cd-n">'; level += 1
            else:
                lists(l); o += "</li><li>"
            o += t
        elif k == "h4": o += f"<h3>{t}</h3>"
        elif k in ("hd", "h3"): o += f"<h4>{code(b)}{t}</h4>{bad(b)}"
        elif k == "h5": o += f"<h5>{t}</h5>"
        elif k in ("pl", "c"): o += f'<p class="cd-row{" pl" if k == "pl" else ""}">{code(b)}<span>{t}</span></p>{bad(b)}'
        elif k == "cap": o += f'<p class="cd-cap">{t}</p>'
        elif k == "tb": o += table(b["r"])
        elif k in ("fn", "tn", "tl"): o += f'<p class="cd-fn">{t}</p>'
        elif k == "p": o += f"<p>{t}</p>"
        else: raise SystemExit("unknown block " + k)
    lists(0)
    return o + ("</div>" if box else "")


chapters = []
for s in C["secs"]:
    part, first = plain(s["t"]), True
    for i in s["d"]:
        d = C["docs"][i]
        size = sum(len(plain(b.get("t"))) for b in d["b"]) + sum(len(p[1]) for b in d["b"] if b["k"] == "tb" for r in b["r"] for c in r for p in c)
        name = plain(re.sub(r"<sup>.*?</sup>", "", d["t"]))
        if d["p"] == 834: break   # the back cover address
        if first or (not d.get("c") or size >= MIN and d["c"][-1] not in "YZ") and not re.match(r"6C4[0-9A-G]$", d.get("c", "")):   # the substance classes read as one list
            title = ("Overview: " + name if first and len(s["d"]) > 1 else name) + (f" ({d['c']})" if d.get("c") else "")
            pp = "p. xv" if d["p"] < 0 else f"p. {d['p']}"
            chapters.append({"title": title, "part": part, "start": d["p"], "ids": [i], "html": f'<p class="cd-src">WHO, ICD-11 CDDR (2024), from {pp}</p>{bad(d)}{body(d)}'})
        else:
            c = chapters[-1]
            mark = f'<div class="cd-pp"><span class="cd-p">p. {d["p"]}</span></div>' if d["p"] != last else ""
            c["html"] += f'{mark}<h2>{code(d)}{d["t"]}</h2>{bad(d)}{body(d)}'
            c["ids"].append(i)
        first, last = False, d["b"][-1]["p"] if d["b"] else d["p"]

nolink = lambda f: re.sub(r"^<h1>.*?</h1>\s*", "", re.sub(r"</?small>", lambda m: "<br>" if m[0] == "<small>" else "", re.sub(r'<a href="#[^"]*"><span>(.*?)</span></a>', r"<p>\1</p>", f, flags=re.S)))
mis = nolink((APP / "misprints.html").read_text()).replace("The app keeps", "This book keeps").replace('<p class="lab">', "<h3>").replace("printed</p><div", "printed</h3><div")
mis = re.sub(r"<h3>([^<]*)</p>", r"<h3>\1</h3>", mis).replace(' class="note"', "").replace(' class="list"', "")
assert "<a " not in mis
chapters.append({"title": "Source, licence and WHO misprints", "part": "About this copy", "start": 834, "ids": [], "html":
    "<p>Every word in the chapters before this one is WHO's, copied from the book below. Nothing is summarised, reworded or left out of pages 1 to 833. "
    "Only the chapter splits, page numbers and misprint tags are added.</p>"
    "<p>Clinical descriptions and diagnostic requirements for ICD-11 mental, behavioural and neurodevelopmental disorders. Geneva: World Health Organization; 2024. "
    "Licence: CC BY-NC-ND 3.0 IGO.</p><p>The cover, contents list, copyright page and back cover are left out. For personal, non-commercial study. "
    "This is not a WHO product and WHO has not endorsed it.</p><h2>WHO misprints</h2>" + mis})

out = R / "notes" / KEY
out.mkdir(exist_ok=True)
for f in out.glob("ch*.html"): f.unlink()
man_ch = []
for n, c in enumerate(chapters, 1):
    slug = f"ch{n:03d}-" + re.sub(r"[^a-z0-9]+", "-", c["title"].lower()).strip("-")[:48].rstrip("-")
    (out / f"{slug}.html").write_text(f'<div class="cd">{c["html"]}</div>\n')
    man_ch.append({"num": n, "title": c["title"], "part": c["part"], "slug": slug, "start": c["start"]})
(out / "source-map.json").write_text(json.dumps([c["ids"] for c in chapters]))   # chapter -> cddr.json entries, for the check
M = R / "notes" / "manifest.json"
man = json.load(open(M), object_pairs_hook=collections.OrderedDict)
man.pop(KEY, None)
items = list(man.items()); pos = [k for k, _ in items].index("icd11-cddr") + 1
book = {"title": "ICD-11 CDDR, the Real Book, Word for Word (WHO, 2024)", "file": "WHO CDDR ICD-11 MBND (2024).pdf",
        "subject": "ICD-11 CDDR, full text", "pages": 834, "fulltext": True, "chapters": man_ch}
M.write_text(json.dumps(collections.OrderedDict(items[:pos] + [(KEY, book)] + items[pos:]), indent=2, ensure_ascii=False) + "\n")
assert sorted(i for c in chapters for i in c["ids"]) == [i for i, d in enumerate(C["docs"]) if d["p"] != 834]
print(len(chapters), "chapters")
