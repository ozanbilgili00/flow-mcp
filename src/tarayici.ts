import { spawn } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, readlinkSync } from "node:fs";
import { join } from "node:path";
import { type BrowserContext, type Page, chromium } from "playwright-core";
import { ADIM_ZAMAN_ASIMI_MS, BOSTA_KAPAT_MS, CHROME_UYGULAMA, FLOW_URL, HEADLESS, KOK_KLASOR, PROFIL } from "./ayar.js";

export class KullaniciGerekli extends Error {}

const log = (m: string) => console.error(`[flow-mcp] ${m}`);

export function profilHazirla(): void {
  mkdirSync(PROFIL, { recursive: true });
  chmodSync(KOK_KLASOR, 0o700);
  chmodSync(PROFIL, 0o700);
}

/**
 * Chrome profili kullanırken `SingletonLock -> <makine>-<pid>` bağını bırakır; SIGTERM ile kapanınca bağ kalabilir.
 * Kilitli sayılması için bağdaki süreç yaşıyor olmalı.
 */
export function profilKilitli(): boolean {
  try {
    const yol = join(PROFIL, "SingletonLock");
    if (!lstatSync(yol).isSymbolicLink()) return false;
    const pid = Number(/-(\d+)$/.exec(readlinkSync(yol))?.[1]);
    if (!Number.isInteger(pid) || pid <= 0) return true;
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === "EPERM";
    }
  } catch {
    return false;
  }
}

let baglamVar: BrowserContext | null = null;
let bostaZamanlayici: NodeJS.Timeout | null = null;

/**
 * Kullanıcının Google'a kendisinin girmesi için bu profille NORMAL (otomasyonsuz) bir Chrome penceresi açar.
 * Sabit argümanlar, kabuk yok. Araç şifre görmez, çerez okumaz.
 */
export async function girisPenceresiAc(): Promise<string> {
  if (baglamVar) await kapat();
  profilHazirla();
  if (profilKilitli()) return "Bot profili zaten açık bir Chrome penceresinde. Girişi orada tamamla ve pencereyi kapat.";
  await new Promise<void>((ok, hata) => {
    const c = spawn("/usr/bin/open", ["-na", CHROME_UYGULAMA, "--args", `--user-data-dir=${PROFIL}`, "--no-first-run", "--no-default-browser-check", FLOW_URL], {
      stdio: "ignore",
    });
    c.on("error", hata);
    c.on("exit", (kod) => (kod === 0 ? ok() : hata(new Error(`open çıkış kodu ${kod}`))));
  });
  return "Bot için ayrı bir Chrome penceresi açıldı. Google hesabınla Flow'a giriş yap, Flow ana sayfası görününce bu pencere öndeyken Cmd+Q ile kapat (ayrı bir Chrome kopyası olduğu için yalnız o kapanır, normal Chrome'un açık kalır). Sonra flow_durum ile kontrol et.";
}

function bostaSay(): void {
  if (bostaZamanlayici) clearTimeout(bostaZamanlayici);
  bostaZamanlayici = setTimeout(() => void kapat(), BOSTA_KAPAT_MS);
  bostaZamanlayici.unref();
}

/** Tarayıcıyı (gerekirse) açar. Profil başka bir Chrome'da açıksa durur. */
export async function baglam(): Promise<BrowserContext> {
  bostaSay();
  if (baglamVar) return baglamVar;
  if (!existsSync(PROFIL)) throw new KullaniciGerekli("Bot profili yok. Önce flow_giris ile Google'a giriş yapılmalı.");
  if (profilKilitli()) throw new KullaniciGerekli("Bot profili açık bir Chrome penceresinde (giriş penceresi kapatılmamış olabilir). O pencereyi kapat ve tekrar dene.");
  log(`tarayıcı açılıyor (headless=${HEADLESS})`);
  const b = await chromium.launchPersistentContext(PROFIL, {
    channel: "chrome",
    headless: HEADLESS,
    viewport: { width: 1600, height: 1000 },
    acceptDownloads: true,
    locale: "tr-TR",
    // Playwright macOS'ta varsayılan olarak sahte anahtar zinciri kullanır; o zaman Chrome, giriş penceresinin
    // gerçek anahtar zinciriyle şifrelediği Google çerezlerini çözemez ve DÜŞÜRÜR (2026-12-09'da oturumu sildi).
    ignoreDefaultArgs: ["--use-mock-keychain"],
  });
  b.setDefaultTimeout(ADIM_ZAMAN_ASIMI_MS);
  b.on("close", () => {
    baglamVar = null;
  });
  baglamVar = b;
  return b;
}

export async function kapat(): Promise<void> {
  const b = baglamVar;
  baglamVar = null;
  if (bostaZamanlayici) clearTimeout(bostaZamanlayici);
  if (b) await Promise.race([b.close().catch(() => {}), new Promise((r) => setTimeout(r, 10_000))]);
}

export async function sayfa(): Promise<Page> {
  const b = await baglam();
  return b.pages()[0] ?? (await b.newPage());
}

export type Oturum = "acik" | "kapali" | "bilinmiyor";

/** Flow ana sayfasını açıp oturumun durumunu söyler. */
export async function oturumDurumu(p: Page): Promise<Oturum> {
  await p.goto(FLOW_URL, { waitUntil: "domcontentloaded" });
  const yeniProje = p.getByText(/Yeni proje|New project/i).first();
  const girisDugmesi = p.getByRole("button", { name: /Oturum aç|Sign in|Flow ile oluştur|Create with Flow/i }).first();
  const sonuc = await Promise.race([
    yeniProje.waitFor({ state: "visible" }).then(() => "acik" as const),
    girisDugmesi.waitFor({ state: "visible" }).then(() => "kapali" as const),
    p.waitForURL(/accounts\.google\.com/).then(() => "kapali" as const),
    new Promise<"bilinmiyor">((ok) => setTimeout(() => ok("bilinmiyor"), 20_000)),
  ]).catch(() => "bilinmiyor" as const);
  return sonuc;
}

/** Tek seferde tek üretim: Flow'a sıra ile gidilir. */
let zincir: Promise<unknown> = Promise.resolve();
let bekleyen = 0;
export const EN_COK_BEKLEYEN = 8;
export function bekleyenIs(): number {
  return bekleyen;
}
export function sirayla<T>(is: () => Promise<T>): Promise<T> {
  if (bekleyen >= EN_COK_BEKLEYEN) return Promise.reject(new Error(`Sırada zaten ${bekleyen} iş var; çok sayıda görsel için flow_kuyruk kullan.`));
  bekleyen++;
  const sonuc = zincir.then(is, is).finally(() => {
    bekleyen--;
  });
  zincir = sonuc.catch(() => {});
  return sonuc;
}
