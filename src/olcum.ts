/**
 * Gerçek Flow'a karşı elle ölçüm: `npm run olcum -- durum` ya da
 * `npm run olcum -- uret <prompt-dosyası> <ad> <çıktı-yolu>`.
 * MCP'ye bağlamadan aynı kodu dener. Kotayı boşa harcamamak için gerçek kuyruk öğesiyle çalıştırılır.
 */
import { readFileSync } from "node:fs";
import { KOKLER } from "./ayar.js";
import { uret } from "./flow.js";
import { promptlariAyristir } from "./promptlar.js";
import { kapat, oturumDurumu, sayfa } from "./tarayici.js";
import { ciktiYollari } from "./yol.js";

const [komut, ...arg] = process.argv.slice(2);
try {
  if (komut === "durum") {
    console.log("oturum:", await oturumDurumu(await sayfa()));
  } else if (komut === "uret" && arg.length === 3) {
    const [dosya, ad, cikti] = arg as [string, string, string];
    const k = promptlariAyristir(readFileSync(dosya, "utf8")).find((x) => x.ad === ad);
    if (!k) throw new Error(`Prompt yok: ${ad}`);
    const s = await uret({ prompt: k.prompt, yollar: ciktiYollari(cikti, 1, KOKLER), oran: k.oran, model: "Nano Banana 3", cozunurluk: "2k", dusunme: "Orta", referanslar: [] });
    console.log(JSON.stringify(s, null, 2));
  } else {
    console.log("kullanım: durum | uret <dosya> <ad> <çıktı>");
  }
} catch (e) {
  console.error("HATA:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await kapat();
}
