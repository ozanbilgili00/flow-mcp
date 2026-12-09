import { existsSync, lstatSync, mkdirSync, realpathSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";

export class YolHatasi extends Error {}

function kokIcinde(yol: string, kok: string): boolean {
  const r = relative(kok, yol);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
}

/** Var olan en yakın üst klasörün gerçek yolu (sembolik bağlar çözülmüş). */
function gercekUst(yol: string): { gercek: string; kalan: string[] } {
  const kalan: string[] = [];
  let p = yol;
  while (!existsSync(p)) {
    kalan.unshift(basename(p));
    const ust = dirname(p);
    if (ust === p) break;
    p = ust;
  }
  return { gercek: realpathSync(p), kalan };
}

/**
 * Model girdisinden gelen yolu doğrular: mutlak olmalı, izinli köklerden birinin içinde kalmalı
 * (sembolik bağ çözüldükten sonra da), kendisi sembolik bağ olmamalı.
 */
export function guvenliYol(girdi: string, kokler: string[]): string {
  if (!girdi || girdi.includes("\0")) throw new YolHatasi("Geçersiz yol.");
  if (!isAbsolute(girdi)) throw new YolHatasi(`Yol mutlak olmalı: ${girdi}`);
  const yol = resolve(girdi);
  const gercekKokler = kokler.filter((k) => existsSync(k)).map((k) => realpathSync(k));
  const { gercek, kalan } = gercekUst(yol);
  const son = join(gercek, ...kalan);
  if (!gercekKokler.some((k) => kokIcinde(son, k))) {
    throw new YolHatasi(`Yol izinli köklerin dışında: ${girdi} (izinli: ${kokler.join(", ")})`);
  }
  if (existsSync(son) && lstatSync(son).isSymbolicLink()) throw new YolHatasi(`Sembolik bağa yazılmaz: ${girdi}`);
  return son;
}

/** Var olan dosyanın üstüne yazmamak için boş bir ad bulur: a.png, a-2.png, a-3.png … */
export function bosAd(yol: string): string {
  if (!existsSync(yol)) return yol;
  const uzanti = extname(yol);
  const govde = yol.slice(0, yol.length - uzanti.length);
  for (let i = 2; i < 1000; i++) {
    const aday = `${govde}-${i}${uzanti}`;
    if (!existsSync(aday)) return aday;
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
