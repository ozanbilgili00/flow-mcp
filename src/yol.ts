import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, realpathSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";

export class YolHatasi extends Error {}

function kokIcinde(yol: string, kok: string): boolean {
  const r = relative(kok, yol);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
}

/** Kırık sembolik bağ da "var" sayılır (existsSync onu yok sayar). */
function varMi(p: string): boolean {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

/** Var olan en yakın üst klasörün gerçek yolu (sembolik bağlar çözülmüş). Kırık bağda reddeder. */
function gercekUst(yol: string): { gercek: string; kalan: string[] } {
  const kalan: string[] = [];
  let p = yol;
  while (!varMi(p)) {
    kalan.unshift(basename(p));
    const ust = dirname(p);
    if (ust === p) break;
    p = ust;
  }
  try {
    return { gercek: realpathSync(p), kalan };
  } catch {
    throw new YolHatasi(`Yol kırık bir sembolik bağ içeriyor: ${p}`);
  }
}

/**
 * Model girdisinden gelen yolu doğrular: mutlak olmalı, izinli köklerden birinin içinde kalmalı
 * (sembolik bağ çözüldükten sonra da), kendisi sembolik bağ olmamalı.
 */
export function guvenliYol(girdi: string, kokler: string[]): string {
  if (!girdi || girdi.includes("\0")) throw new YolHatasi("Geçersiz yol.");
  if (!isAbsolute(girdi)) throw new YolHatasi(`Yol mutlak olmalı: ${girdi}`);
  const yol = resolve(girdi);
  if (varMi(yol) && lstatSync(yol).isSymbolicLink()) throw new YolHatasi(`Sembolik bağa yazılmaz/okunmaz: ${girdi}`);
  const gercekKokler = kokler.filter((k) => existsSync(k)).map((k) => realpathSync(k));
  const { gercek, kalan } = gercekUst(yol);
  const son = join(gercek, ...kalan);
  if (!gercekKokler.some((k) => kokIcinde(son, k))) {
    throw new YolHatasi(`Yol izinli köklerin dışında: ${girdi} (izinli: ${kokler.join(", ")})`);
  }
  return son;
}

/** Var olan dosyanın üstüne yazmamak için boş bir ad bulur: a.png, a-2.png, a-3.png … */
export function bosAd(yol: string): string {
  if (!varMi(yol)) return yol;
  const uzanti = extname(yol);
  const govde = yol.slice(0, yol.length - uzanti.length);
  for (let i = 2; i < 1000; i++) {
    const aday = `${govde}-${i}${uzanti}`;
    if (!varMi(aday)) return aday;
  }
  throw new YolHatasi(`Boş dosya adı bulunamadı: ${yol}`);
}

/** Çıktı yolu: doğrula, uzantıyı .png yap, klasörü kur, boş ad seç. `adet>1` ise -1, -2 … ekler. */
export function ciktiYollari(girdi: string, adet: number, kokler: string[]): string[] {
  const temel = guvenliYol(girdi, kokler);
  const uzanti = extname(temel).toLowerCase();
  const govde = [".png", ".jpg", ".jpeg", ".webp"].includes(uzanti) ? temel.slice(0, -uzanti.length) : temel;
  mkdirSync(dirname(govde), { recursive: true });
  const yollar: string[] = [];
  for (let i = 1; i <= adet; i++) {
    const ad = adet === 1 ? `${govde}.png` : `${govde}-${i}.png`;
    yollar.push(bosAd(ad));
  }
  return yollar;
}

/** Okunacak dosya (referans görsel): kök içinde, var olan, normal dosya. */
export function okunacakDosya(girdi: string, kokler: string[]): string {
  const yol = guvenliYol(girdi, kokler);
  if (!existsSync(yol) || !lstatSync(yol).isFile()) throw new YolHatasi(`Dosya yok: ${girdi}`);
  if (![".png", ".jpg", ".jpeg", ".webp"].includes(extname(yol).toLowerCase())) {
    throw new YolHatasi(`Yalnız png/jpg/webp referans olabilir: ${girdi}`);
  }
  return yol;
}

/**
 * Geçici dosyayı hedefe taşır: yazma anında yolu YENİDEN doğrular (denetim ile yazma arasında dakikalar geçer)
 * ve O_EXCL ile kopyalar; hedef bu arada oluşmuşsa ya da sembolik bağ konmuşsa (kırık olsa bile) yazmaz.
 */
export function guvenliYaz(gecici: string, hedef: string, kokler: string[]): void {
  const dogru = guvenliYol(hedef, kokler);
  if (dogru !== hedef) throw new YolHatasi(`Hedef yol değişmiş: ${hedef}`);
  mkdirSync(dirname(hedef), { recursive: true });
  if (guvenliYol(hedef, kokler) !== hedef) throw new YolHatasi(`Hedef yol değişmiş: ${hedef}`);
  copyFileSync(gecici, hedef, constants.COPYFILE_EXCL);
}
