# PrivateWebs

Kolekcja samodzielnych narzędzi webowych (HTML, CSS, JavaScript).

## Narzędzia

| Narzędzie | GitHub Pages | Kod źródłowy |
| --- | --- | --- |
| Image Grid Merger | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/image-grid-merger/) | [HTML](docs/image-grid-merger/index.html) |
| Layer Studio | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/layer-editor/) | [HTML](docs/layer-editor/index.html) |
| LayerStudioManyVariants | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/layer-studio-many-variants/) | [HTML](docs/layer-studio-many-variants/index.html) |

Image Grid Merger obsługuje drag & drop, własny rozmiar grida i celli, przezroczyste puste celle, zmianę kolejności, skalowanie bez wygładzania i eksport PNG. Obrazy nie są wysyłane na serwer.

**Layer Studio** — edytor rastrowy z niezależnymi warstwami, importem i wklejaniem obrazów, pędzlem, gumką, zaznaczeniem, wiadrem, kształtami, transformacjami, filtrami, trybami mieszania, historią cofania, eksportem PNG i zapisem edytowalnego projektu JSON. Przetwarzanie lokalne w przeglądarce.

Renderer Layer Studio: **Canvas 2D Dirty Rect**. Pędzel i gumka odświeżają zmieniony obszar bez oczekiwania na klatkę animacji; uwzględniają zaznaczenie, położenie, krycie i mieszanie warstw. Bez PixiJS i zależności CDN. Opcjonalny test integracyjny: `node tests/layer-studio-dirty-rect.cjs` (wymaga zewnętrznej instalacji Puppeteera, wskazywanej również przez `PUPPETEER_MODULE`; przeglądarkę można wskazać przez `CHROME_PATH`).

**LayerStudioManyVariants** — osobny, uproszczony projekt do rysowania z pędzlami i warstwami. Sześć przełączanych rendererów: 2D Direct, 2D Desync, rAF Batch, Dirty Rect, Layer Stack i Offscreen Worker. Działa offline po otwarciu `docs/layer-studio-many-variants/index.html` z dysku; zachowaj obok `app.js` i `style.css`. Bez instalacji, serwera i zależności sieciowych. [Opis podejść i źródła](docs/layer-studio-many-variants/README.md).

## GitHub Pages

[Strona główna](https://marcin-xikh-g.github.io/PrivateWebs/)

Źródło publikacji: `main` / `docs`. Aby aktywować publikację, w [Settings → Pages](https://github.com/marcin-xikh-g/PrivateWebs/settings/pages) wybierz **Deploy from a branch**, gałąź **main**, folder **/docs** i zapisz. Adresy powyżej są docelowymi adresami Pages; zaczną działać po udanym wdrożeniu. GitHub Pages dla prywatnego repozytorium wymaga odpowiedniego planu GitHub; witryna może być publiczna.

Każde kolejne narzędzie umieszczaj w `docs/<nazwa-narzedzia>/index.html` i dodawaj link w tym README oraz w `docs/index.html`.
