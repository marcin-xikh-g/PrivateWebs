# LayerStudioManyVariants

Otwórz `index.html` bezpośrednio w przeglądarce. Wszystkie pliki aplikacji są lokalne. Nie ma CDN, telemetrii, żądań sieciowych ani procesu budowania. Pobranie samej strony HTML z hostingu nie wystarczy: offline potrzebne są również sąsiednie `app.js` i `style.css`.

Zakres: płótno 1280 × 800, pędzle okrągły/miękki/kwadratowy i gumka, kolor, rozmiar, krycie i nacisk rysika. Do 24 warstw z kolejnością, nazwą, widocznością, blokadą, duplikowaniem i kryciem. Eksport PNG. Rysunek jest przechowywany w pamięci bieżącej karty; odświeżenie ją czyści. Brak filtrów, zaznaczeń i transformacji.

## Renderery

| Tab | Faktyczna ścieżka | Koszt / ograniczenie |
| --- | --- | --- |
| 2D Direct | Malowanie i pełna kompozycja w obsłudze pointer event | Brak celowego oczekiwania na rAF; kompozycja wszystkich pikseli przy każdym pakiecie ruchu |
| 2D Desync | Jak Direct, ale kontekst prezentacji prosi o `desynchronized: true` | Wskazówka może być zignorowana; interfejs pokazuje potwierdzenie `getContextAttributes()` |
| rAF Batch | Malowanie od razu; pełna kompozycja raz na żądaną klatkę | Mniej kompozycji; prezentacja może czekać do kolejnej klatki |
| Dirty Rect | Malowanie i natychmiastowa kompozycja tylko zmienionego prostokąta | Domyślny tryb; zysk szczególnie dla małego pędzla i wielu warstw |
| Layer Stack | Warstwy są widocznymi canvasami DOM, malowanie bezpośrednio w aktywnym | Brak aplikacyjnej kompozycji podczas rysowania; więcej powierzchni dla kompozytora przeglądarki |
| Offscreen Worker | Worker maluje i komponuje dirty rect na przeniesionym OffscreenCanvas | Koszt przesyłania próbek; kopia zmienionego obszaru aktywnej warstwy wraca dopiero po śladzie |

Wszystkie warianty używają tego samego silnika pędzli, koloru i współrzędnych. Zmiana trybu zachowuje oryginalne bufory warstw i odtwarza tylko powierzchnię prezentacji, ponieważ atrybutów istniejącego kontekstu nie można przełączyć. Unika to zaokrąglania półprzezroczystych pikseli przy kopiowaniu warstw. Pędzel korzysta z `getCoalescedEvents()` z fallbackiem do zwykłego zdarzenia. Miękka końcówka jest buforowana; pętla ruchu nie wykonuje `getImageData`, generowania miniatur ani kopiowania całych warstw. Współrzędne są przeliczane ze skali CSS na rozmiar dokumentu.

Worker jest tworzony z lokalnego Bloba, również dla `file://`. Nieobsługiwane API wyłącza tab. Błąd inicjalizacji lub pracy workera przełącza na Dirty Rect; próbki niezatwierdzonego śladu pozwalają odtworzyć go bez utraty rysunku. Zmiana trybu i warstw jest blokowana na czas śladu/zatwierdzania. Worker jest kończony przy zmianie trybu i opuszczeniu strony. Komunikaty i operacje porządkowania nie dotyczą innych aplikacji użytkownika.

## Porównywanie

Rysuj ten sam ślad po przełączaniu tabów (także klawiszami 1–6). Porównaj mały i duży pędzel, kilka warstw i długie ruchy. Statystyka pokazuje średni czas CPU pakietu próbek; w rAF koszt kompozycji jest doliczany do sumy, w workerze mierzony w jego wątku. Statystyka nie obejmuje kolejki komunikatów workera, przekazania klatki do GPU ani opóźnienia monitora. Nie należy traktować jej jako pomiaru input-to-photon ani rankingu przeglądarek. Wartości zerowane są przy zmianie renderera.

Nie istnieje jeden renderer gwarantujący zerowe opóźnienie na każdym sprzęcie. Przeglądarka, sterownik, obciążenie i częstotliwość monitora wpływają na wynik. Testuj w docelowej przeglądarce; pozostałe tryby działają również bez OffscreenCanvas.

## Weryfikacja

Opcjonalny test integracyjny: `node tests/layer-studio-many-variants.cjs` z katalogu repozytorium. Wymaga Puppeteera dostępnego dla Node; można wskazać zewnętrzną instalację przez `PUPPETEER_MODULE`, a przeglądarkę przez `CHROME_PATH`. Nie są to zależności aplikacji.

Test obejmuje sześć rendererów, cztery pędzle i nacisk, rysowanie myszą, zachowanie pikseli po przełączeniu trybu, operacje na warstwach, awarię workera z odzyskaniem śladu, eksport PNG, układ mobilny i uruchomienie z `file://` przy blokadzie połączeń HTTP(S). Asercje pikseli używają stałego rasteryzatora CPU, ponieważ kontrolne odczyty pikseli mogą spowodować zmianę backendu i wygładzania w Chrome. To test poprawności, nie benchmark latencji. Przeglądarka testowa jest zamykana również po błędzie.

## Źródła techniczne

Przejrzane 13 grudnia 2026:

- [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) — buforowanie powtarzalnych elementów, osobne canvasy warstw, ograniczanie przerysowań i requestAnimationFrame.
- [MDN: HTMLCanvasElement.getContext](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext) — `desynchronized`, właściwości i niezmienność rodzaju kontekstu.
- [MDN: PointerEvent.getCoalescedEvents](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents) — zachowanie próbek ruchu istotnych dla rysowania.
- [MDN: OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) — przenoszenie rysowania do workera.
- [WHATWG: Canvas](https://html.spec.whatwg.org/dev/canvas.html) — znaczenie wskazówki `desynchronized` i cyklu prezentacji.

Oryginalny `../layer-editor/` pozostaje osobnym projektem.
