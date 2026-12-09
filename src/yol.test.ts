import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { YolHatasi, bosAd, ciktiYollari, guvenliYaz, guvenliYol, okunacakDosya } from "./yol.js";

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

test("kök içindeki KIRIK sembolik bağ ile kök dışına yazılamaz", () => {
  symlinkSync(join(dis, "yeni.png"), join(kok, "kirik.png"));
  assert.throws(() => guvenliYol(join(kok, "kirik.png"), [kok]), YolHatasi);
  assert.throws(() => ciktiYollari(join(kok, "kirik.png"), 1, [kok]), YolHatasi);
  symlinkSync(join(dis, "yok-klasor"), join(kok, "kirikdizin"));
  assert.throws(() => guvenliYol(join(kok, "kirikdizin/a.png"), [kok]), YolHatasi);
  assert.equal(existsSync(join(dis, "yeni.png")), false);
});

test("bosAd kırık bağı dolu sayar", () => {
  assert.equal(bosAd(join(kok, "kirik.png")), join(kok, "kirik-2.png"));
});

test("guvenliYaz: hedef arada bağa çevrilirse ya da doluysa yazmaz", () => {
  const gecici = join(tmp, "gecici.bin");
  writeFileSync(gecici, "veri");
  const hedef = join(kok, "z/son.png");
  mkdirSync(join(kok, "z"), { recursive: true });
  guvenliYaz(gecici, hedef, [kok]);
  assert.equal(readFileSync(hedef, "utf8"), "veri");
  assert.throws(() => guvenliYaz(gecici, hedef, [kok])); // dolu
  const hedef2 = join(kok, "z/son2.png");
  symlinkSync(join(dis, "kacak.png"), hedef2); // denetimden sonra bağ konmuş gibi
  assert.throws(() => guvenliYaz(gecici, hedef2, [kok]));
  assert.equal(existsSync(join(dis, "kacak.png")), false);
  unlinkSync(hedef2);
});
