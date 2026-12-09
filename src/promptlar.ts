import type { Oran } from "./ayar.js";
import { ORANLAR } from "./ayar.js";

export interface PromptKaydi {
  ad: string;
  prompt: string;
  bitti: boolean;
  oran: Oran;
}

const AD = /^[a-z0-9][a-z0-9-]{0,60}$/;

/**
 * PROMPTLAR.md biçimi: `### <ad>`, `### <ad> (bitti)` ya da `### <ad> (Açıklama)` başlığı, hemen ardından üçlü tırnaklı blok.
 * Başka başlık ve metin yok sayılır. Ad yalnız küçük harf, rakam ve tire olabilir (dosya adı olur).
 */
export function promptlariAyristir(metin: string): PromptKaydi[] {
  const sonuc: PromptKaydi[] = [];
  const re = /^###\s+(\S+)((?:[ \t]+\([^)\n]*\))*)[ \t]*\n```[^\n]*\n([\s\S]*?)\n```/gm;
  for (const m of metin.matchAll(re)) {
    const ad = m[1]!;
    if (!AD.test(ad)) continue;
    const prompt = m[3]!.trim();
    if (!prompt) continue;
    sonuc.push({ ad, prompt, bitti: /\(bitti\)/i.test(m[2] ?? ""), oran: oranBul(prompt) });
  }
  return sonuc;
}

/** Prompttaki "Square 1:1 image" / "Vertical 3:4" gibi ifadeden oranı bulur; yoksa 1:1. */
export function oranBul(prompt: string): Oran {
  for (const m of prompt.matchAll(/\b(\d{1,2}:\d{1,2})\b/g)) {
    if ((ORANLAR as readonly string[]).includes(m[1]!)) return m[1] as Oran;
  }
  return "1:1";
}

/** Ad öneki → alt klasör. En uzun eşleşen önek kazanır. Eşleşme yoksa null. */
export function klasorBul(ad: string, esleme: Record<string, string>): string | null {
  const onekler = Object.keys(esleme).sort((a, b) => b.length - a.length);
  const o = onekler.find((k) => ad === k || ad.startsWith(`${k}-`));
  return o === undefined ? null : esleme[o]!;
}
