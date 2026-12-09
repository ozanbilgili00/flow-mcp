/**
 * Gerçek Flow'a karşı elle ölçüm: `npm run olcum -- durum` ya da
 * `npm run olcum -- uret <prompt-dosyası> <ad> <çıktı-yolu>`.
 * MCP'ye bağlamadan aynı kodu dener. Kotayı boşa harcamamak için gerçek kuyruk öğesiyle çalıştırılır.
 */
import { readFileSync } from "node:fs";
import { KOKLER } from "./ayar.js";
import { uret } from "./flow.js";
import { klasorBul, promptlariAyristir } from "./promptlar.js";
import { isOzeti, kuyrukBaslat } from "./isler.js";
import { join } from "node:path";
import { kapat, oturumDurumu, sayfa } from "./tarayici.js";
import { ciktiYollari, okunacakDosya } from "./yol.js";

const [komut, ...arg] = process.argv.slice(2);
try {
  if (komut === "durum") {
    console.log("oturum:", await oturumDurumu(await sayfa()));
  } else if (komut === "uret" && arg.length >= 3) {
    const [dosya, ad, cikti, ...refler] = arg as [string, string, string, ...string[]];
    const k = promptlariAyristir(readFileSync(dosya, "utf8")).find((x) => x.ad === ad);
    if (!k) throw new Error(`Prompt yok: ${ad}`);
    const s = await uret({ prompt: k.prompt, yollar: ciktiYollari(cikti, 1, KOKLER), oran: k.oran, model: "Nano Banana 3", cozunurluk: "2k", dusunme: "Orta", referanslar: refler.map((r) => okunacakDosya(r, KOKLER)) });
    console.log(JSON.stringify(s, null, 2));
  } else if (komut === "kuyruk" && arg.length >= 3) {
    const [dosya, kok, ...adlar] = arg as [string, string, ...string[]];
    const esleme = { el: "modeller/el", ayak: "modeller/ayak", gogus: "modeller/gogus", kol: "modeller/kol", "urun-canta": "urunler/canta", "urun-ayakkabi": "urunler/ayakkabi", yakin: "sablonlar", kaide: "sablonlar", serme: "sablonlar", birakma: "sablonlar" };
    const k = promptlariAyristir(readFileSync(dosya, "utf8")).filter((x) => adlar.includes(x.ad));
    const is = kuyrukBaslat(k.map((x) => ({ ad: x.ad, calistir: async () => (await uret({ prompt: x.prompt, yollar: ciktiYollari(join(kok, klasorBul(x.ad, esleme) ?? "", `${x.ad}.png`), 1, KOKLER), oran: x.oran, model: "Nano Banana 3", cozunurluk: "2k", dusunme: "Orta", referanslar: [] })).dosyalar })));
    while (is.durum === "calisiyor") await new Promise((r) => setTimeout(r, 5000));
    console.log(isOzeti(is));
  } else {
    console.log("kullanım: durum | uret <dosya> <ad> <çıktı>");
  }
} catch (e) {
  console.error("HATA:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await kapat();
}
