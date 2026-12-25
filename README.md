# PrivateWebs

Kolekcja samodzielnych narzędzi webowych (HTML, CSS, JavaScript).

## Narzędzia

| Narzędzie | GitHub Pages | Kod źródłowy |
| --- | --- | --- |
| Image Grid Merger | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/image-grid-merger/) | [HTML](docs/image-grid-merger/index.html) |
| Layer Studio | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/layer-editor/) | [HTML](docs/layer-editor/index.html) |
| LayerStudioManyVariants | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/layer-studio-many-variants/) | [HTML](docs/layer-studio-many-variants/index.html) |
| Big Text | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/big-text/) | [HTML](docs/big-text/index.html) |
| Shelter 4 × 3 | [Open app](https://marcin-xikh-g.github.io/PrivateWebs/shelter/) | [HTML](docs/shelter/index.html) · [Guide](docs/shelter/README.md) |
| Day Heatmap | [Otwórz aplikację](https://marcin-xikh-g.github.io/PrivateWebs/day-heatmap/) | [HTML](docs/day-heatmap/index.html) · [Dane](docs/day-heatmap/days.higz) |

Image Grid Merger obsługuje drag & drop, własny rozmiar grida i celli, przezroczyste puste celle, zmianę kolejności, skalowanie bez wygładzania i eksport PNG. Obrazy nie są wysyłane na serwer.

**Layer Studio** — edytor rastrowy z niezależnymi warstwami, importem i wklejaniem obrazów, pędzlem, gumką, zaznaczeniem, wiadrem, kształtami, transformacjami, filtrami, trybami mieszania, historią cofania, eksportem PNG i zapisem edytowalnego projektu JSON. Przetwarzanie lokalne w przeglądarce.

Renderer Layer Studio: **Canvas 2D Dirty Rect**. Pędzel i gumka odświeżają zmieniony obszar bez oczekiwania na klatkę animacji; uwzględniają zaznaczenie, położenie, krycie i mieszanie warstw. Bez PixiJS i zależności CDN. Opcjonalny test integracyjny: `node tests/layer-studio-dirty-rect.cjs` (wymaga zewnętrznej instalacji Puppeteera, wskazywanej również przez `PUPPETEER_MODULE`; przeglądarkę można wskazać przez `CHROME_PATH`).

Layer Studio ma przycisk **Pełny ekran**. W pełnym ekranie pojawia się osobny przełącznik tooltipów (mysz i fokus klawiatury); Esc lub przycisk opuszcza ten widok.

Na tablecie dwa palce przesuwają viewport. Po dołożeniu drugiego palca pierwsze pociągnięcie lub operacja narzędzia zostaje anulowana, a środek dwóch dotyków prowadzi przesunięcie. Po podniesieniu jednego palca rysowanie jest wstrzymane do odłożenia wszystkich palców. Kolejny gest jednym palcem znów rysuje. Przesuwanie działa też od marginesu płótna; dodanie trzeciego palca nie powoduje skoku widoku. Dotyk dłoni podczas aktywnego rysowania rysikiem nie uruchamia przesuwania. Mysz zachowuje Spację + przeciąganie i środkowy przycisk. Test emulowanego dotyku: `node tests/layer-studio-touch-pan.cjs` (opcjonalne `PUPPETEER_MODULE` / `CHROME_PATH`).

**Train**, bezpośrednio przed Eksport PNG, otwiera osobne płótno treningowe. Narysuj ślad: jasna część jest Twoja, niebieska jest proponowaną kontynuacją. Każdy Backspace lub „Inny wariant” daje −1 i natychmiast zastępuje propozycję nową kontynuacją tego samego śladu. Można wielokrotnie odrzucać bez ponownego rysowania; numer wariantu widać pod płótnem. Ludzki ślad pozostaje bez zmian, a odrzucone końcówki znikają. Następny ślad, „Akceptuj”, eksport, zmiana modelu lub zamknięcie treningu zatwierdza bieżący wariant z +1 i zapamiętuje jego przebieg. Samo czekanie nie daje oceny. Gest anulowany przez system nie daje oceny; skrót mocnego odrzucenia zachowuje ocenę ujemną. Trening nie zmienia rysunku projektu.

W panelu pędzla włącz **Kontynuacja modelu** i wybierz model, aby dopisywać końcówki w dokumencie. Kontynuacja używa ustawień pędzla, zaznaczenia i aktywnej warstwy; pojedyncze Cofnij usuwa ślad razem z końcówką. Rysowanie w dokumencie używa modelu; uczy się go na płótnie Train.

W Train klawisz `\` lub „Anuluj gest −5” daje aktualnej propozycji silną ocenę ujemną: pamięć przykładów ustawia jej wagę na −20, wobec zwykłego kroku −4 po Backspace; ocena −5 trafia także do uczenia sieci. Usuwa cały bieżący gest wraz z końcówką i wraca do stanu płótna sprzed gestu. Wcześniejsze zaakceptowane ślady i oceny pozostają zachowane; nowy wariant nie powstaje. Skrót działa również podczas rysowania: anuluje ślad i ocenia propozycję, jeśli gest jest już wystarczająco długi. Anulowany gest nie pozostawia automatycznego pozytywnego przykładu. Licznik odrzuceń rośnie o jedno działanie. W polach tekstowych `\` wpisuje znak.

Cztery modele startowe **Prosty**, **Łuk**, **Gest** i **Meander** pozostają dostępne offline. Meander zachowuje 256 przykładów z treningu użytkownika oraz historyczne oceny +14 / −414. Oryginały JSON v1/v2 są zgodne z nowym systemem i służą również jako dane startowe do wstępnego uczenia sieci. `node scripts/build-stroke-presets.cjs` odbudowuje lokalny bundle, zachowując źródło `models/meander.json`.

Nowy silnik ma **487 871 uczonych parametrów**. Generator ma sześć warstw obliczeniowych: `528 → 320 → 256 → 192 → 128 → 64 → 126`; osobna sieć oceniająca: `662 → 192 → 96 → 1`. Wszystkie warstwy są uczone propagacją wsteczną z momentum i ograniczaniem gradientów. Generator uczy się zaakceptowanych kontynuacji, a sieć oceniająca uczy się wszystkich ocen. Pamięć przykładów geometrycznych zapewnia początkowe propozycje oraz natychmiastową reakcję na odrzucenia. Wstępny trening starszych modeli odbywa się lokalnie w tle.

Kontynuacja jest oceniana także względem całego gestu, z którego wychodzi. Dodatkowe 16 cech opisuje wspólny kształt gestu i końcówki, przecięcia z wcześniejszym śladem, odległość od początku i reszty gestu, domykanie kształtu, kierunek łączenia oraz nakładanie się na już narysowane odcinki. Oceny uczą model, które takie relacje są pożądane. Dla dobrze dopasowanego łuku dostępne są propozycje dalszego prowadzenia tego łuku i jego domknięcia; odrzucony wariant nie wraca od razu po Backspace. Różnorodność propozycji i ostre załamania pozostają obsługiwane.

Starsze wagi sieci oceniającej z 646 wejściami są automatycznie rozszerzane do 662. Nowe kolumny zaczynają się od zera; wcześniejsze wagi, momentum, generator oraz liczniki są zachowane. Nowe cechy relacyjne mogą uczyć się również z już zapisanych ocen, ponieważ dane zawierają cały gest wejściowy. `.gestj` pozostaje zgodny; wewnętrzna wersja sieci wynosi teraz 2, format modelu nadal ma wersję 3.

Wyjście generatora jest rekonstruowane jako ciągły stroke z 64 równomiernie rozłożonymi krokami. Gładkie fragmenty korzystają z sześciennej krzywej B-spline. Ostre załamania są wykrywane po skoncentrowanej zmianie kierunku oraz stabilnych odcinkach przed i za narożnikiem; pozostają ostrymi wierzchołkami. Model przenosi rytm i kąty takich załamań do kontynuacji, z wariantami pozycji i kąta. Uwzględnia bieżący gest oraz kanciaste przykłady z ostatnich gestów i zapisanej biblioteki. Kolejne Backspace poszerzają też różnorodność kanciastych wariantów. Gładkie łuki i przypadkowe drgania nie są automatycznie zamieniane na narożniki.

Kontynuacja zaczyna się dokładnie na końcu ludzkiego śladu i podąża początkowo jego kierunkiem. Równe kroki i kontrola przebiegu zapobiegają gęstemu zygzakowi i efektowi skupiska cząstek, zachowując możliwość pętli i samoprzecięć. Wpływ sieci rośnie wraz z treningiem generatora na dobrych przykładach; serie samych ocen ujemnych nie zwiększają wpływu niewyuczonego generatora. Dotychczasowe wagi `.gestj` pozostają zgodne.

Gest jest analizowany jako **64 punkty** rozmieszczone według przebytej odległości. Wejście zawiera pozycje, kierunki odcinków, krzywiznę, długość i samoprzecięcia, w tym zamknięte pętle. Kontekst stylu obejmuje statystyki całej wyuczonej biblioteki aktywnego modelu oraz **5 ostatnich gestów**. Losowy sygnał wejściowy i próbkowanie kandydatów powodują, że podobny gest otrzymuje różne warianty. Kolejne Backspace rozszerzają wyszukiwanie dla tego konkretnego gestu: od bliskich odmian po zmiany długości, kierunku, łuki, fale, pętle i zawracanie. Nowy gest rozpoczyna własne wyszukiwanie.

**Sterowanie i oceny pozostają takie jak wcześniej.** Nowe wagi aktualizują się po **5 ocenach**, w lokalnym Workerze. Oceny od razu wpływają na pamięć propozycji. Trening korzysta z bieżącej piątki oraz wcześniejszych zaakceptowanych przykładów; późniejsze oceny czekają na własną serię. W interfejsie widać zebraną serię, trening w tle oraz liczbę zebranych i nauczonych gestów. Przerwanie strony kończy Worker, a niewykorzystane oceny pozostają w zapisie do dalszego uczenia.

Eksport ma rozszerzenie **`.gestj`**, a zawartość jest JSON-em (`format: LayerStudioStrokeModel`, `version: 3`). Zawiera wagi obu sieci, stan optymalizatora, przykłady, ostatnie gesty, zagregowany styl i liczniki. Tablice Float32 są zapisane bezstratnie jako ciągi `float32-le-base64` wewnątrz JSON, aby ograniczyć rozmiar. Import przyjmuje `.gestj` oraz dotychczasowe `.json` v1/v2 (do 32 MB); dodaje model do biblioteki. Eksport czeka na zakończenie pełnych serii treningu, a niepełna seria również trafia do pliku.

W `statistics` są osobne liczniki: `gesturesCollected` (zaobserwowane gesty), `gesturesTrained` (różne gesty rzeczywiście użyte w zakończonych seriach), `ratingsCollected`, `ratingsUsed`, `batchesCompleted` i `legacyExamples`. Pięć ocen tego samego gestu zwiększa liczbę nauczonych gestów o jeden. Starszy JSON nie zawierał pełnego licznika historycznych gestów: nowe liczniki zaczynają się od zera, a stare przykłady i oceny pozostają zachowane.

Biblioteka modeli i wagi są przechowywane lokalnie w **IndexedDB**; ustawienia interfejsu pozostają w localStorage. Dotychczasowa biblioteka localStorage jest migrowana. Limit to 32 modele, 256 przykładów geometrycznych i 128 ostatnich ocen z pełnymi cechami na model; zagregowany styl zachowuje wpływ wcześniejszych zaakceptowanych gestów. Kopia `.gestj` umożliwia przenoszenie między urządzeniami. PNG i JSON projektu nie zawierają modeli. Offline zachowaj obok HTML pliki `stroke-model.js`, `stroke-models.js`, `gesture-network.js`, `gesture-policy.js`, `gesture-storage.js` i `studio-training.js`. Nie ma CDN ani żądań sieciowych.

Testy rdzeni: `node tests/layer-studio-model.cjs` oraz `node tests/layer-studio-neural.cjs` (rzeczywiste uczenie, 64 punkty, samoprzecięcia, granice serii i zapis wag). Test integracyjny: `node tests/layer-studio-training.cjs` (kontrole, pliki, migracja, import/eksport, pamięć, pełny ekran, mobile i offline); opcjonalne `PUPPETEER_MODULE` i `CHROME_PATH`. Testy przeglądarkowe zamykają własną przeglądarkę w `finally`.

W widżecie **Train** są trzy tryby: kontynuacja pędzla, **Sigil Train · lewy / prawy** oraz **Wiggle Train**. Oba treningi sigili korzystają z biblioteki modeli `.siglj`, ale zachowują osobne szkice i próby podczas przełączania trybów.

**Sigil Train** dzieli płótno na lewy i prawy region. Narysuj kilka pobliskich linii po dowolnej stronie i zaakceptuj: oryginał pozostaje na miejscu, a w przeciwległym regionie pojawia się jeden skopiowany gest (biały) i reszta dorysowana przez model (niebieskie), z taką samą liczbą pociągnięć. Akceptacja po lewej tworzy próbę po prawej; akceptacja po prawej tworzy próbę po lewej. Backspace rolluje wyłącznie próbę i nie zmienia oryginału. Nowy rysunek w regionie próby zastępuje jej podgląd; po jego akceptacji kierunek zamienia się. Można wskazać region przyciskiem lub zacząć w nim rysować. Przeciągnięcie przez środek nie przenosi rozpoczętej linii do drugiego regionu. Wyczyść region działa tylko po wybranej stronie, a anulowanie usuwa tylko próbę.

**Wiggle Train** zachowuje wcześniejszy mechanizm na jednym płótnie: narysuj sigil i zaakceptuj całość, a rysunek zastąpi próba z jednym gestem wejściowym i dorysowaną resztą. Rozpoczęcie nowego rysunku usuwa cały podgląd próby.

W obu trybach pierwsza linia jest kotwicą grupy; kolejne mogą dołączać przez pobliskie linie. Izolowane, odległe ślady są szare i nie trafiają do treningu. Podczas szkicowania Backspace cofa ostatnią linię; samo narysowanie, zamknięcie okna ani eksport nie zatwierdzają szkicu. Podczas próby Backspace daje −1 i generuje kolejny wariant z tego samego gestu; kolejne odrzucenia zwiększają różnorodność układu. Przycisk anulowania lub `\` daje −5 i usuwa próbę. Akceptacja próby albo rozpoczęcie nowego rysunku daje +1. Oceny prób wpływają na dobór wzorców i nie zwiększają liczników nauczonych ludzkich sigili i gestów. Szkice, porównania i próby są tymczasowe, a modele i oceny zapisują się w IndexedDB i `.siglj`.

Wybór **Interpretacja** jest wspólny dla pędzla i treningu oraz zapisywany w modelu. **Kolejność gestów** dodaje elementy w kolejności z przykładu. **Najbliższy element** dopasowuje również inne linie wejściowe wzoru i wybiera najbliższy brakujący element względem końca ostatniego gestu. **Kompozycja stylu** łączy proporcje pasujących przykładów i tworzy wariant układu; transformacje zachowują geometrię narożników. Strategie można zmieniać również podczas oglądania próby.

Model sigila jest osobną pamięcią przykładów wieloliniowych: analizuje kształty, długości, kolejność i wzajemne położenie pociągnięć w układzie pierwszego gestu. Zachowuje ostre narożniki i rozłączne elementy. W bibliotece mogą być różne warianty stylu; podobny gest początkowy może wybrać inny pasujący przykład. To osobny model geometryczny, bez wag sieci kontynuacji. Zaznacz **Sigil** w panelu pędzla i wybierz model: pierwszy gest dopasowuje skalę, obrót i położenie wzoru, a model dodaje jedną brakującą linię. Kolejny pobliski gest jest analizowany względem pozostałych elementów; pasujący element liczy się jako już narysowany. Odległy gest rozpoczyna nowy sigil. Po ukończeniu wzoru model przestaje dodawać linie. Cofanie obejmuje jednocześnie gest i dodany element; rysowanie respektuje zaznaczenie, blokadę warstwy oraz ustawienia pędzla. Checkboxy Sigil i Kontynuacja modelu wybierają jeden sposób asysty.

Kropka na istniejącej linii uruchamia następny element sigila bez pozostawiania farby ani zużywania miejsca na nowy gest. Można wrócić kropką również do jednego z ostatnich 16 sigili. Dla linii bez zachowanej sekwencji lokalny fragment obrazu wyznacza gest wejściowy. Kropka na ukończonym sigilu niczego nie maluje i nie tworzy pustej operacji cofania. Kropka poza istniejącym śladem pozostaje zwykłym śladem pędzla.

Plik `.siglj` zachowuje także `strategy`, oceny wzorców `scores` i liczniki `ratings.accepted/rejected`. Dotychczasowe pliki wersji 1 bez tych pól otrzymują strategię kolejności i zerowe oceny. Próba odtwarzania i bieżący szkic są tymczasowe; do modelu trafiają tylko zaakceptowane grupy oraz oceny prób.

Biblioteka sigili ma osobny zapis IndexedDB i wybór aktywnego modelu. Pliki **`.siglj`** zawierają JSON z `kind: layer-studio-sigil`, wersją 1, nazwą, przykładami oraz licznikami `statistics.sigilsTrained` i `statistics.gesturesTrained`. Import/eksport jest w trybie Sigil Train. Limit: 32 modele, 256 ostatnich sigili, 32 linie w sigilu i 256 punktów na linię; historyczne liczniki zachowują łączną liczbę nauczonych grup i gestów. Początkowa biblioteka jest pusta — naucz własny model lub zaimportuj gotowy. Offline zachowaj dodatkowo `sigil-model.js` i `studio-sigil.js`. Testy: `node tests/layer-studio-sigil.cjs` oraz `node tests/layer-studio-sigil-ui.cjs` (te same zmienne Puppeteera co wyżej).

Dopasowanie sigila korzysta z 64 punktów całego gestu początkowego, więc krótki końcowy zakręt nie obraca całego wzoru. Warianty są wybierane spośród wszystkich pasujących przykładów w bibliotece. Pamięć jednego modelu ma dodatkowy budżet 400 000 punktów: najstarsze przykłady są usuwane po przekroczeniu budżetu, a liczniki historyczne pozostają zachowane. Dzięki temu własny eksport mieści się w limicie importu 32 MB.

**LayerStudioManyVariants** — osobny, uproszczony projekt do rysowania z pędzlami i warstwami. Sześć przełączanych rendererów: 2D Direct, 2D Desync, rAF Batch, Dirty Rect, Layer Stack i Offscreen Worker. Działa offline po otwarciu `docs/layer-studio-many-variants/index.html` z dysku; zachowaj obok `app.js` i `style.css`. Bez instalacji, serwera i zależności sieciowych. [Opis podejść i źródła](docs/layer-studio-many-variants/README.md).

**Big Text** — minimalistyczny edytor tekstu wycentrowanego w pionie i poziomie, z automatycznym zawijaniem, regulacją rozmiaru fontu i kolorów oraz lokalnym zapisem tekstu i ustawień. Działa offline bez bibliotek.

**Day Heatmap** — pełnoekranowa siatka dni (kwadraty 10×10 px, 1 px odstępu), zaczynająca się od 13 grudnia 2026 r. Dni są grupowane kalendarzowo po miesiącach bez dodatkowego odstępu. Pierwszy kwadrat miesiąca ma cienki znacznik. Kolor interpoluje między bielą (0h), różem (1h), czerwienią (5h), prawie czarną czerwienią (8h) i czernią (10h+). Hover, kliknięcie/dotyk lub strzałki klawiatury pokazują datę, miesiąc, godziny i notatkę. Dni bez wpisu pozostają białe. Siatka wypełnia ekran kolejnymi dniami, a w razie potrzeby przewija się do ostatniego zapisanego dnia.

Źródło danych: [`days.higz`](docs/day-heatmap/days.higz), wczytywany automatycznie przy otwarciu strony. Rozszerzenie jest własne; plik może zawierać JSON, np.:

```json
{
  "days": [
    { "date": "x261213", "note": "Przykładowa notatka", "hours": "3h30m" },
    { "date": "x261214", "note": "Inna notatka", "hours": "0.5d" }
  ]
}
```

Można również zapisać ten sam plik jako zwykły tekst UTF-8 (trzy linie na wpis, między wpisami opcjonalna pusta linia):

```text
x261213
Przykładowa notatka
3h30m

x261214
Inna notatka
0.5d
```

Obsługiwane są daty `xYYMMDD` (lata 2000–2099) oraz ISO `YYYY-MM-DD`, godziny np. `3h30m`, `3.5h`, `45m`, `0.5d` (1d = 8h) i liczby oznaczające godziny. JSON przyjmuje również obiekt `{"days":{"x261213":{"note":"…","hours":3.5}}}` lub tekst z wpisami w polu `days`. Startowy plik danych jest pusty. Repozytorium i GitHub Pages są publiczne: prywatny plik `.higz` / `.json` można przeciągnąć na stronę, co zastępuje dane jedynie lokalnie, bez wysyłania i bez zapisywania w repozytorium. Testy: `node tests/day-heatmap.cjs`; opcjonalnie `node tests/day-heatmap-ui.cjs` (Playwright, opcjonalne `PLAYWRIGHT_MODULE`, `CHROME_PATH`).

## GitHub Pages

[Strona główna](https://marcin-xikh-g.github.io/PrivateWebs/)

Źródło publikacji: `main` / `docs`. Aby aktywować publikację, w [Settings → Pages](https://github.com/marcin-xikh-g/PrivateWebs/settings/pages) wybierz **Deploy from a branch**, gałąź **main**, folder **/docs** i zapisz. Adresy powyżej są docelowymi adresami Pages; zaczną działać po udanym wdrożeniu. GitHub Pages dla prywatnego repozytorium wymaga odpowiedniego planu GitHub; witryna może być publiczna.

Każde kolejne narzędzie umieszczaj w `docs/<nazwa-narzedzia>/index.html` i dodawaj link w tym README oraz w `docs/index.html`.
