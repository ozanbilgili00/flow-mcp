import assert from "node:assert/strict";
import { test } from "node:test";
import { klasorBul, oranBul, promptlariAyristir } from "./promptlar.js";

const ornek = `# Başlık

## 1. El
Durum: açıklama

### el-kadin-1 (bitti)
\`\`\`
Hands prompt. Square 1:1 image.
\`\`\`

### ayak-kadin-2
\`\`\`
Feet prompt, Vertical 3:4 image.
\`\`\`

### kaide-05-beton (Beton Silindir)
\`\`\`
Scene prompt 3:4.
\`\`\`

### kaide-06-kil (Kil Küp) (bitti)
\`\`\`
Done scene.
\`\`\`

### Kötü Ad!
\`\`\`
atlanır
\`\`\`

### bos
\`\`\`

\`\`\`
`;

test("başlık + blok ayrıştırılır, bitti işareti ve oran okunur", () => {
  const k = promptlariAyristir(ornek);
  assert.deepEqual(
    k.map((x) => [x.ad, x.bitti, x.oran]),
    [
      ["el-kadin-1", true, "1:1"],
      ["ayak-kadin-2", false, "3:4"],
      ["kaide-05-beton", false, "3:4"],
      ["kaide-06-kil", true, "1:1"],
    ],
  );
  assert.equal(k[1]!.prompt, "Feet prompt, Vertical 3:4 image.");
});

test("oran yoksa ya da listede değilse 1:1", () => {
  assert.equal(oranBul("no ratio here"), "1:1");
  assert.equal(oranBul("at 10:30 am"), "1:1");
  assert.equal(oranBul("portrait 4:5 crop"), "4:5");
});

test("klasör eşlemesi en uzun öneki seçer, kısmi kelimeyi eşlemez", () => {
  const e = { urun: "urunler", "urun-canta": "urunler/canta", el: "modeller/el" };
  assert.equal(klasorBul("urun-canta-1", e), "urunler/canta");
  assert.equal(klasorBul("urun-ayakkabi-2", e), "urunler");
  assert.equal(klasorBul("el-kadin-3", e), "modeller/el");
  assert.equal(klasorBul("elbise-1", e), null);
});
