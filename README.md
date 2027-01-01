# lordsonly.fans

Rozcestník mojich webových appiek v štýle Matrix konzoly: **https://www.lordsonly.fans/**

Stránka je v priečinku `docs`. Nemá build ani závislosti, text používa systémové písmo konzoly (SF Mono, Menlo, Consolas). Zverejňuje ju GitHub Pages z vetvy `main`, takže každá zmena v nej je hneď na webe.

## Ako pridať appku

Nová appka sa pridáva až po Adamovom súhlase, keď je hotová.

1. V `docs/index.html` skopírujte jedno `<li data-app>` v zozname `apps`.
2. Zmeňte názov (`data-app`, text a `href`/`id` malými písmenami), krátky popis, text, postup inštalácie a odkaz. Majú sedieť s tým, čo appka naozaj vie.
3. Do `data-rain` dajte pár slov malými písmenami, bez diakritiky. Padajú v daždi, keď je appka vybraná. `data-color` a `--app` je farba zvýraznenia z appky, prefarbí sa ňou dážď aj tlačidlo.
4. Ak sa appka spúšťa priamo na stránke ako Sosa 2: Chiraq, dajte odkazu `open` atribút `data-run` s príkazom.
5. Doplňte názov do `description` v hlavičke stránky.

Príkazy konzoly a `help` si názvy berú zo zoznamu samy, ostatné príkazy sú v poli `commands` v `docs/site.js`. Adresa `lordsonly.fans/#trax` otvorí stránku rovno s vypísanou appkou.

## Po zmene `site.js` alebo `style.css`

V `docs/index.html` a `docs/404.html` zmeňte aj číslo za `?v=` pri tomto súbore, stačí akékoľvek nové. Prehliadač si súbory pamätá 10 minút a bez toho by k novej stránke použil starý skript, takže by nešli nové príkazy.

## Minihry

Príkaz `games` ich vypíše. Každá je v jednom súbore a načíta sa až pri prvom spustení. Po zmene súboru hry zmeňte číslo za jej `?v=` v `docs/site.js` a potom aj `?v=` pri `site.js`.

- `game juelz`: nekonečná jazda po New Yorku v 3D pohľade spoza auta, mapa 1 je Harlem, `docs/juelz.js` a beat `docs/juelz.mp3` v slučke. Nastavenia sú na začiatku súboru: hlasitosť `MUSIC`, hodnoty vecí `CASH` a `CROWN`, strata pri náraze `LOSS`, poškodenie `DAMAGE`, ceny a účinok vylepšení `UPGRADES`, farby auta `PAINTS`. Obloha (východ, západ, noc) je v `SKIES`, domy v `HOUSES`, iné autá v `KINDS`, hustota premávky vo funkcii `traffic`, polícia v `police` a `roadblock`. Garáž hráča je v `localStorage` `juelz-garage`. Hra potrebuje WebGL.
- `game sosa`: Sosa 2: Chiraq, strieľačka zhora, `docs/sosa.js`. Hudba sú `docs/sosa1.mp3` až `sosa6.mp3` v náhodnom poradí (zoznam `TRACKS`), z každej zaznie časť dlhá `PART` sekúnd, stíšené sú už v súboroch a musia mať stálych 128 kbit/s. Zbrane sú vo `WEAPONS` (`throws` majú granát a molotov, delia si jeden podiel `throwable`), oheň molotova vo `FIRE`, ostatné itemy v `EXTRAS`, všetky spawn rates itemov v `RATES`, body v `POINTS`, outfity v `OUTFITS`, mapy v `MAPS` a `GROUNDS` (prekážky, uličky, východy, lampy; vlastný rozmer, steny a kresba podlahy v `point`), počty Opps v `most`, `snitchWait`, `squad`, `policeWait`, vlny a oddych vo `WAVE`, ťažší Opps po 7:00 v `HARDER`, rast ich damage od 10. minúty v `RAGE`, boss fighty v `BOSS` (kedy príde, odmena) a `BOSSES` (boss každej mapy, útoky), skiny bossov v `KINGS`, Snitches s pálkou v `BATS`, rýchli Snitches v `RUNNERS`, gang members v `GANG` a ich skiny v `CREW`, viac Opps na väčšej mape je `crowd` v `MAPS`, SWAT vlny v `SWAT`, Feins vo `FEIN` a `feinWait`, miesta ich príchodu vo funkcii `gate`, levely v `EXP` a `nextLevel`, perky a ich pravdepodobnosti v `PERKS`, skills v `SKILLS` (ponúkajú sa každých `SKILL_EVERY` levelov, `more` je prvý a `next` každý ďalší), odolnosť Opps podľa levelu v `TOUGHER`, lean belly v `BELLY`, drug itemy majú v `EXTRAS` značku `drug`, výbuch zo všetkých naraz je v `GEEKED_OUT`, pomoc pri mierení v `AIM`, kroky podľa prejdenej dráhy v `PACE`. Číslo verzie v menu hry je `VERSION`, mení sa spolu s `?v=`.
  Úlohy na odomknutie fitov sú v `TASKS`, body na mapy v `MAPS` (`points`), postup hráča je v `localStorage` `sosa-done` a v ladderi v stĺpci `done`.
  Ladder: Cloudflare Worker `sosa-ladder` (`ladder/worker.js`) s databázou D1 `sosa-ladder` (`ladder/schema.sql`). Adresu dostane hra v `docs/site.js`. Pri zmene Workera ponechať tajný kľúč `PEPPER`, inak prestanú platiť PIN-y.

## Doména

- Adresa je v `docs/CNAME`. `lordsonly.fans` bez www presmeruje GitHub sám.
- V Cloudflare sú záznamy **DNS only** (sivý obláčik), aby GitHub mohol vydať certifikát:

  | Typ | Názov | Hodnota |
  | --- | --- | --- |
  | CNAME | `www` | `lordkosinar.github.io` |
  | A | `@` | `185.199.108.153` |
  | A | `@` | `185.199.109.153` |
  | A | `@` | `185.199.110.153` |
  | A | `@` | `185.199.111.153` |

- HTTPS sa vynucuje v GitHub Pages (**Enforce HTTPS**). Na celej doméne v Cloudflare nezapínajte Always Use HTTPS ani HSTS, prestal by fungovať Kodifi, ktorý ide len cez `http://`.
- Tento projekt sa nesmie volať `lordkosinar.github.io`. GitHub by potom presmeroval aj Trax na novú adresu a skladby uložené v telefónoch by v ňom chýbali.

## Spustenie na počítači

```sh
cd docs && python3 -m http.server 8000
```

Znaky v daždi sú z písma M PLUS 1 Code s licenciou OFL, je v `docs/fonts`.
