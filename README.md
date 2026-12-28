# lordsonly.fans

Rozcestník mojich webových appiek v štýle Matrix konzoly: **https://www.lordsonly.fans/**

Stránka je v priečinku `docs`. Nemá build ani závislosti, písma sú priamo v projekte. Zverejňuje ju GitHub Pages z vetvy `main`, takže každá zmena v nej je hneď na webe.

## Ako pridať appku

Nová appka sa pridáva až po Adamovom súhlase, keď je hotová.

1. V `docs/index.html` skopírujte jedno `<li>` v zozname `apps`.
2. Zmeňte odkaz, názov (`data-app` aj text) a popis. Popis a obmedzenia majú sedieť s tým, čo appka naozaj vie.
3. Do `data-rain` dajte pár slov malými písmenami, bez diakritiky. Padajú v daždi, keď je appka vybraná.
4. Ak je appka o niečom inom ako doteraz, upravte aj vetu v `h1`, `title`, `description` a `og:description`.

Konzola dole si názvy berie zo zoznamu sama.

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

Písma Martian Mono a M PLUS 1 Code majú licenciu OFL, je v `docs/fonts`.
