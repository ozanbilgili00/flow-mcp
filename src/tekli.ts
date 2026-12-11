/**
 * Başka uygulamaların alt süreç olarak çağırdığı tek üretim komutu: `tsx src/tekli.ts`.
 * Girdi stdin'den tek JSON: {"prompt": "...", "oran": "3:4", "cikti": "/mutlak/yol.png", "referanslar": ["/mutlak/ref.jpg"]}.
 * Çıktı stdout'a tek satır JSON: {"durum":"tamam","dosyalar":[...],"sure_sn":n} ya da {"durum":"hata","tur":"...","mesaj":"..."}.
 * Günlük satırları stderr'e gider. Yol kuralları MCP aracıyla aynı (FLOW_MCP_KOKLER dışına yazılmaz, oradan dışarı okunmaz).
 */
import { ORANLAR, type Oran, KOKLER, PROMPT_UZUNLUK } from "./ayar.js";
import { FlowHatasi, uret } from "./flow.js";
import { KullaniciGerekli, kapat } from "./tarayici.js";
import { YolHatasi, ciktiYollari, okunacakDosya } from "./yol.js";

type HataTuru = "girdi" | "yol" | "mesgul" | "giris" | "engel" | "sinir" | "red" | "zaman" | "kredi" | "diger";

const EN_COK_GIRDI = 200_000;
const EN_COK_REFERANS = 8;

async function stdinOku(): Promise<string> {
  let veri = "";
  for await (const parca of process.stdin) {
    veri += parca;
    if (veri.length > EN_COK_GIRDI) throw new Error("Girdi çok büyük.");
  }
  return veri;
}

function hataTuru(e: unknown): HataTuru {
  const m = e instanceof Error ? e.message : String(e);
  if (e instanceof YolHatasi) return "yol";
  if (e instanceof KullaniciGerekli) {
    if (/kullanım sınırı/i.test(m)) return "sinir";
    if (/profili açık|profili yok/i.test(m)) return /yok/.test(m) ? "giris" : "mesgul";
    if (/oturumu kapalı/i.test(m)) return "giris";
    if (/doğrulama|engel/i.test(m)) return "engel";
    return "diger";
  }
  if (e instanceof FlowHatasi) {
    if (e.adim === "kredi") return "kredi";
    if (/Flow üretmedi/.test(m)) return "red";
    if (/içinde bitmedi/.test(m)) return "zaman";
  }
  return "diger";
}

function yaz(nesne: object): void {
  process.stdout.write(`${JSON.stringify(nesne)}\n`);
}

try {
  const g = JSON.parse(await stdinOku()) as Record<string, unknown>;
  const prompt = typeof g.prompt === "string" ? g.prompt.trim() : "";
  const oran = g.oran as Oran;
  const cikti = typeof g.cikti === "string" ? g.cikti : "";
  const refler = Array.isArray(g.referanslar) ? g.referanslar : [];
  if (!prompt || prompt.length > PROMPT_UZUNLUK) throw new TypeError(`Prompt boş ya da ${PROMPT_UZUNLUK} karakterden uzun.`);
  if (!ORANLAR.includes(oran)) throw new TypeError(`Geçersiz oran: ${String(g.oran)}`);
  if (refler.length > EN_COK_REFERANS || refler.some((r) => typeof r !== "string")) throw new TypeError("Referans listesi geçersiz.");
  const s = await uret({
    prompt,
    yollar: ciktiYollari(cikti, 1, KOKLER),
    oran,
    model: "Nano Banana 3",
    cozunurluk: "2k",
    dusunme: "Orta",
    referanslar: (refler as string[]).map((r) => okunacakDosya(r, KOKLER)),
  });
  yaz({ durum: "tamam", dosyalar: s.dosyalar, sure_sn: s.sureSn });
} catch (e) {
  const tur: HataTuru = e instanceof TypeError || e instanceof SyntaxError ? "girdi" : hataTuru(e);
  yaz({ durum: "hata", tur, mesaj: e instanceof Error ? e.message : String(e) });
  process.exitCode = 1;
} finally {
  await kapat();
}
