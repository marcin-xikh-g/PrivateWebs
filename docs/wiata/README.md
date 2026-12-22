# Wiata 4 × 3 m

[Otwórz model 3D](https://marcin-xikh-g.github.io/PrivateWebs/wiata/)

Narzędzie do oględzin, rozmów z ekipami i porównania zakresu wycen. Wymiary 4 × 3 m oznaczają nominalny rzut dachu bez rynny. Rozstaw osi skrajnych słupów wynosi 3,50 × 2,50 m. Środkowy słup w każdym rzędzie dzieli dłuższy bok na dwa przęsła. Przed wyceną sprawdź, czy zostaje wygodne przejście z domu i miejsce na otwarcie drzwi.

## Założenia do wyceny

Model pokazuje wolnostojący szkielet, spadek 15% w stronę rynny (45 cm na 3 m), pełne deskowanie oraz osiem paneli pokrycia. Zakłada własne drewno i podłoże betonowe.

| ID | Element | Liczba | Przekrój modelowy w mm |
| --- | --- | ---: | --- |
| S | Słupy w dwóch rzędach | 6 | 140 × 140 |
| B | Belki o długości 3900 mm | 2 | 140 × 200 |
| M | Miecze pod belkami | 8 | 90 × 100 |
| T | Miecze poprzeczne | 4 | 70 × 100 |
| K | Krokwie | 9 | 80 × 160 |
| D | Deski o długości 4000 mm | 24 | 24 × 123 |

Łącznie 53 elementy drewniane, około 1,214 m³ w geometrii modelu. Pozostałe 17 części to płyta, sześć podstaw, osiem paneli, rynna i spust.

**To koncepcja do dyskusji.** Długości mierzone po osiach nie uwzględniają zaciosów, obróbki końców, odpadów ani zapasu. Podstawy, blacha i odwodnienie są przedstawione schematycznie. Model pomija fundamenty podziemne, łączniki, obróbki blacharskie i detale warstw dachu. Nie zamawiaj cięcia z CSV. Projektant powinien sprawdzić posadowienie, nośność, stężenia, połączenia i obciążenia dla konkretnej lokalizacji. Do uzgodnienia pozostają jakość drewna i zgodność spadku z wybranym systemem dachu.

## Obsługa

- Obrót jednym palcem lub lewym przyciskiem. Przesunięcie dwoma palcami, prawym przyciskiem lub z Shift. Zbliżenie gestem szczypania, rolką albo przyciskami ±.
- Dolny pasek zawiera przywrócenie widoku, rzuty, wymiary i rozsunięcie warstw. Przycisk w prawym górnym rogu przełącza cały obszar pracy na pełny ekran, jeśli przeglądarka to obsługuje.
- Kliknij część lub wyszukaj jej ID w Elementach. Wybrana część jest turkusowa. Wybór deski z listy ukrywa pokrycie. Izolacja centruje pojedynczy element. Warstwy pozwalają odkryć ponownie cały model.
- Przesuń panel za nagłówek. Na dużym ekranie przeniesiony panel może pozostać obok kolejnego. Na telefonie widać jeden panel naraz.

## Jak poprowadzić rozmowę

1. W Ustaleniach przejrzyj dziewięć grup pytań. Zapisz odpowiedź z nazwą ekipy i datą. Zaznacz ustalenie, gdy uzgodnisz zakres.
2. Jeśli np. tylko jeden słup wymaga oględzin, wybierz go i ustaw „Dopytać”. Status pojedynczej części jest niezależny od statusu grupy. W Warstwach włącz kolory ustaleń.
3. Pobierz pytania w Markdown. Plik obejmuje otwarte grupy z odpowiedziami i części oznaczone „Dopytać” wraz z notatkami. Sprawdź treść przed przekazaniem wykonawcy.
4. W Ofertach wpisz cenę brutto, termin i potwierdzony zakres każdej ekipy. Porównanie sortuje ceny rosnąco i pokazuje braki. Brak zaznaczenia oznacza brak potwierdzenia. Ustal koszt brakujących prac przed wyborem. Licznik nie ocenia jakości fachowca.
5. W Zestawieniu pobierz CSV ze wszystkimi częściami lub kopię JSON z notatkami i ofertami.

## Dane i testy

Bez bibliotek i serwera aplikacyjnego. Dane są lokalne dla przeglądarki i adresu witryny pod kluczem `privatewebs.wiata.v1`. Kopia JSON zawiera również dane kontaktowe wpisane w notatkach. Import po potwierdzeniu zastępuje dane. Do przeniesienia na telefon użyj kopii.

Model powstaje w `model.js`, rzut i wybór pikseli w `render.js`, interfejs i eksport w `app.js` oraz `controls.js`. Uruchom `node tests/wiata.cjs` w katalogu repozytorium. Test wykorzystuje uproszczone obiekty DOM i Canvas. Do sprawdzenia lokalnie uruchom `python -m http.server 8000 --directory docs` i otwórz `http://localhost:8000/wiata/`.
