ALZA – FILTR VÝPRODEJOVÝCH KUPÓNŮ
verze 1.6.0

INSTALACE DO GOOGLE CHROME
1. Rozbalte soubor ZIP na disk.
2. V Chromu otevřete chrome://extensions/
3. Zapněte Režim pro vývojáře (vpravo nahoře).
4. Klikněte na Načíst rozbalené (Load unpacked).
5. Vyberte složku Alza-filtr-kuponu, která obsahuje manifest.json.
6. Otevřete nebo obnovte https://www.alza.cz/mega-vyprodej/e50.htm

AKTUALIZACE ZE STARŠÍ VERZE
- Nahraďte soubory v původní složce rozšíření soubory z této verze
  (uvnitř původní složky musí být manifest.json v1.6.0).
- Starý catalog.js již není používán.
- Na chrome://extensions/ klikněte u rozšíření na ikonu Obnovit.
- Obnovte otevřenou kartu Alzy.
- Pokud používáte novou složku, nejprve staré rozšíření deaktivujte.

FILTROVÁNÍ
- Nad seznamem produktů se zobrazí filtr s tlačítky 5–50 %.
- Klikněte například na 50 % pro zobrazení VYPRODEJ50CZ.
- Vyberte více hodnot najednou (logické NEBO) či předvolbu 30+ / 40+.
- Čísla u procent ukazují počet odpovídajících načtených produktů.
- Vše zruší výběr procent kupónů; Benefit filtr je nezávislý.
- S extra Benefit slevou zobrazí jen produkty, které mají současně
  výprodejový kupón VYPRODEJ…CZ a označení Benefit Sleva v cenovém boxu.
  Lze kombinovat s libovolnou výší kupónu nebo předvolbou 30+ / 40+.
  Pokud není vybráno žádné procento, hledá všechny výprodejové kupóny
  s Benefit slevou. Číslo u tlačítka ukazuje počet odpovídajících produktů.
  Počty u procent se při aktivním Benefit filtru přepočítají.
- Rozšíření slevy nesčítá ani nezaručuje, že lze obě uplatnit současně.
  Podmínky ověřte v detailu produktu.
- Řadit Benefit ↓ seřadí právě načtené originální karty podle číselné
  výše Benefit slevy sestupně (např. -38 % před -12 %).
  Karty bez vyčísleného Benefitu jsou na konci. Při stejné výši zachová
  jejich původní relativní pořadí. Dalším kliknutím se obnoví pořadí Alzy.
  Řazení je nezávislé na Benefit a kupónových filtrech. Je aktivní v dané
  kartě do vypnutí nebo obnovení stránky. Další načtené karty se zahrnou.
  U flex/grid výpisů řazení nemění pořadí uzlů stránky; u jiných běžných
  výpisů se řazení při načítání odloží do dokončení nebo pozastavení.
- Výběr je uložen v Chromu. Při načtení dalších produktů, změně řazení
  nebo běžném stránkování se filtr znovu použije.

NAČÍTÁNÍ (verze 1.6.0)
- Všechny tři možnosti používají stejné běžné tlačítko Alzy pro další produkty.
  Načíst další = 1 krok; Načíst až 5× = až 5 kroků;
  Načíst vše = opakovat, dokud Alza nabízí další průběžné načtení.
- Originální karty se přidávají do stávajícího výpisu. Všechny obrázky,
  ceny, Benefit boxy, dostupnost a další prvky jsou původní prvky Alzy.
  Není zde samostatný výsledkový grid, overlay ani umělý posun stránky.
- Začněte na první stránce požadovaného výpisu (celý výprodej nebo kategorie).
  Po předchozím průběžném načítání lze rovnou kliknout na Načíst vše
  a pokračovat bez odstranění již přidaných karet.
- Průběh zobrazuje počet přidaných produktů a přibližný celkový počet,
  pokud jej Alza uvádí. Filtr lze měnit i během načítání.
- Pozastavit načítání ukončí postup po dokončení aktuálního kroku.
  Již načtené produkty zůstanou v seznamu. Pokračovat v načítání
  opět používá stejné tlačítko Alzy.
- Čeká se na dokončení předchozího načtení, v odstupu alespoň jedné sekundy
  mezi kliknutími. Při chybě se načítání zastaví bez opakovaných požadavků.
- Pokud Alza přestane nabízet tlačítko pro další karty, nelze touto cestou
  načíst další stránky. Rozšíření tento stav zobrazuje, neslibuje obejití limitu.
- Pro nové načtení se vraťte na první stránku původního výpisu.
  Již přidané karty se při obnově stránky obvykle ztratí.

OMEZENÍ
Jde o lokální filtr produktových karet, ne o vyhledávací API Alzy.
Při tisících produktů může být originální dlouhý výpis náročný na paměť
a vykreslování v Chromu. Načítání je možné kdykoli pozastavit po aktuálním
kroku. Nechte kartu otevřenou a během načítání neměňte řazení ani filtry Alzy.
Ceny a podmínky slev ověřte v detailu. Při změně HTML Alzy může být nutné
rozšíření aktualizovat. Rozšíření nic nekupuje ani neuplatňuje kupóny automaticky.

SOUKROMÍ
Rozšíření pracuje pouze s webem alza.cz, nevyužívá žádný externí server,
neposílá data a ukládá jen zvolené procentní hodnoty a nastavení Benefit filtru do Chrome.
Jde o neoficiální rozšíření, nikoliv produkt společnosti Alza.
