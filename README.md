# flow-mcp

Google Flow'da (flow.google.com, Nano Banana) görsel üretimini Claude Code'dan yapan kişisel MCP sunucusu.
Ozan'ın Pro hesabını tarayıcı üzerinden kullanır; API anahtarı yok, Flow'un gizli API'si çağrılmaz.
Resmî bir Google aracı değildir; Flow arayüzü değişirse `src/secici.ts` güncellenir.

## Kurulum

```bash
npm ci
npm test && npm run typecheck
claude mcp add --scope user flow-mcp -- npx --prefix ~/Desktop/app/flow-mcp tsx ~/Desktop/app/flow-mcp/src/server.ts
```

İlk kullanımda `flow_giris` bot profiliyle normal bir Chrome penceresi açar. Google'a **kendin** gir, Flow ana sayfası
görününce o pencerede Cmd+Q. Sonra `flow_durum` oturumun açık olduğunu söylemeli.

## Araçlar

| Araç | Ne yapar | Yan etki |
|---|---|---|
| `flow_durum` | Profil, oturum ve kuyruk durumu | Bot tarayıcısını arka planda açar |
| `flow_giris` | Giriş için normal Chrome penceresi | Pencere açar |
| `flow_uret` | Prompttan 1-4 görsel, 2K indir | Flow'da üretim, diske PNG yazar |
| `flow_kuyruk` | PROMPTLAR.md'den arka planda sırayla üretim | Aynı; diskte olanı ve `(bitti)` olanı atlar |
| `flow_is` / `flow_iptal` | Kuyruk ilerlemesi / durdurma | İptal dosya silmez |

## Ortam değişkenleri (değerler sır değildir)

| Değişken | Varsayılan | Anlamı |
|---|---|---|
| `FLOW_MCP_KOKLER` | `~/Desktop/APP EKRANLARI` | Görsel yazılabilecek/okunabilecek kökler (`:` ile) |
| `FLOW_MCP_KLASOR` | `~/.flow-mcp` | Bot profili (`profil/`) ve `ayar.json` |
| `FLOW_MCP_HEADLESS` | `1` | `0`: tarayıcı penceresi görünür (hata ayıklama) |

## Güvenlik notları

- Bot profili Google oturumu taşır: `~/.flow-mcp` 700 izinli, depoya girmez; araç çerez okumaz, loglamaz.
- Tarayıcı Playwright'a pipe ile bağlanır; açık hata ayıklama portu yok.
- Dosya yazma/okuma yalnız izinli kökler içinde; `..` ve sembolik bağ reddedilir, var olan dosyanın üstüne yazılmaz.
- Yalnız 0 kredili görsel üretimi yapılır; kredi isteyen ayarda araç durur.
- Doğrulama sorusu, oturum düşmesi ya da engel sayfasında araç durur; aşmaya çalışmaz. Bot tespitini atlatan ayar yoktur.
- Araç yalnız kendi "Flow MCP" projesine üretir, hiçbir şey silmez.

## Ölçüm

`npm run olcum -- durum` · `npm run olcum -- uret <PROMPTLAR.md> <ad> <çıktı.png>`
