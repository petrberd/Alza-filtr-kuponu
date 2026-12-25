# Alza – filtr výprodejových kupónů

Rozšíření pro Google Chrome, které na stránkách [Mega výprodeje Alzy](https://www.alza.cz/mega-vyprodej/e50.htm) filtruje produkty podle výše slevového kupónu (`VYPRODEJ5CZ` až `VYPRODEJ50CZ`).

### [⬇ Stáhnout rozšíření (ZIP)](https://github.com/petrberd/Alza-filtr-kuponu/releases/latest/download/Alza-filtr-kuponu.zip)

> Neoficiální rozšíření, nejde o produkt společnosti Alza.

## Co umí

- **Filtr podle kupónu:** tlačítka 5–50 % nad seznamem produktů, lze vybrat více hodnot najednou, plus předvolby „30 % a více“ a „40 % a více“.
- **Benefit sleva:** zobrazí jen produkty, které mají výprodejový kupón a zároveň označení Benefit Sleva.
- **Řadit Benefit ↓:** seřadí načtené produkty podle výše Benefit slevy od nejvyšší, dalším kliknutím vrátí pořadí Alzy.
- **Načíst další / Načíst až 5×:** přidá do výpisu další produkty stejným tlačítkem, jaké používá Alza.
- **Načíst vše:** postupně přidává další produkty přímo do původního výpisu, dokud je Alza nabízí. Ukazuje průběh a odhad zbývajícího času, lze ho pozastavit a filtr měnit i během načítání.

## Instalace

1. [Stáhněte ZIP](https://github.com/petrberd/Alza-filtr-kuponu/releases/latest/download/Alza-filtr-kuponu.zip) a rozbalte ho.
2. V Chromu otevřete `chrome://extensions/`.
3. Vpravo nahoře zapněte **Režim pro vývojáře**.
4. Klikněte na **Načíst rozbalené** a vyberte složku `Alza-filtr-kuponu` (tu, ve které je `manifest.json`).
5. Otevřete nebo obnovte [Mega výprodej](https://www.alza.cz/mega-vyprodej/e50.htm). Filtr se zobrazí nad produkty.

Rozbalenou složku nemažte, Chrome z ní rozšíření načítá.

**Aktualizace:** nahraďte soubory ve složce novou verzí, na `chrome://extensions/` klikněte u rozšíření na ikonu obnovení a obnovte kartu s Alzou.

## Omezení

- Filtr pracuje jen s už načtenými produkty. Další přidá **Načíst vše**, které je nejlepší spustit z první stránky výpisu. Když Alza přestane nabízet další produkty, načítání skončí.
- U tisíců produktů může být dlouhý výpis náročný na paměť a zpomalit Chrome. Nechte kartu otevřenou a během načítání neměňte řazení ani filtry Alzy. Načtené produkty se při obnovení karty obvykle ztratí.
- Ceny platí v okamžiku načtení. Rozšíření nezaručuje, že lze kupón a Benefit slevu uplatnit současně, podmínky ověřte v detailu produktu.
- Když Alza změní podobu stránky, může filtr přestat fungovat, dokud se rozšíření neupraví.

Podrobný návod je v [README.txt](README.txt).

## Soukromí

Rozšíření běží jen na `alza.cz`, neposílá data na žádný externí server a do úložiště Chromu ukládá pouze zvolený filtr. Nic nekupuje ani neuplatňuje kupóny.
