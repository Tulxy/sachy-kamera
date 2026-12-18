# Šachy s kamerou

Hraj na skutečné šachovnici proti počítači. Telefon slouží jako kamera, aplikace rozpozná tvoje tahy
a tahy počítače ti řekne nahlas a ukáže šipkou. Jde hrát i čistě na obrazovce myší.

**Online:** https://tulxy.github.io/sachy-kamera/

## Instalace jako aplikace

Otevři odkaz výše a aplikaci si nainstaluj – pak má vlastní okno, ikonu a funguje i offline.

| Zařízení | Jak nainstalovat |
|---|---|
| Mac / Windows – Chrome nebo Edge | ikona **Nainstalovat** vpravo v adresním řádku (monitor se šipkou) |
| Mac – Safari | **Soubor → Přidat do Docku** |
| iPhone / iPad – Safari | **Sdílet → Přidat na plochu** |
| Android – Chrome | menu **⋮ → Přidat na plochu / Nainstalovat aplikaci** |

Po prvním spuštění se vše (i Stockfish a figurky) uloží do mezipaměti, takže aplikace jde spustit
i bez internetu. Stockfish se stáhne, až ho poprvé vybereš – udělej to jednou online.

Bez internetu / lokálně: dvojklik na `spustit.command` → http://localhost:8765

## První nastavení kamery

1. **Připoj telefon jako kameru k počítači**
   - iPhone + Mac: stačí mít oba přihlášené ke stejnému Apple ID, zapnuté Wi-Fi a Bluetooth
     a telefon položený v klidu na šířku – v aplikaci se objeví kamera „iPhone“ (Continuity Camera).
   - Android nebo Windows: nainstaluj **DroidCam** nebo **Camo** do telefonu i počítače.
2. Upevni telefon **co nejvíc kolmo nad šachovnici** (stativ, držák na lampičku) a dobře osvětli desku.
3. V aplikaci otevři záložku **Kamera** → **Zapnout kameru** → povol přístup → vyber kameru telefonu.
4. Postav figurky do výchozí pozice → **Kalibrovat šachovnici** → klikni na vnější rohy desky
   v pořadí **a1 → h1 → h8 → a8** (a1 = levý roh u bílého). Mřížka musí sedět na polích.
5. Záložka **Hra** → zvol soupeře, barvu, čas a režim **Skutečná šachovnice** → **Hrát**.
6. Po svém tahu zmáčkni **mezerník**. Tah počítače uslyšíš a uvidíš šipkou – proveď ho rukou
   a zmáčkni mezerník znovu.

Když se kamera pohne, zkalibruj znovu. Když aplikace tahy nevidí nebo plete, uprav **Citlivost**.
Pokud se pozice rozjede, srovnej figurky podle obrazovky a dej **Přenačíst pozici**.

## Aktualizace

Změny se na web dostanou přes `git push` (GitHub Pages se znovu sestaví za ~1 minutu).
Nainstalovaná aplikace si novou verzi stáhne na pozadí a ukáže ji při dalším spuštění.
Při změně souborů zvyš číslo `CACHE` v `sw.js`, ať se stará mezipaměť smaže.

## Funkce

- Soupeř: vestavěný engine (4 úrovně) nebo **Stockfish** (8 úrovní, ~800–3000 Elo)
- **Dva hráči:** hrajete spolu na skutečné šachovnici (nebo na obrazovce), aplikace jen zapisuje tahy obou,
  hlídá šachové hodiny a ukazuje hodnocení pozice; volitelně i nejlepší tah
- **Rozbor partie** (po skončení hry, ve hře dvou hráčů kdykoliv): přesnost obou hráčů, graf hodnocení,
  každý tah označený jako nejlepší / výborný / dobrý / nepřesnost / chyba / hrubá chyba a s ukázkou
  lepšího tahu; tahy se procházejí šipkami ← →
- Šachové hodiny: bez času, 1, 3, 3+2, 5, 10, 15+10, 30 minut; prohra na čas
- Vzhled: 8 barev šachovnice, 7 sad figurek, souřadnice, nápověda tahů, zvuky, hlas
- Režimy: **Skutečná šachovnice** (kamera) nebo **Jen obrazovka**
- Tahání figurek myší i klikání, zápis partie, vrácení tahu, otočení desky, vzdání

## Kamera

- iPhone + Mac: kamera „iPhone“ je v seznamu sama (Continuity Camera). Android: DroidCam nebo Camo.
- Telefon co nejvíc kolmo nad desku, kalibrace kliknutím na rohy a1 → h1 → h8 → a8.
- Po svém tahu mezerník (nebo zapni automatické rozpoznání). Při hře s kamerou se hodiny
  během provádění tahu počítače zastaví.

## Poznámky

- Po úpravě souborů se nová verze projeví po druhém načtení (service worker drží cache).
- Figurky jsou ze sad lichess.org (různé licence, např. CC BY-SA), Stockfish je GPL.
