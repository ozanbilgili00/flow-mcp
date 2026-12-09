import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { YolHatasi, bosAd, ciktiYollari, guvenliYol, okunacakDosya } from "./yol.js";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "flow-mcp-test-")));
const kok = join(tmp, "kok");
const dis = join(tmp, "dis");
mkdirSync(kok);
mkdirSync(dis);
symlinkSync(dis, join(kok, "kacis"));
writeFileSync(join(dis, "gizli.png"), "x");
symlinkSync(join(dis, "gizli.png"), join(kok, "bag.png"));

test("kök içindeki yol kabul edilir, henüz olmayan alt klasör de", () => {
  assert.equal(guvenliYol(join(kok, "a/b/c.png"), [kok]), join(kok, "a/b/c.png"));
});

test("göreli yol, .. ile kaçış ve kök dışı reddedilir", () => {
  assert.throws(() => guvenliYol("a.png", [kok]), YolHatasi);
  assert.throws(() => guvenliYol(join(kok, "../dis/a.png"), [kok]), YolHatasi);
  assert.throws(() => guvenliYol("/etc/passwd", [kok]), YolHatasi);
  assert.throws(() => guvenliYol(join(kok, "a\0.png"), [kok]), YolHatasi);
});

test("sembolik bağ klasörüyle dışarı kaçış reddedilir", () => {
  assert.throws(() => guvenliYol(join(kok, "kacis/yeni.png"), [kok]), YolHatasi);
});

test("sembolik bağ dosyaya yazılmaz", () => {
  assert.throws(() => guvenliYol(join(kok, "bag.png"), [kok]), YolHatasi);
});

test("kök adının ön eki başka klasöre izin vermez (kok vs kok2)", () => {
  mkdirSync(join(tmp, "kok2"), { recursive: true });
  assert.throws(() => guvenliYol(join(tmp, "kok2/a.png"), [kok]), YolHatasi);
});

test("bosAd üstüne yazmaz", () => {
  const d = join(kok, "x.png");
  writeFileSync(d, "1");
  assert.equal(bosAd(d), join(kok, "x-2.png"));
  writeFileSync(join(kok, "x-2.png"), "1");
  assert.equal(bosAd(d), join(kok, "x-3.png"));
});

test("ciktiYollari uzantıyı png yapar, adet>1 numaralar, klasörü kurar", () => {
  assert.deepEqual(ciktiYollari(join(kok, "y/el.jpg"), 1, [kok]), [join(kok, "y/el.png")]);
  assert.deepEqual(ciktiYollari(join(kok, "y/el"), 2, [kok]), [join(kok, "y/el-1.png"), join(kok, "y/el-2.png")]);
});

test("okunacakDosya: yok, kök dışı ve görsel olmayan reddedilir", () => {
  writeFileSync(join(kok, "r.png"), "1");
  writeFileSync(join(kok, "r.txt"), "1");
  assert.equal(okunacakDosya(join(kok, "r.png"), [kok]), join(kok, "r.png"));
  assert.throws(() => okunacakDosya(join(kok, "yok.png"), [kok]), YolHatasi);
  assert.throws(() => okunacakDosya(join(kok, "r.txt"), [kok]), YolHatasi);
  assert.throws(() => okunacakDosya(join(dis, "gizli.png"), [kok]), YolHatasi);
});
