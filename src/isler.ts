import { randomUUID } from "node:crypto";
import { KUYRUK_ARASI_MS } from "./ayar.js";
import { FlowHatasi } from "./flow.js";
import { KullaniciGerekli } from "./tarayici.js";

export type IsDurumu = "calisiyor" | "bitti" | "durdu" | "iptal";

export interface KuyrukOgesi {
  ad: string;
  calistir: () => Promise<string[]>;
}

export interface Is {
  id: string;
  durum: IsDurumu;
  baslangic: number;
  toplam: number;
  biten: { ad: string; dosyalar: string[] }[];
  hatali: { ad: string; hata: string }[];
  siradaki: string | null;
  durmaNedeni: string | null;
  iptalIstendi: boolean;
}

const isler = new Map<string, Is>();

/** Kuyruğu arka planda sırayla çalıştırır. Oturum/engel hatası gelirse tüm iş durur; tekil üretim hatası atlanır. */
export function kuyrukBaslat(ogeler: KuyrukOgesi[]): Is {
  const calisan = [...isler.values()].find((i) => i.durum === "calisiyor");
  if (calisan) throw new Error(`Zaten çalışan bir kuyruk var: ${calisan.id}`);
  const is: Is = {
    id: randomUUID().slice(0, 8),
    durum: "calisiyor",
    baslangic: Date.now(),
    toplam: ogeler.length,
    biten: [],
    hatali: [],
    siradaki: ogeler[0]?.ad ?? null,
    durmaNedeni: null,
    iptalIstendi: false,
  };
  isler.set(is.id, is);
  void (async () => {
    let ardisikHata = 0;
    for (let i = 0; i < ogeler.length; i++) {
      const o = ogeler[i]!;
      if (is.iptalIstendi) {
        is.durum = "iptal";
        break;
      }
      is.siradaki = o.ad;
      try {
        const dosyalar = await o.calistir();
        is.biten.push({ ad: o.ad, dosyalar });
        ardisikHata = 0;
      } catch (e) {
        const mesaj = e instanceof Error ? e.message : String(e);
        is.hatali.push({ ad: o.ad, hata: mesaj });
        if (e instanceof KullaniciGerekli) {
          is.durum = "durdu";
          is.durmaNedeni = mesaj;
          break;
        }
        ardisikHata++;
        if (ardisikHata >= 3) {
          is.durum = "durdu";
          is.durmaNedeni = `Arka arkaya 3 hata; Flow arayüzü değişmiş olabilir. Son hata: ${mesaj}`;
          break;
        }
        if (!(e instanceof FlowHatasi)) console.error(`[flow-mcp] beklenmeyen hata: ${mesaj}`);
      }
      if (i < ogeler.length - 1) await new Promise((r) => setTimeout(r, KUYRUK_ARASI_MS));
    }
    if (is.durum === "calisiyor") is.durum = "bitti";
    is.siradaki = null;
  })();
  return is;
}

export function isGetir(id: string): Is | undefined {
  return isler.get(id);
}

export function tumIsler(): Is[] {
  return [...isler.values()];
}

export function iptalEt(id: string): boolean {
  const is = isler.get(id);
  if (!is || is.durum !== "calisiyor") return false;
  is.iptalIstendi = true;
  return true;
}

export function isOzeti(is: Is): string {
  const dk = Math.round((Date.now() - is.baslangic) / 60_000);
  const satirlar = [
    `İş ${is.id}: ${is.durum} · ${is.biten.length}/${is.toplam} bitti · ${is.hatali.length} hata · ${dk} dk`,
  ];
  if (is.siradaki) satirlar.push(`Şu an: ${is.siradaki}${is.iptalIstendi ? " (iptal istendi, bu görselden sonra durur)" : ""}`);
  if (is.durmaNedeni) satirlar.push(`Durma nedeni: ${is.durmaNedeni}`);
  for (const b of is.biten) satirlar.push(`✓ ${b.ad}: ${b.dosyalar.join(", ")}`);
  for (const h of is.hatali) satirlar.push(`✗ ${h.ad}: ${h.hata}`);
  return satirlar.join("\n");
}
