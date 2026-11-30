# Stav projektu Rodinné cesty

Aktualizováno: 15. listopadu 2026. Aktuální vývojová větev: `vyvoj/editor-cest-a-tras`.

## Dokončeno
- [x] Mapa 177 oblastí, časová osa, filtry osob, animace a režim `?demo` (jen smyšlená data).
- [x] Sdílené rodinné přihlášení z `/rozcestnik/auth.js` pro živý režim.
- [x] 10 tabulek `travel_*` vytvořeno v existujícím Supabase projektu migrací `rodinne_cesty_schema_v1`.
- [x] Všech 10 tabulek má zapnuté RLS a pravidlo pro členy rodiny; `anon` nemá práva.
- [x] Otestováno: testovací nečlen rodiny nevidí žádné členy v `travel_people`.
- [x] Základní údaje o čtyřech členech jsou pouze v databázi, nikoli ve veřejném kódu.
- [x] Živá mapa čte pouze ověřené pobyty skutečně absolvovaných cest; nepodložené oblouky se nekreslí.
- [x] Formulář pro přidání ověřené návštěvy a potvrzení plánovaného pobytu.
- [x] Ručně spuštěná jednosměrná synchronizace `plan_cesty` a `plan_volno` s kontrolou duplicit.
- [x] Aktualizované zdrojové soubory `index.html`, `live.js`.
- [x] Kontrola syntaxe JS; původní demo otestováno na šířce 1350 a 390 px pomocí Chromium.
- [x] Kontrola změn: nejsou v nich fotografie pasů, soukromá data cest ani tajné klíče.

- [x] Letadélko letí po trase při každém měsíci s letem (demo i živý režim).
- [x] Formulář návštěvy má nepovinné „Odlet z / Přílet do“ (číselník letišť `airports.js`); ukládá se do `travel_locations` a `travel_legs`, živá mapa kreslí jen ověřené lety.

- [x] Editor úseků nabízí v „Odkud / Kam“ hotová letiště s polohou (`airports.js`), takže trasa a letadélko jdou zadat bez opisování souřadnic.

- [x] Záložka „Lety“ (`flights.js`, odkaz `#lety`): přehled jen letů s hledáním, filtry (osoba, rok, stav), barevným označením a úpravou přímo v řádku (letiště ze seznamu, datum, osoby, ověření, smazání). V `?demo` běží nad smyšlenými lety.

- [x] Přehrávání časové osy zpomalí v měsíci s letem: let trvá 3 s (při 2× a 4× úměrně kratší), několik letů v měsíci letí postupně a po posledním se 1 s počká.

## Plánováno
- [x] Záložka „Flight entitlement“ (anglicky), **jen demo** (`?demo#entitlement`): Summary (zbývá celé rodině), Tickets, Rules, Export (CSV + tisk); nárok je společná zásoba, ne po osobách. Výpočty v `entitlement-calc.js` s testy (`node tests/entitlement-calc.test.js`). Zadání v `docs/FLIGHT_ENTITLEMENT.md`.
- [x] Flight entitlement: migrace `flight_entitlement_schema_v1` aplikována (4 tabulky: `travel_entitlement_grants`, `travel_entitlement_limits`, `travel_fx_rates`, `travel_tickets`). RLS jen pro členy rodiny (`je_clen()`), `anon` nemá práva. Ověřeno v databázi: omezující pravidla odmítají neúplná data, nečlen rodiny vidí 0 řádků a nic nezapíše, `anon` je odmítnut.
- [x] Flight entitlement: živý režim napojen na Supabase (čtení, přidání, úprava, smazání). Kurz ČNB (PHP, EUR, USD, GBP) se při uložení letenky načte stávající funkcí `fin_kurzy_cnb` a uloží; jde zadat i ručně. Otestováno v prohlížeči s napodobeným klientem databáze; **zbývá ověřit v přihlášeném prohlížeči s opravdovou databází (mobil i desktop).**
- [x] Flight entitlement: historie z tabulky zaměstnavatele zapsána do databáze po měsících (souhrnné záznamy bez dat letu a cen).
- [x] Flight entitlement: letenky koupené po období tabulky zaměstnavatele (nákupy od 02/2026, lety 07/2026 a 01/2027) zapsány jednotlivě s cenou, datem nákupu a kurzem ČNB (30. 11. 2026). Zdroj: e-maily agentury; čísla rezervací se neukládají.
- [x] Flight entitlement: záložka „HR report“ ve tvaru tabulky zaměstnavatele (bloky po letech, osoby, měsíce, Tickets / Used / Remaining), tisk do PDF a CSV; paní z firmy jen potvrdí zbývající počty.
- [x] HR report: detaily letenky (trasa, data tam a zpět, třída, čísla a časy letů z poznámky) se ukážou v bublině po najetí myší na číslo v měsíci, na mobilu po klepnutí. Tisk je bez poznámek, CSV je obsahuje pod každým rokem.
- [x] Flight entitlement: plánované čerpání (tabulka `travel_entitlement_plans`, migrace `entitlement_plans_v1`, `sql/03_entitlement_plans.sql`, RLS jen pro rodinu). V Rules se zadá, kolik letenek kdo ještě předpokládá proletět; HR report u zbývajících letenek ukáže sloupce Planned a Available to use (= zbývá − plánováno). Opraven tisk HR reportu (volal odstraněnou funkci).
- [ ] Flight entitlement: karta v Dokumentaci projektů na Rozcestníku.

## Zbývá před nasazením
- [ ] Otestovat živý režim ve skutečném přihlášeném prohlížeči a RLS zápisy.
- [ ] Ověřit ukazatel bez znalosti koordinát (zvýrazněná země je funkční; letové trasy jen pro doložené body).
- [x] Základní editor uložených cest, zastávek a přesunů (letadlo, auto, vlak, autobus, loď) ve vývojové větvi.
- [x] Živý režim zobrazuje oblouk jen u potvrzeného letu s datem, oběma souřadnicemi a účastníky.
- [x] Statická kontrola syntaxe 7 vložených JS bloků a souborů, kontrola pořadí skriptů a výskytu tajných klíčů.
- [ ] Dopracovat historii důkazů, import pasových razítek, kontrolu změn a export/import ověřených záznamů.
- [ ] Ověřit transakční atomicitu ukládání cest a ošetření paralelních synchronizací (i nového editoru).
- [ ] Otestovat editaci/zápisy v přihlášeném prohlížeči na mobilu i desktopu a případné konflikty dat.
- [ ] Provést audit ostatních starších `SECURITY DEFINER` funkcí podle výstupu Supabase Security Advisor — samostatný úkol.
- [x] Základní verze byla schválena a sloučena do `main`.
- [ ] Editor není dosud sloučen do `main` a není veřejně nasazen.
- [x] GitHub Pages a dlaždice Rozcestníku směrující na web fungují.

## Důležité
- Produkční databázové schéma bylo vytvořeno, ale **skutečné cesty dosud nebyly importovány**; import spouští uživatel až tlačítkem.
- Základní verze je nasazená. Nový editor se vyvíjí odděleně ve větvi; merge až na výslovný pokyn.
