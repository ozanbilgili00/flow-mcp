import { homedir } from "node:os";
import { join, resolve } from "node:path";

/** Tüm ayarlar burada; başka dosya ortam değişkeni okumaz (B-01). Sır yok. */
const ev = homedir();
const genislet = (p: string) => resolve(p.startsWith("~/") ? join(ev, p.slice(2)) : p);

/** Aracın kendi klasörü: profil + ayar.json. Kullanıcının normal Chrome profiline dokunulmaz. */
export const KOK_KLASOR = genislet(process.env.FLOW_MCP_KLASOR ?? "~/.flow-mcp");
export const PROFIL = join(KOK_KLASOR, "profil");
export const AYAR_DOSYASI = join(KOK_KLASOR, "ayar.json");

/** Görsel yazılabilecek kökler (":" ile ayrılmış). Bunların dışına dosya yazılmaz. */
export const KOKLER: string[] = (process.env.FLOW_MCP_KOKLER ?? "~/Desktop/APP EKRANLARI")
  .split(":")
  .filter(Boolean)
  .map(genislet);

export const CHROME_UYGULAMA = "Google Chrome";
export const FLOW_URL = "https://flow.google.com/";
export const FLOW_KOKEN = "https://flow.google.com";

/** FLOW_MCP_HEADLESS=0 → pencere açık çalışır (hata ayıklama). */
export const HEADLESS = process.env.FLOW_MCP_HEADLESS !== "0";

/** Tarayıcı bu kadar boşta kalınca kapanır. */
export const BOSTA_KAPAT_MS = 10 * 60_000;
/** Tek üretimin en uzun süresi. */
/** Tek üretimin bekleme sınırı; FLOW_MCP_URETIM_SN ile 60-900 sn arası ayarlanır (çok panelli görseller uzun sürebilir). */
const uretimSn = Number(process.env.FLOW_MCP_URETIM_SN);
export const URETIM_ZAMAN_ASIMI_MS = (Number.isFinite(uretimSn) && uretimSn >= 60 && uretimSn <= 900 ? uretimSn : 180) * 1000;
/** Sayfa adımları (yükleme, menü) için zaman aşımı. */
export const ADIM_ZAMAN_ASIMI_MS = 30_000;
/** Kuyrukta iki üretim arası bekleme. */
export const KUYRUK_ARASI_MS = 6_000;

export const PROMPT_UZUNLUK = 4000;
export const ORANLAR = ["1:1", "3:4", "4:5", "2:3", "9:16", "4:3", "3:2", "5:4", "16:9", "21:9"] as const;
export const MODELLER = ["Nano Banana 3", "Nano Banana 2.1", "Nano Banana 2 Lite"] as const;
export type Oran = (typeof ORANLAR)[number];
export type Model = (typeof MODELLER)[number];
