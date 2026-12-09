import { randomUUID } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, readSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Locator, Page } from "playwright-core";
import { AYAR_DOSYASI, FLOW_KOKEN, FLOW_URL, KOK_KLASOR, KOKLER, type Model, type Oran, URETIM_ZAMAN_ASIMI_MS } from "./ayar.js";
import { ENGEL, RED, S, SINIR } from "./secici.js";
import { KullaniciGerekli, sayfa } from "./tarayici.js";
import { bosAd, guvenliYaz } from "./yol.js";

const log = (m: string) => console.error(`[flow-mcp] ${m}`);
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** FLOW_MCP_TANI=<klasör> verilirse adım adım ekran görüntüsü alır (hata ayıklama). */
async function tani(p: Page, ad: string): Promise<void> {
  const k = process.env.FLOW_MCP_TANI;
  if (k) await p.screenshot({ path: `${k}/${Date.now()}-${ad}.png` }).catch(() => {});
}

export class FlowHatasi extends Error {
  constructor(
    public adim: string,
    mesaj: string,
  ) {
    super(`[${adim}] ${mesaj}`);
  }
}

export interface UretimAyari {
  prompt: string;
  /** Doğrulanmış, boş çıktı yolları (adet kadar). */
  yollar: string[];
  oran: Oran;
  model: Model;
  cozunurluk: "1k" | "2k";
  dusunme: "Düşük" | "Orta" | "Yüksek";
  referanslar: string[];
}

export interface UretimSonucu {
  dosyalar: string[];
  sureSn: number;
  kredi: string | null;
}

// ---------- proje ----------

function kayitliProje(): string | null {
  try {
    const j = JSON.parse(readFileSync(AYAR_DOSYASI, "utf8")) as { projeId?: unknown };
    return typeof j.projeId === "string" && /^[0-9a-f-]{36}$/.test(j.projeId) ? j.projeId : null;
  } catch {
    return null;
  }
}

function projeKaydet(id: string): void {
  writeFileSync(AYAR_DOSYASI, JSON.stringify({ projeId: id }, null, 2), { mode: 0o600 });
}

async function engelVarMi(p: Page): Promise<void> {
  if (/accounts\.google\.com/.test(p.url())) throw new KullaniciGerekli("Google oturumu kapalı. flow_giris ile yeniden giriş yapılmalı.");
  const metin = await p.locator("body").innerText().catch(() => "");
  if (ENGEL.test(metin)) throw new KullaniciGerekli("Flow bir doğrulama/engel sayfası gösteriyor. Araç durdu; kullanıcının bakması gerek.");
}

/** Aracın kendi Flow projesini açar; yoksa yeni proje kurar ve kimliğini saklar. */
async function projeyiAc(p: Page): Promise<void> {
  const id = kayitliProje();
  if (id) {
    await p.goto(`${FLOW_KOKEN}/project/${id}`, { waitUntil: "domcontentloaded" });
    await engelVarMi(p);
    const ok = await p.locator(S.istemKutusu).first().waitFor({ state: "attached", timeout: 20_000 }).then(() => true, () => false);
    if (ok && p.url().includes(id)) return;
    // Hâlâ proje adresindeysek sayfa yüklenmemiştir (ağ): yeni proje kurup kullanıcının hesabında proje biriktirme.
    if (p.url().includes(id)) throw new FlowHatasi("proje", "Flow projesi yüklenemedi (ağ ya da Flow yavaş). Sonra tekrar dene.");
    log("kayıtlı proje bulunamadı (silinmiş olabilir), yenisi kuruluyor");
  }
  await p.goto(FLOW_URL, { waitUntil: "domcontentloaded" });
  await engelVarMi(p);
  await p.getByRole("button", { name: S.yeniProje }).or(p.getByText(S.yeniProje)).first().click();
  await p.waitForURL(/\/project\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const yeni = /\/project\/([0-9a-f-]{36})/.exec(p.url())?.[1];
  if (!yeni) throw new FlowHatasi("proje", "Yeni proje açılamadı.");
  projeKaydet(yeni);
  // Kullanıcının tanıması için ad ver (olmazsa önemli değil).
  await p
    .locator('input[aria-label="Düzenlenebilir metin"]')
    .first()
    .fill("Flow MCP", { timeout: 5_000 })
    .then(() => p.keyboard.press("Enter"))
    .catch(() => {});
  log(`yeni Flow projesi: ${yeni}`);
}

// ---------- ayarlar ----------

async function ajaniKapat(p: Page): Promise<void> {
  // Yeni projede sağda ajan sohbet paneli açılır; kapat.
  const panelKapat = p.locator('button[aria-label="Kapat"]').filter({ hasText: "right_panel_close" });
  if (await panelKapat.isVisible().catch(() => false)) await panelKapat.click();
  const anahtar = p.locator(S.ajanAnahtari).first();
  await anahtar.waitFor({ state: "visible" });
  const metin = (await anahtar.innerText()).trim();
  if (!metin.includes("spark_off")) {
    await anahtar.click();
    await bekle(500);
    if (!(await anahtar.innerText()).includes("spark_off")) throw new FlowHatasi("ajan", "Flow ajanı kapatılamadı.");
  }
}

async function menuOgesiSec(p: Page, desen: RegExp, adim: string): Promise<void> {
  const oge = p.locator(S.menuOgesi).filter({ hasText: desen }).last();
  await oge.waitFor({ state: "visible" }).catch(() => {
    throw new FlowHatasi(adim, `Menüde seçenek bulunamadı: ${desen}`);
  });
  await oge.click();
  await bekle(400);
}

async function ayarMenusu(p: Page): Promise<void> {
  if (await p.locator(S.oranDugmesi).isVisible().catch(() => false)) return;
  await p.locator(S.ayarlarTetik).first().click();
  await p.locator(S.oranDugmesi).waitFor({ state: "visible" });
}

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function radyoSec(p: Page, deger: string, adim: string): Promise<void> {
  const r = p.locator(S.radyo).filter({ hasText: new RegExp(`${kacis(deger)}\\s*$`) }).first();
  if (!(await r.count())) throw new FlowHatasi(adim, `Seçenek yok: ${deger}`);
  if ((await r.getAttribute("aria-checked")) === "true") return;
  await r.click();
  for (let i = 0; i < 10 && (await r.getAttribute("aria-checked")) !== "true"; i++) await bekle(200);
  if ((await r.getAttribute("aria-checked")) !== "true") {
    const secili = await p.locator(`${S.radyo}[aria-checked="true"]`).allTextContents();
    throw new FlowHatasi(adim, `"${deger}" seçilemedi (seçili: ${secili.join(", ")}).`);
  }
}

async function ayarla(p: Page, a: UretimAyari): Promise<string | null> {
  await ayarMenusu(p);
  await radyoSec(p, "Resim", "tür");
  // Model
  const modelMetni = (await p.locator(S.modelDugmesi).innerText()).replace(/\s+/g, " ");
  if (!modelMetni.includes(a.model)) {
    await p.locator(S.modelDugmesi).click();
    await menuOgesiSec(p, new RegExp(`${kacis(a.model)}$`), "model");
    await ayarMenusu(p);
  }
  // Oran
  const oranEtiketi = (await p.locator(S.oranDugmesi).getAttribute("aria-label")) ?? "";
  if (!oranEtiketi.endsWith(` ${a.oran}`)) {
    await p.locator(S.oranDugmesi).click();
    await menuOgesiSec(p, new RegExp(`^\\s*${kacis(a.oran)}(?!\\d)`), "oran");
    await ayarMenusu(p);
  }
  await radyoSec(p, a.cozunurluk, "çözünürlük");
  await radyoSec(p, a.dusunme, "düşünme");
  await radyoSec(p, `x${a.yollar.length}`, "adet");
  // Doğrula
  const son = (await p.locator(S.oranDugmesi).getAttribute("aria-label")) ?? "";
  if (!son.endsWith(` ${a.oran}`)) throw new FlowHatasi("oran", `Oran ayarlanamadı (görünen: ${son}).`);
  const tetik = (await p.locator(S.ayarlarTetik).first().innerText()).replace(/\s+/g, " ");
  if (!tetik.includes(a.model) || !tetik.includes(`x${a.yollar.length}`)) throw new FlowHatasi("ayar", `Ayarlar doğrulanamadı (görünen: ${tetik}).`);
  const menu = await p.locator(".cdk-overlay-container").innerText().catch(() => "");
  const kredi = S.kredi.exec(menu)?.[0] ?? null;
  await p.keyboard.press("Escape");
  await bekle(300);
  return kredi;
}

// ---------- referans ----------

async function referansEkle(p: Page, dosyalar: string[]): Promise<void> {
  // Flow akışı: medya penceresi → "Medya yükle" (kitaplığa yükler) → listeden seç → "İsteme ekle".
  for (const d of dosyalar) {
    const ad = basename(d);
    await p.locator(S.medyaEkle).first().click();
    const panel = p.locator(".cdk-overlay-container");
    const secici = p.waitForEvent("filechooser", { timeout: 10_000 });
    await panel.getByText(S.medyaYukle).first().click();
    const fc = await secici.catch(() => {
      throw new FlowHatasi("referans", "Dosya seçme penceresi açılmadı (medya menüsü değişmiş olabilir).");
    });
    await fc.setFiles(d);
    const oge = panel.getByText(ad, { exact: true }).first();
    await oge.waitFor({ timeout: 60_000 }).catch(() => {
      throw new FlowHatasi("referans", `Yüklenen görsel listede görünmedi: ${ad}`);
    });
    const ekle = panel.getByRole("button", { name: S.istemeEkle }).first();
    const t = Date.now();
    // Yükleme bitmeden "İsteme ekle" pasif kalabilir; seçip etkin olmasını bekle.
    for (;;) {
      await oge.click();
      await bekle(1500);
      if (await ekle.isEnabled().catch(() => false)) break;
      if (Date.now() - t > 90_000) throw new FlowHatasi("referans", `Yükleme bitmedi: ${ad}`);
    }
    await ekle.click();
    await bekle(1000);
  }
  if (!dosyalar.length) return;
  // Kitaplığa düşen yükleme kutuları ilerleme gösterir; bitmeden önceki kutular sayılırsa yanlış "yeni görsel" çıkar.
  const t = Date.now();
  while (S.ilerleme.test(await p.locator("main").innerText().catch(() => "")) && Date.now() - t < 90_000) await bekle(2000);
  await tani(p, "0-referans");
}

// ---------- üretim ----------

async function kutuKaynaklari(p: Page): Promise<Set<string>> {
  const srcs = await p.locator(`${S.gorselKutusu} img`).evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src));
  return new Set(srcs);
}

/** Sayfadaki kullanım sınırı uyarılarının sayısı. Uyarı kutusu yalnız oturum içinde durur
 *  (yenileyince kaybolur) ve innerText'e düşmeyebilir; getByText gölge DOM'u da tarar. */
async function sinirSayisi(p: Page): Promise<number> {
  return p.getByText(SINIR).count().catch(() => 0);
}

async function yeniKutular(p: Page, onceki: Set<string>): Promise<Locator[]> {
  const kutular = p.locator(S.kutuKapsayici);
  const n = await kutular.count();
  const yeni: Locator[] = [];
  for (let i = 0; i < n; i++) {
    const k = kutular.nth(i);
    const src = await k.locator(`${S.gorselKutusu} img`).first().evaluate((e) => {
      const img = e as HTMLImageElement;
      return img.complete && img.naturalWidth > 0 ? img.src : "";
    }).catch(() => "");
    if (src && !onceki.has(src)) yeni.push(k);
  }
  return yeni;
}

function gorselTuru(yol: string): ".png" | ".jpg" | ".webp" {
  const fd = openSync(yol, "r");
  const b = Buffer.alloc(12);
  readSync(fd, b, 0, 12, 0);
  closeSync(fd);
  if (b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return ".png";
  if (b[0] === 0xff && b[1] === 0xd8) return ".jpg";
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return ".webp";
  throw new FlowHatasi("indir", "İnen dosya görsel değil.");
}

/** İndirmeyi önce aracın özel klasörüne (700) alır, sonra hedefe doğrulanmış ve O_EXCL ile yazar. */
async function indir(p: Page, kutu: Locator, hedef: string): Promise<string> {
  await kutu.scrollIntoViewIfNeeded();
  await kutu.hover();
  await kutu.locator(S.digerSecenekler).first().click();
  await menuOgesiSec(p, S.indir, "indir");
  const inis = p.waitForEvent("download", { timeout: 60_000 });
  await menuOgesiSec(p, S.orijinalBoyut, "indir");
  const d = await inis.catch(() => {
    throw new FlowHatasi("indir", "İndirme başlamadı.");
  });
  const geciciKlasor = join(KOK_KLASOR, "gecici");
  mkdirSync(geciciKlasor, { recursive: true, mode: 0o700 });
  const gecici = join(geciciKlasor, randomUUID());
  try {
    await d.saveAs(gecici);
    if (!statSync(gecici).size) throw new FlowHatasi("indir", "İnen dosya boş.");
    const son = bosAd(hedef.replace(/\.[a-z]+$/i, gorselTuru(gecici)));
    guvenliYaz(gecici, son, KOKLER);
    return son;
  } finally {
    rmSync(gecici, { force: true });
  }
}

export async function uret(a: UretimAyari): Promise<UretimSonucu> {
  const t0 = Date.now();
  const p = await sayfa();
  await projeyiAc(p);
  await ajaniKapat(p);
  await referansEkle(p, a.referanslar);
  const kredi = await ayarla(p, a);
  // Kapalı kapı: kredi metni okunamazsa da durur (arayüz değişince sessizce kredi harcanmasın).
  if (!kredi || !/(^|\D)0 (kredi|credits?)\b/i.test(kredi)) {
    throw new FlowHatasi("kredi", kredi ? `Bu üretim kredi harcayacak (${kredi}); araç yalnız 0 kredili görsel üretir.` : "Kredi bilgisi okunamadı; arayüz değişmiş olabilir, güvenlik için durdu.");
  }

  const onceki = await kutuKaynaklari(p);
  const oncekiSinir = await sinirSayisi(p);
  const kutu = p.locator(S.istemKutusu).first();
  await kutu.click();
  await p.keyboard.press("Meta+A");
  await p.keyboard.press("Backspace");
  await p.keyboard.insertText(a.prompt);
  const yazilan = (await kutu.innerText()).trim();
  if (yazilan.length < Math.min(a.prompt.length, 50) * 0.9) throw new FlowHatasi("istem", "Prompt kutuya yazılamadı.");
  await tani(p, "1-yazildi");
  // Başlatmayı doğrula: kutu boşalır ya da ilerleme görünür. Olmazsa (prompt hâlâ kutudaysa) bir kez daha tıkla.
  const basladiMi = async () => {
    const kalan = (await kutu.innerText().catch(() => "")).trim().length;
    const ana = await p.locator("main").innerText().catch(() => "");
    return kalan < 5 || S.ilerleme.test(ana);
  };
  let basladi = false;
  for (let deneme = 0; deneme < 2 && !basladi; deneme++) {
    await p.locator(S.baslat).first().click();
    for (let i = 0; i < 15 && !basladi; i++) {
      await bekle(1000);
      basladi = await basladiMi();
    }
    if (!basladi) log(`başlat tıklaması tutmadı (deneme ${deneme + 1})`);
  }
  await tani(p, "2-baslatildi");
  if (!basladi) throw new FlowHatasi("başlat", "Üretim başlamadı (Oluşturmaya başla tıklaması iki kez tutmadı).");
  log(`üretim başladı (${a.yollar.length} görsel, ${a.oran})`);

  // Bekle: yeni görseller yüklenene, hata ya da engel çıkana kadar.
  let yeni: Locator[] = [];
  while (Date.now() - t0 < URETIM_ZAMAN_ASIMI_MS) {
    await bekle(3000);
    await engelVarMi(p);
    yeni = await yeniKutular(p, onceki);
    if (yeni.length >= a.yollar.length) break;
    if ((await sinirSayisi(p)) > oncekiSinir) {
      await tani(p, "3-sinir");
      throw new KullaniciGerekli("Flow kullanım sınırına ulaşıldı (ödeme alınmadı). Sınır yenilenince kuyruğu tekrar başlat.");
    }
    const metin = await p.locator("main").innerText().catch(() => "");
    const red = RED.exec(metin);
    if (red && !S.ilerleme.test(metin)) {
      await tani(p, "3-red");
      const i = red.index ?? 0;
      log(`ret metni bağlamı: ${metin.slice(Math.max(0, i - 120), i + 120).replace(/\s+/g, " ")}`);
      throw new FlowHatasi("üretim", `Flow üretmedi: "${red[0]}" (içerik reddi ya da sınır olabilir).`);
    }
  }
  if (yeni.length < a.yollar.length) {
    await tani(p, "3-zaman-asimi");
    throw new FlowHatasi("üretim", `${Math.round(URETIM_ZAMAN_ASIMI_MS / 1000)} sn içinde bitmedi (${yeni.length}/${a.yollar.length} görsel hazır).`);
  }
  await bekle(1500);

  const dosyalar: string[] = [];
  for (let i = 0; i < a.yollar.length; i++) {
    const hedef = a.yollar[i]!;
    dosyalar.push(await indir(p, yeni[i]!, hedef));
  }
  return { dosyalar, sureSn: Math.round((Date.now() - t0) / 1000), kredi };
}
