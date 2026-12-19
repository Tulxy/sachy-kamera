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
Když aplikace pozná tah špatně, klepni pod tahem na ten správný (nebo **Jiný tah…** a zadej ho na obrazovce). Figurky na desce nech, jak jsou. Jde to, dokud soupeř neodehraje svůj tah.
Pokud se pozice rozjede, srovnej figurky podle obrazovky a dej **Přenačíst pozici**.

## Aktualizace

Změny se na web dostanou přes `git push` (GitHub Pages se znovu sestaví za ~1 minutu).
Nainstalovaná aplikace si novou verzi stáhne na pozadí a ukáže ji při dalším spuštění.
Při změně souborů zvyš číslo `CACHE` v `sw.js`, ať se stará mezipaměť smaže.

## Funkce

- **Stránky jako v aplikaci:** *Domů* (rychlá hra online, menu režimů, tvoje ratingy, poslední partie, série dní),
  *Hrát* (deska + panel Hra / Kamera / Vzhled), *Žebříčky*, *Profil* (přehled s grafem ratingu, partie,
  statistiky, přátelé) a profil kteréhokoliv hráče (klik na přezdívku). Na počítači boční menu, na mobilu spodní lišta.
- **Rychlá hra online:** vyber tempo a *Začít partii* – aplikace najde soupeře, který hledá stejné tempo.
- **Rating podle módu:** bullet (do 3 min), blitz (do 10), rapid (do 60), klasika (nad 60 a bez času)
  má každý vlastní rating a k tomu jeden celkový; žebříček pro každý mód i celkový, všichni / přátelé.
- **Hra s trenérem:** trenér komentuje každý tvůj tah, upozorní, co soupeř hrozí, poradí lepší tah,
  dá nápovědu (nejdřív jakou figurkou, pak přesný tah) a po chybě nabídne vzít tah zpět.
- **Šachy pro 3 hráče** (Domů → *Šachy pro 3 hráče*, adresa `#/tri`): šestiúhelníková deska s 96 poli, táhne Bílý, Červený, Černý.
  Kdo dostane mat (nebo nemá tah), vypadává a jeho figury zmizí, vyhrává poslední hráč. Hrát jde proti dvěma botům (4 úrovně),
  ve třech u jedné desky nebo online (rychlé hledání dvou soupeřů, nebo hra s kódem / odkazem `?tri=KÓD` pro přátele).
  Hodnocené online partie mají vlastní rating „3 hráči“ a žebříček. Pravidla jsou v `tri.js`, bot v `tri-bot.js` (Web Worker).
- **Emoji reakce** v online partii (👍 👏 😂 😮 🔥 🤝 …) – soupeři se ukážou u jeho jména.
- Soupeř: **16 botů** s vlastním avatarem, stylem hry (útočný, obranný, poziční, taktik, chaotický) a hláškami (~250–3000 Elo, od Pepíka po Titána); u každého bilance, korunka za první výhru a hvězdičky (★ výhra, ★★ bez nápovědy, ★★★ navíc bez vracení tahů) nebo **Stockfish** (8 úrovní)
- **Dva hráči:** hrajete spolu na skutečné šachovnici (nebo na obrazovce), aplikace jen zapisuje tahy obou,
  hlídá šachové hodiny a ukazuje hodnocení pozice; volitelně i nejlepší tah
- **Rozbor partie** (po skončení hry, ve hře dvou hráčů kdykoliv): přesnost obou hráčů, graf hodnocení,
  každý tah označený jako **brilantní !!** (oběť, která vychází), **skvělý !** (jediný dobrý tah),
  **záludný ⚡** (nastražená past – soupeř má jen jednu dobrou odpověď), nejlepší / výborný / dobrý /
  nepřesnost / chyba / hrubá chyba, s ukázkou lepšího tahu; tahy se procházejí šipkami ← →
- **Online hra s kamarádem:** Soupeř → **Online** → *Vytvořit pozvánku* a pošli odkaz nebo 6místný kód.
  Funguje i na skutečné šachovnici (tahy soupeře aplikace ohlásí a ukáže šipkou). Hodiny počítá server,
  nabídka remízy, vzdání, zrušení partie na začátku, odveta s prohozenými barvami. Oba hráči potřebují účet.
- **Rating, přátelé a žebříček** (Profil → Přátelé, Žebříčky): každý hráč začíná na ratingu 400, hodnocené online partie
  ho mění podle Elo (výhra +, prohra −; počítá to server, nejde podvrhnout). Přátele přidáš podle přezdívky
  a můžeš je přímo vyzvat – výzva se jim ukáže v aplikaci. Žebříček všech hráčů i jen přátel.
  Historie partií ve stylu chess.com (hráči s ratingem, výsledek, přesnost, oblíbené ♥, filtry).
- **PGN:** v rozboru tlačítko *PGN* partii stáhne a zkopíruje; v nastavení hry *Rozebrat partii z PGN*
  udělá rozbor libovolné partie (třeba z chess.com nebo lichess)
- **Účty** (stránka Profil): přihlášení e-mailem a heslem, historie partií s rozborem a statistiky
  (úspěšnost, výhry/remízy/prohry podle soupeře, průměrná přesnost, série výher)
- Šachové hodiny: bez času, 1, 3, 3+2, 5, 10, 15+10, 30 minut; prohra na čas
- Vzhled: 34 šachovnic (barevné i dřevo, mramor, kov… z lichess) a 34 sad figurek, souřadnice, nápověda tahů, zvuky, hlas
- Režimy: **Skutečná šachovnice** (kamera) nebo **Jen obrazovka**
- Tahání figurek myší i klikání, zápis partie, vrácení tahu, otočení desky, vzdání

## Účty (Supabase) – jednorázové nastavení

Účty a historie partií běží na [Supabase](https://supabase.com) (zdarma). Bez nastavení aplikace funguje dál, jen bez účtů.

1. Na supabase.com si založ účet a **New project** (region např. Frankfurt, heslo k databázi si ulož – do aplikace nepatří).
2. **SQL Editor → New query**, vlož celý obsah souboru [`supabase.sql`](supabase.sql) a dej **Run**.
   Vytvoří tabulku partií a pravidla, díky kterým každý vidí jen svoje partie.
3. **Authentication → URL Configuration:** *Site URL* nastav na `https://tulxy.github.io/sachy-kamera/`
   a do *Redirect URLs* přidej totéž a `http://localhost:8765/` (odkazy v potvrzovacích e-mailech).
4. **Authentication → Sign In / Providers → Email:** nech zapnuté *Confirm email*.
   V **Authentication → Policies / Passwords** nastav minimální délku hesla aspoň 8.
5. **Project Settings → API:** zkopíruj *Project URL* a klíč **Publishable key** (API Keys) do [`config.js`](config.js)
   a nahraj změnu (`git push`). Klíč **secret** (service_role) do aplikace nikdy nedávej.

### Zabezpečení

- **Kamera:** obraz se zpracovává jen v prohlížeči na tvém zařízení, nikam se neposílá ani neukládá.
  Stránka má nastavenou Content-Security-Policy, která povoluje spojení jen na vlastní web,
  jsDelivr (knihovny) a Supabase – i kdyby se do stránky dostal cizí kód, obraz nemá kam odeslat.
  Kamera jde kdykoliv vypnout tlačítkem **Vypnout** (zhasne i kontrolka).
- **Účty:** hesla spravuje Supabase Auth (aplikace je nikde neukládá), přihlášení přes PKCE.
  Do databáze se ukládá jen zápis tahů a výsledek. Přístup hlídá Row Level Security přímo v databázi:
  nepřihlášený nevidí nic, přihlášený jen svoje partie.

## Kamera

- iPhone + Mac: kamera „iPhone“ je v seznamu sama (Continuity Camera). Android: DroidCam nebo Camo.
- Telefon co nejvíc kolmo nad desku, kalibrace kliknutím na rohy a1 → h1 → h8 → a8.
- Po svém tahu mezerník (nebo zapni automatické rozpoznání). Při hře s kamerou se hodiny
  během provádění tahu počítače zastaví.

## Poznámky

- Po úpravě souborů se nová verze projeví po druhém načtení (service worker drží cache).
- Figurky jsou ze sad lichess.org (různé licence, např. CC BY-SA), Stockfish je GPL.

### Rozbor partie
- Počítá **Stockfish 17.1** (NNUE, WebAssembly) přímo v aplikaci – výrazně přesnější než dřív. Hloubka: rychlý / standardní / hloubkový.
- Přesnost partie se počítá jako na lichess (vážený a harmonický průměr), navíc přesnost podle fáze partie (zahájení, střední hra, koncovka).
- Graf hodnocení s popisky po najetí myší, skok na předchozí/další chybu, nejlepší pokračování u každého tahu.
- Volba **Počítač přemýšlí jako člověk**: bot netáhne okamžitě, čas na tah si bere podle tempa, fáze partie a složitosti pozice.
- Bilance proti botům se po přihlášení synchronizuje přes účet.
- **Úspěchy:** 21 vlastních odznaků ve stupních bronz/stříbro/zlato/platina (partie, boti, zlepšování, online a přátelé), oznámení při odemčení. Vše se po přihlášení synchronizuje přes účet. Statistiky mají karty ratingů, prstenec výher, série a přehled soupeřů.
- **Trénink:** úlohy „najdi nejlepší tah“ z otevřené databáze lichess.org (CC0) s vlastním ratingem úloh, motivy (mat, vidlička, vazba…) a úlohou dne; trénink 17 zahájení za bílé i černé (režim Naučit s nápovědou a Procvičit).
- **Profil:** vlastní profilový obrázek (figurka a barva, nebo nahraná fotka) a odznaky hodností podle nejvyššího ratingu (Pěšák → Velmistr) a ratingu úloh. Žebříček má i pořadí v úlohách.
