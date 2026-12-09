/**
 * Flow arayüz seçicileri (2026-12-09, Türkçe arayüz ölçümü). Flow arayüzü değişirse yalnız bu dosya düzeltilir.
 * İngilizce karşılıklar tahmindir; Türkçe olanlar ölçülmüştür.
 */
export const S = {
  yeniProje: /^(add\s*)?(Yeni proje|New project)$/i,
  istemKutusu: '[role="textbox"][contenteditable="true"]',
  ajanAnahtari: 'button[aria-label="Flow ajanı"], button[aria-label="Flow agent"]',
  ayarlarTetik: 'button[aria-label="Ayarlar tetikleyicisi"], button[aria-label="Settings trigger"]',
  oranDugmesi: 'button[aria-label^="En-boy oranı"], button[aria-label^="Aspect ratio"]',
  modelDugmesi: 'button[aria-label="Model ailesi seçin"], button[aria-label="Select model family"]',
  menuOgesi: '.cdk-overlay-container [role^="menuitem"]',
  radyo: '.cdk-overlay-container button[role="radio"]',
  baslat: 'button[aria-label="Oluşturmaya başla"], button[aria-label="Start creating"]',
  medyaEkle: 'button[aria-label="İçerik öğelerini istem kutusuna ekle"]',
  medyaYukle: /^(Medya yükle|Upload media)$/,
  istemeEkle: /^(İsteme ekle|Add to prompt)$/,
  gorselKutusu: "flow-image-tile",
  kutuKapsayici: "flow-grid-tile-container",
  digerSecenekler: 'button[aria-label="Diğer seçenekler"], button[aria-label="More options"]',
  indir: /İndir|Download/,
  orijinalBoyut: /Orijinal boyut|Original size/,
  kredi: /Üretme işlemi için (\d+) kredi|(\d+) credits?/i,
  /** Ilerleme metni: "%33" ya da "33%". */
  ilerleme: /%\s?\d{1,3}\b|\b\d{1,3}\s?%/,
} as const;

/** Doğrulama sorusu / engel sayfası işaretleri: görülürse araç durur. */
export const ENGEL = /captcha|unusual traffic|olağan dışı trafik|robot olmadığınızı|verify it's you|kimliğinizi doğrulayın/i;
/** Üretim reddi / hata mesajları. */
export const RED = /politikalar|policy|güvenlik nedeniyle|couldn't generate|oluşturulamadı|bir hata oluştu|something went wrong|sınır(ına)? (ulaş|aşıl)|limit reached/i;
/** Kullanım (kota) sınırı: tekrar denemek boşuna, kuyruk durur. */
export const SINIR = /kullanım sınırınıza ulaştınız|usage limit|reached your (usage )?limit/i;
