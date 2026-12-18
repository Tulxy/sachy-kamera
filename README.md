# Šachy s kamerou

Hraj na skutečné šachovnici proti počítači. Telefon slouží jako kamera, aplikace rozpozná tvoje tahy
a tahy počítače ti řekne nahlas a ukáže šipkou. Jde hrát i čistě na obrazovce myší.

## Instalace jako aplikace (jednou)

1. Dvojklik na `spustit.command` → otevře se http://localhost:8765
2. V Chrome / Edge klikni v adresním řádku na ikonu **Nainstalovat** (monitor se šipkou),
   v Safari **Soubor → Přidat do Docku**.
3. Hotovo – aplikace má vlastní okno a ikonu v Docku / Launchpadu.
   Po prvním spuštění funguje **i offline a bez spuštěného serveru** (všechno včetně Stockfishe
   a figurek se uloží do mezipaměti). Stockfish si stáhne až při prvním výběru.

## Funkce

- Soupeř: vestavěný engine (4 úrovně) nebo **Stockfish** (8 úrovní, ~800–3000 Elo)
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
