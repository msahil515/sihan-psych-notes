/* Renders the Textbooks shelf covers (art.js) to docs/covers/<key>.webp, plus a contact sheet for review.
   Run: NODE_PATH=~/node_modules node scripts/covers/render.cjs [key ...]   (playwright-core + its Chromium, cwebp)
   Then python3 scripts/build.py (it lists the covers in the payload and precaches them). */
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright-core");
const ROOT = path.resolve(__dirname, "..", ".."), OUT = path.join(ROOT, "docs", "covers");
const BRAIN = path.join(process.env.HOME, "sihan-repos", "sihan-met-flashcards", "brain.js");
const TMP = fs.mkdtempSync("/tmp/covers-");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME || path.join(process.env.HOME, "Library/Caches/ms-playwright/chromium-1148/chrome-mac/Chromium.app/Contents/MacOS/Chromium") }), page = await b.newPage({ viewport: { width: 1700, height: 1700 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><body style="margin:0;background:#000">
<canvas id="brain" style="width:1600px;height:1600px;display:block;position:absolute;left:0;top:0;visibility:hidden"></canvas>
<script>${fs.readFileSync(BRAIN, "utf8").replace("var base = 1.45 * dpr", "var base = 5.2 * dpr")}</script>
<script>${fs.readFileSync(path.join(__dirname, "art.js"), "utf8")}</script></body>`);
  await page.evaluate(() => document.fonts.ready);
  const keys = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => Covers.keys);
  for (const k of keys) {
    const url = await page.evaluate(k => { const c = document.createElement("canvas"); Covers.draw(c, k); return c.toDataURL("image/png"); }, k);
    const png = path.join(TMP, k + ".png");
    fs.writeFileSync(png, Buffer.from(url.split(",")[1], "base64"));
    execFileSync("cwebp", ["-quiet", "-q", "84", "-m", "6", png, "-o", path.join(OUT, k + ".webp")]);
    console.log(k, Math.round(fs.statSync(path.join(OUT, k + ".webp")).size / 1024) + " KB");
  }
  // contact sheet: every cover at shelf size, for a look before shipping
  const imgs = keys.map(k => `<img src="data:image/png;base64,${fs.readFileSync(path.join(TMP, k + ".png")).toString("base64")}">`).join("");
  await page.setViewportSize({ width: 1500, height: 1200 });
  await page.setContent(`<body style="margin:0;padding:20px;background:#111;display:grid;grid-template-columns:repeat(6,1fr);gap:18px">
<style>img{width:100%;border-radius:3px 8px 8px 3px;box-shadow:0 10px 24px rgba(0,0,0,.7)}</style>${imgs}</body>`);
  await page.screenshot({ path: path.join(TMP, "sheet.png"), fullPage: true });
  console.log("sheet:", path.join(TMP, "sheet.png"));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
