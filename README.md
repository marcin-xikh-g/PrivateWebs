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

Na tablecie dwa palce przesuwają viewport. Po dołożeniu drugiego palca pierwsze pociągnięcie lub operacja narzędzia zostaje anulowana, a środek dwóch dotyków prowadzi przesunięcie. Po podniesieniu jednego palca rysowanie jest wstrzymane do odłożenia wszystkich palców. Kolejny gest jednym palcem znów rysuje. Przesuwanie działa też od marginesu płótna; dodanie trzeciego palca nie powoduje skoku widoku. Dotyk dłoni podczas aktywnego rysowania rysikiem nie uruchamia przesuwania. Mysz zachowuje Spację + przeciąganie i środkowy przycisk. Test emulowanego dotyku: `node tests/layer-studio-touch-pan.cjs` (opcjonalne `PUPPETEER_MODULE` / `CHROME_PATH`).

**Train**, bezpośrednio przed Eksport PNG, otwiera osobne płótno treningowe. Narysuj ślad: jasna część jest Twoja, niebieska jest proponowaną kontynuacją. Każdy Backspace lub „Inny wariant” daje −1 i natychmiast zastępuje propozycję nową kontynuacją tego samego śladu. Można wielokrotnie odrzucać bez ponownego rysowania; numer wariantu widać pod płótnem. Ludzki ślad pozostaje bez zmian, a odrzucone końcówki znikają. Następny ślad, „Akceptuj”, eksport, zmiana modelu lub zamknięcie treningu zatwierdza bieżący wariant z +1 i zapamiętuje jego przebieg. Samo czekanie nie daje oceny. Anulowany gest nie uczy modelu. Trening nie zmienia rysunku projektu.

W panelu pędzla włącz **Kontynuacja modelu** i wybierz model, aby dopisywać końcówki w dokumencie. Kontynuacja używa ustawień pędzla, zaznaczenia i aktywnej warstwy; pojedyncze Cofnij usuwa ślad razem z końcówką. Rysowanie w dokumencie używa modelu; uczy się go na płótnie Train.

W Train klawisz `\` lub „Anuluj gest −5” daje aktualnej propozycji silną ocenę ujemną: ustawia jej wagę na −20, wobec zwykłego kroku −4 po Backspace. Usuwa cały bieżący gest wraz z końcówką i wraca do stanu płótna sprzed gestu. Wcześniejsze zaakceptowane ślady i oceny pozostają zachowane; nowy wariant nie powstaje. Skrót działa również podczas rysowania: anuluje ślad i ocenia propozycję, jeśli gest jest już wystarczająco długi. Anulowany gest nie pozostawia automatycznego pozytywnego przykładu. Licznik odrzuceń rośnie o jedno działanie. W polach tekstowych `\` wpisuje znak.

Cztery gotowe modele **Prosty**, **Łuk**, **Gest** i **Meander** są dołączone do repo w `docs/layer-editor/models/*.json` i osadzone w `stroke-models.js`, bez pobierania przez sieć. To lekki model geometryczny uczący się na przykładach, nie sieć neuronowa. Model opisuje cały ślad 17 punktami rozmieszczonymi według przebytej odległości, zachowując kolejność zakrętów. Dopasowanie jest niezależne od pozycji i obrotu; długość gestu w pikselach jest osobną cechą. Krótkie i długie gesty o tym samym kształcie mogą mieć różne wyuczone kontynuacje i oceny. Długość jest sumą odcinków ścieżki. Pierwsza połowa ludzkiego śladu dostarcza kontekstu, druga jest przykładem rzeczywistej trajektorii kontynuacji. Ocena propozycji zapisuje dodatkowo cały wejściowy ślad, jego długość i dokładny zaproponowany przebieg. Akceptacja uczy odtwarzania wybranej końcówki dla tego kształtu i długości. Kontynuacja zachowuje wyuczoną proporcję długości do wejściowego gestu, bez wcześniejszego limitu 180 px. Pod płótnem Train wyświetlane są długości gestu i aktualnej propozycji.

Po odrzuceniu silnik szuka w wyuczonych trajektoriach i mutuje długość, rozkład zakrętów oraz falowanie kontynuacji. Różnorodność rośnie wraz z liczbą Backspace dla tego konkretnego gestu: od bliskich odmian po szeroki dobór kierunków, łuków, krzywych S, fal, pętli i zawracających końcówek. Parametry zmieniają się w kolejnych próbach. Każda próba porównuje 28 kandydatów i premiuje różnice kształtu oraz długości względem ostatnich propozycji. W Train widać etap „blisko gestu”, „szersze poszukiwanie” lub „duża różnorodność”. Nowy gest zeruje etap poszukiwań; wyuczone oceny modelu pozostają zapisane. Numer próby rośnie bez limitu; silnik nie przechodzi w kółko przez zamkniętą listę presetów. Ostatnie 256 odrzuconych wariantów jest pomijane w bieżącym wyszukiwaniu, a oceny trwale wpływają na model. Modele Prosty, Łuk i Gest zawierają po dziewięć przykładów wyuczonych na syntetycznych liniach i łukach. Meander pochodzi z treningu użytkownika: 256 zachowanych przykładów, 14 akceptacji i 414 odrzuceń. Jest domyślny dla nowej biblioteki i jest dodawany jednorazowo do istniejących bibliotek bez zastępowania własnych modeli ani zmiany wyboru. Jego źródłem jest `models/meander.json`; odbudowa bundla zachowuje te dane. Odbudowa: `node scripts/build-stroke-presets.cjs`. Pusty model zaczyna od sekwencji zakrętów narysowanego śladu.

Modele, oceny i wybór są zapisywane lokalnie w przeglądarce (maksymalnie 32 modele i 256 przykładów na model). Można zmienić nazwę, wyeksportować JSON i zaimportować go na innym urządzeniu; import dodaje model, nie zastępuje biblioteki. JSON v2 przechowuje pełne kształty i trajektorie. Dotychczasowy JSON v1 i zapisane modele są nadal odczytywane, z zachowaniem nazw, przykładów i ocen; dawne przykłady nie zawierają pełnych śladów, więc korzystają z wcześniejszego dopasowania, a nowe uczą już pełnego przebiegu. Niepoprawny JSON jest odrzucany. JSON projektu i PNG nie zawierają modeli. Przy uruchamianiu offline zachowaj obok HTML pliki `stroke-model.js`, `stroke-models.js` i `studio-training.js`. Eksport modelu jest kopią zapasową niezależną od pamięci przeglądarki.

Nowe przykłady JSON v2 mają dodatkowo pole `length` (długość wejściowego gestu w pikselach). Starsze v2 bez tego pola nadal działają: zachowują poprzednie przykłady, a nowy trening dopisuje długości.

Test silnika: `node tests/layer-studio-model.cjs`. Test treningu, importu/eksportu, pełnego ekranu, tooltipów i integracji z pędzlem: `node tests/layer-studio-training.cjs` (te same opcjonalne `PUPPETEER_MODULE` i `CHROME_PATH`). Testy przeglądarkowe zamykają własną przeglądarkę w `finally`.

**LayerStudioManyVariants** — osobny, uproszczony projekt do rysowania z pędzlami i warstwami. Sześć przełączanych rendererów: 2D Direct, 2D Desync, rAF Batch, Dirty Rect, Layer Stack i Offscreen Worker. Działa offline po otwarciu `docs/layer-studio-many-variants/index.html` z dysku; zachowaj obok `app.js` i `style.css`. Bez instalacji, serwera i zależności sieciowych. [Opis podejść i źródła](docs/layer-studio-many-variants/README.md).

## GitHub Pages

[Strona główna](https://marcin-xikh-g.github.io/PrivateWebs/)

Źródło publikacji: `main` / `docs`. Aby aktywować publikację, w [Settings → Pages](https://github.com/marcin-xikh-g/PrivateWebs/settings/pages) wybierz **Deploy from a branch**, gałąź **main**, folder **/docs** i zapisz. Adresy powyżej są docelowymi adresami Pages; zaczną działać po udanym wdrożeniu. GitHub Pages dla prywatnego repozytorium wymaga odpowiedniego planu GitHub; witryna może być publiczna.

Każde kolejne narzędzie umieszczaj w `docs/<nazwa-narzedzia>/index.html` i dodawaj link w tym README oraz w `docs/index.html`.
