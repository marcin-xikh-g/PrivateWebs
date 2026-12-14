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

Layer Studio ma przycisk **Pełny ekran**. W pełnym ekranie pojawia się osobny przełącznik tooltipów (mysz i fokus klawiatury); Esc lub przycisk opuszcza ten widok.

**Train**, bezpośrednio przed Eksport PNG, otwiera osobne płótno treningowe. Narysuj ślad: jasna część jest Twoja, niebieska jest proponowaną kontynuacją. Backspace lub „Odrzuć” usuwa wyłącznie propozycję i daje −1. Następny ślad, „Akceptuj”, eksport, zmiana modelu lub zamknięcie treningu zatwierdza ją z +1. Samo czekanie nie daje oceny. Anulowany gest nie uczy modelu. Trening nie zmienia rysunku projektu.

W panelu pędzla włącz **Kontynuacja modelu** i wybierz model, aby dopisywać końcówki w dokumencie. Kontynuacja używa ustawień pędzla, zaznaczenia i aktywnej warstwy; pojedyncze Cofnij usuwa ślad razem z końcówką. Rysowanie w dokumencie używa modelu; uczy się go na płótnie Train.

Trzy gotowe modele **Prosty**, **Łuk**, **Gest** są dołączone do repo w `docs/layer-editor/models/*.json` i osadzone w `stroke-models.js`, bez pobierania przez sieć. To lekki model geometryczny uczący się na przykładach, nie sieć neuronowa: pierwsza połowa ludzkiego śladu jest kontekstem, druga dostarcza przykładu kontynuacji. Model dobiera długość i skręt według podobieństwa geometrii oraz ocen użytkownika. Modele startowe zawierają po dziewięć przykładów wyuczonych na syntetycznych liniach i łukach. „Nowy model” rozpoczyna pusty model z prostą kontynuacją kierunku jako punktem startowym.

Modele, oceny i wybór są zapisywane lokalnie w przeglądarce (maksymalnie 32 modele i 256 przykładów na model). Można zmienić nazwę, wyeksportować JSON i zaimportować go na innym urządzeniu; import dodaje model, nie zastępuje biblioteki. Niepoprawny JSON jest odrzucany. JSON projektu i PNG nie zawierają modeli. Przy uruchamianiu offline zachowaj obok HTML pliki `stroke-model.js`, `stroke-models.js` i `studio-training.js`. Eksport modelu jest kopią zapasową niezależną od pamięci przeglądarki.

Test silnika: `node tests/layer-studio-model.cjs`. Test treningu, importu/eksportu, pełnego ekranu, tooltipów i integracji z pędzlem: `node tests/layer-studio-training.cjs` (te same opcjonalne `PUPPETEER_MODULE` i `CHROME_PATH`). Testy przeglądarkowe zamykają własną przeglądarkę w `finally`.

**LayerStudioManyVariants** — osobny, uproszczony projekt do rysowania z pędzlami i warstwami. Sześć przełączanych rendererów: 2D Direct, 2D Desync, rAF Batch, Dirty Rect, Layer Stack i Offscreen Worker. Działa offline po otwarciu `docs/layer-studio-many-variants/index.html` z dysku; zachowaj obok `app.js` i `style.css`. Bez instalacji, serwera i zależności sieciowych. [Opis podejść i źródła](docs/layer-studio-many-variants/README.md).

## GitHub Pages

[Strona główna](https://marcin-xikh-g.github.io/PrivateWebs/)

Źródło publikacji: `main` / `docs`. Aby aktywować publikację, w [Settings → Pages](https://github.com/marcin-xikh-g/PrivateWebs/settings/pages) wybierz **Deploy from a branch**, gałąź **main**, folder **/docs** i zapisz. Adresy powyżej są docelowymi adresami Pages; zaczną działać po udanym wdrożeniu. GitHub Pages dla prywatnego repozytorium wymaga odpowiedniego planu GitHub; witryna może być publiczna.

Każde kolejne narzędzie umieszczaj w `docs/<nazwa-narzedzia>/index.html` i dodawaj link w tym README oraz w `docs/index.html`.
