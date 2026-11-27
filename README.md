# Kistenkeller – ein Sokoban im Retro-Stil

Kistenkeller ist ein vollständiges Sokoban-Spiel für den Browser mit Pixel-Art-Grafik im Stil klassischer
Dungeon-Crawler. Es nutzt HTML5 Canvas und reines JavaScript und kommt ohne Frameworks, Build-Schritt und Server aus.

- 25 eigene Level mit steigendem Schwierigkeitsgrad. Jedes wurde maschinell auf Lösbarkeit geprüft.
- Alle Grafiken wurden selbst erstellt (PNG-Sprite-Sheets, per Skript generiert). Die Soundeffekte entstehen per WebAudio.
- Steuerung per Tastatur, Maus (in Menüs) und Gamepad (wird automatisch erkannt).
- Undo, Neustart, Zug- und Push-Zähler, Levelauswahl, Bestwerte und Spielstand im LocalStorage.

---

## Starten

**Variante 1 – direkt:** `index.html` doppelklicken bzw. im Browser öffnen. Das funktioniert auch über `file://`.

**Variante 2 – lokaler Webserver** (optional):

```bash
cd sokoban
python3 -m http.server 8000
# danach http://localhost:8000 öffnen
```

Getestet mit aktuellen Versionen von Chrome/Chromium, Edge (Chromium) und Firefox.

---

## Steuerung

| Aktion | Tastatur | Gamepad |
|---|---|---|
| Bewegen / Menü navigieren | Pfeiltasten, WASD | Linker Stick, Steuerkreuz |
| Bestätigen | Enter, Leertaste | A |
| Zug rückgängig | Z, U, Backspace | B |
| Level neu starten | R | Y |
| Pause-Menü | Esc, P | Start |
| Zurück (in Menüs) | Esc, Backspace | B |
| Ton an/aus | M | – |
| FPS-Anzeige | F2 | – |

In Menüs funktioniert auch die Maus. Die Tastenhinweise in der Fußzeile passen sich dem zuletzt benutzten Gerät an
(Tastatur- oder Gamepad-Symbole).

---

## Spielregeln

- Die Spielfigur läuft über den Boden und kann **genau eine** Kiste schieben, niemals ziehen.
- Wände und andere Kisten blockieren.
- Ein Level ist geschafft, wenn **alle Kisten auf Runen** (Zielfeldern) stehen.
- **Züge** zählt jeden Schritt, **Pushes** jeden Schritt, bei dem eine Kiste bewegt wird. Pro Level werden die Bestwerte gespeichert.
- Freigabe: Es sind immer die nächsten 3 ungelösten Level spielbar. Wer an einem Level hängt, kann also weiterspielen.
- Ein angefangenes Level wird nach jedem Zug gespeichert und lässt sich im Titelmenü über **„Fortsetzen“** wieder aufnehmen.

---

## Projektstruktur

```
sokoban/
├── index.html                 Einstiegspunkt, lädt die Skripte in Abhängigkeitsreihenfolge
├── css/style.css              Bühne, Zentrierung, pixelgenaue Skalierung
├── assets/
│   ├── favicon.png
│   └── sprites/               Alle Grafiken (generiert von tools/generate_sprites.py)
│       ├── tiles.png          Boden, Wände, Kisten, Runen, Fackeln
│       ├── player.png         Spielfigur, 4 Richtungen × Animationsphasen
│       ├── font.png           Eigene 6×8-Bitmap-Schrift (inkl. Umlaute)
│       ├── ui.png             Panels, Tastensymbole, Gamepad-Buttons, Icons
│       ├── light.png          Lichtkegel für die Fackelbeleuchtung
│       └── logo.png           Titel-Schriftzug
├── js/
│   ├── core/                  Namespace, Konfiguration, Speicher
│   │   ├── namespace.js       window.Sokoban, Richtungen, Hilfsfunktionen
│   │   ├── config.js          Alle Konstanten (Auflösung, Timing, Farben …)
│   │   └── storage.js         Versionierter LocalStorage-Zugriff
│   ├── levels/                Levelverwaltung
│   │   ├── levelData.js       Die 25 Level im XSB-Format
│   │   ├── levelParser.js     XSB → unveränderliches Level-Objekt (+ Validierung)
│   │   └── levelManager.js    Freischaltung, Bestwerte, Sitzung
│   ├── game/
│   │   └── sokobanGame.js     Reine Spiellogik (Regeln, Undo, Replay) – kein DOM
│   ├── input/
│   │   └── inputManager.js    Tastatur, Gamepad und Zeiger → abstrakte Aktionen
│   ├── audio/
│   │   └── sound.js           Synthetisierte Soundeffekte (WebAudio)
│   ├── render/                Rendering
│   │   ├── assets.js          Bilder laden, Sprite-Atlas
│   │   ├── bitmapFont.js      Text mit der Pixel-Schrift
│   │   ├── uiKit.js           Panels, Tastenhinweise, Menü-Komponente
│   │   └── levelRenderer.js   Spielfeld, Beleuchtung, Animation
│   ├── ui/                    Bildschirme
│   │   ├── screenManager.js   Bildschirm-Stack mit Überblendungen
│   │   ├── backdrop.js        Animierter Menühintergrund
│   │   └── screens/           Titel, Levelauswahl, Spiel, Pause/Sieg/Hilfe/Bestätigung
│   └── main.js                App: Game-Loop, Skalierung, Navigation
└── tools/                     Entwicklungswerkzeuge (vom Spiel nicht benötigt)
    ├── generate_sprites.py    Erzeugt sämtliche PNG-Grafiken
    ├── verify-levels.js       Prüft alle Level mit dem Solver
    ├── forge.js               „Level-Schmiede“: Rückwärtssuche für Startpositionen
    ├── lib/board.js, solver.js
    └── layouts/               Handentworfene Räume als Eingabe für forge.js
```

---

## Architekturentscheidungen

### 1. Klassische Skripte mit Namespace statt ES-Modulen
Browser blockieren ES-Module (`<script type="module">`), wenn eine Seite über `file://` geöffnet wird (CORS).
Das Spiel soll aber per Doppelklick laufen. Deshalb ist jede Datei ein IIFE, das seine Exporte am globalen
Namespace `window.Sokoban` registriert. Die Abhängigkeiten ergeben sich aus der Reihenfolge der `<script>`-Tags
in `index.html`. Trotzdem hat jede Datei genau eine Verantwortung und eine klar definierte öffentliche API.
Eine spätere Umstellung auf ES-Module mit Bundler wäre rein mechanisch.

### 2. Strikte Trennung von Logik, Eingabe, Rendering und Levelverwaltung
- **`SokobanGame`** enthält nur die Regeln: Zug, Push, Undo, Siegprüfung, Replay. Es hat keine Abhängigkeit zu DOM,
  Canvas oder Zeit. Deshalb laufen dieselben Regeln auch in Node (Tests, Werkzeuge).
  Züge liefern ein Ergebnisobjekt (`moved`, `pushed`, `boxId` …), aus dem die Darstellung ihre Animationen ableitet.
- **`InputManager`** übersetzt Geräte in **Aktionen** (`up`, `confirm`, `undo`, `pause` …). Bildschirme fragen
  nur Aktionen ab und kennen keine Tasten. Neue Belegungen oder Geräte ändern also nur eine Datei.
  Die Tastenwiederholung ist für alle Geräte vereinheitlicht, damit ein gehaltener Stick sich wie eine gehaltene Taste anfühlt.
- **`LevelRenderer`** zeichnet einen Spielzustand, verändert ihn aber nie.
- **`LevelManager`** kapselt Freischaltung, Bestwerte und Sitzungen über dem `SaveStore`.

### 3. Bildschirm-Stack
Titel, Levelauswahl, Spiel und die Overlays (Pause, Sieg, Hilfe, Bestätigung) sind eigenständige Screen-Objekte
mit `update(dt, input)` und `render(ctx)`. Der `ScreenManager` verwaltet sie als Stapel. Overlays liegen über dem
Spielbildschirm, der darunter weiter gezeichnet, aber nicht aktualisiert wird. Neue Bildschirme brauchen keine
Änderungen an bestehenden.

### 4. 60 FPS durch Caching und feste Zeitschritte
- Der statische Teil eines Levels (Boden, Wände, Schatten, Variationen) wird **einmal** in einen Offscreen-Canvas
  gerendert. Pro Frame kommen nur die dynamischen Objekte dazu (Kisten, Figur, Runen, Fackeln, Licht).
- Getönte Schrift-Glyphen werden pro Farbe gecacht.
- Der Game-Loop läuft über `requestAnimationFrame`. `dt` wird begrenzt, damit das Spiel nach einem Tab-Wechsel nicht springt.
  Animationen sind zeitbasiert, also unabhängig von der Bildwiederholrate.
- Während einer Schrittanimation wird genau eine weitere Eingabe gepuffert. So bleibt schnelles Spielen flüssig,
  ohne dass Eingaben verloren gehen.

### 5. Pixelgenaue Skalierung
Die Spiellogik arbeitet in einer virtuellen Auflösung von 480×270 (16:9, 16-px-Kacheln). Der Backing-Store des
Canvas wird jedoch auf ein **ganzzahliges Vielfaches in Geräte-Pixeln** gesetzt (berücksichtigt `devicePixelRatio`).
Der Zoom der Level-Ansicht wird so gewählt, dass jedes Sprite-Pixel exakt auf ganze Geräte-Pixel fällt.
Beispiel: ein großes Level bei 1,5× in einem 4×-Backing-Store ergibt 6 Geräte-Pixel pro Sprite-Pixel.
So bleibt die Pixel-Art auf jedem Bildschirm scharf, und große Level nutzen den Platz trotzdem gut aus.

### 6. Robuster Spielstand
Der LocalStorage-Eintrag (`kistenkeller.save.v1`) ist versioniert und wird beim Laden validiert.
Speicherfehler, etwa im privaten Modus, werden abgefangen; das Spiel läuft dann ohne Speichern weiter.
Fortschritt wird **nach Level-ID** gespeichert, nicht nach Position. Level können also umsortiert oder eingefügt werden,
ohne alte Spielstände zu beschädigen. Die laufende Sitzung wird als kompakter LURD-String gespeichert
(Standard-Notation für Sokoban-Lösungen) und beim Fortsetzen per Replay wiederhergestellt.

### 7. Grafik und Ton ohne externe Quellen
Alle Sprites erzeugt `tools/generate_sprites.py` (Python + Pillow) Pixel für Pixel mit einer festen Palette.
Die PNGs liegen im Repository, das Spiel braucht Python also nicht. Anpassungen lassen sich reproduzierbar neu generieren.
Soundeffekte werden zur Laufzeit per WebAudio synthetisiert, es gibt also keine Audiodateien.

---

## Leveldesign

### Prinzipien
Die Level folgen bewährten Grundsätzen des Sokoban-Leveldesigns:

1. **Kompaktheit:** keine unnötigen Laufwege und keine „Füllkisten“. Jede Kiste und jede Wand hat eine Aufgabe.
2. **Ein Konzept pro Level:** Jedes Level hat eine zentrale Idee. Sie wird in der Levelauswahl als Hinweis angezeigt.
3. **Sanfte Lernkurve:**
   - Level 1–4 bringen das Schieben bei, und dass Kisten nicht gezogen werden können.
   - Danach folgen der Reihe nach: Ecken-Deadlocks, Wand-Deadlocks, Engstellen und Tunnel,
     Reihenfolge beim Füllen der Ziele, Umwege und Kisten „parken“.
   - Die letzten Level verlangen Mehrschrittplanung mit 5–6 Kisten.
4. **Fairness:**
   - Jede Lösung ist logisch herleitbar und braucht kein Raten oder Pixel-Timing.
   - Fehler sind sichtbar und lassen sich per Undo sofort zurücknehmen.
   - Kein Level braucht übermäßig viele Züge, nur um zu ermüden.
5. **Verifikation:** Jedes Level wird automatisch auf Lösbarkeit geprüft, dazu wird die push-optimale Lösung ermittelt.

### Werkzeuge

```bash
# Alle Level prüfen: Format, Größe, Lösbarkeit, optimale Push-Anzahl
node tools/verify-levels.js

# Level-Schmiede: aus einem handentworfenen Raum (Wände, Ziele, Spieler)
# per Rückwärtssuche die Startstellung mit den meisten nötigen Pushes finden
node tools/forge.js tools/layouts/08.txt [--depth N] [--top K] [--max-on-goal M]

# Grafiken neu erzeugen (benötigt Python 3 + Pillow)
python3 tools/generate_sprites.py
```

Die **Level-Schmiede** beginnt beim gelösten Zustand (alle Kisten auf den Zielen) und *zieht* die Kisten per
Breitensuche rückwärts. Die Suchtiefe eines Zustands entspricht genau der minimalen Anzahl an Pushes zur Lösung.
Der Designer entwirft also den Raum mit seiner Idee, und das Werkzeug liefert dazu eine garantiert lösbare
Startstellung mit kontrollierter Schwierigkeit. Der Solver (`tools/lib/solver.js`) prüft danach die fertigen Level
unabhängig nochmals mit einer push-optimalen Vorwärtssuche und Deadlock-Erkennung.

---

## Erweitern

### Neues Level hinzufügen
1. Einen Eintrag in `js/levels/levelData.js` ergänzen:
   ```js
   {
     id: 'k26', name: 'Mein Level', concept: 'Kurze Beschreibung der Idee.',
     map: [
       '#####',
       '#@$.#',
       '#####',
     ],
   },
   ```
   XSB-Zeichen: `#` Wand, ` ` Boden, `@` Spieler, `+` Spieler auf Ziel, `$` Kiste, `.` Ziel, `*` Kiste auf Ziel.
2. Die `id` muss eindeutig und dauerhaft sein. Die maximale Größe ist 30×14 Felder.
3. `node tools/verify-levels.js` ausführen. Das Skript meldet Formfehler und unlösbare Level.

Die Levelauswahl zeigt fünf Spalten pro Zeile. Bei mehr als 25 Leveln muss das Raster in
`js/ui/screens/levelSelectScreen.js` angepasst werden, z. B. durch Seiten oder eine weitere Zeile.

### Grafiken ändern
Die Sprites in `tools/generate_sprites.py` bearbeiten und das Skript ausführen. Wenn sich die Position eines
Sprites im Sheet ändert, muss der Atlas in `js/render/assets.js` angepasst werden. Wenn neue Schriftzeichen
dazukommen, muss `CHARSET` in `generate_sprites.py` und in `js/render/bitmapFont.js` gleich bleiben.

### Tastenbelegung ändern
Alle Belegungen stehen gesammelt in `js/input/inputManager.js`. Die Konstanten für Wiederholrate und
Stick-Deadzone liegen in `js/core/config.js`.

---

## Browser-Kompatibilität

| Browser | Status |
|---|---|
| Chrome / Chromium (aktuell) | ✔ getestet, auch über `file://` |
| Firefox (aktuell) | ✔ getestet, auch über `file://` |
| Edge (aktuell) | ✔ basiert auf Chromium |

Hinweise:
- Die Gamepad-API meldet ein Gamepad erst nach dem ersten Tastendruck. Das ist eine Browser-Vorgabe.
- Unterstützt wird das „Standard“-Mapping (Xbox- oder PlayStation-Controller). Für abweichende Mappings gibt es einen
  Fallback auf die Achsen 6/7 für das Steuerkreuz.
- Audio startet erst nach der ersten Benutzereingabe, weil Browser das so vorschreiben (Autoplay-Richtlinie).
