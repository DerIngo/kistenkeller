Entwickle ein vollständiges, lokal im Browser lauffähiges Webspiel im Stil eines klassischen Sokoban-Clones.

Anforderungen:

Das Spiel muss ohne Server lauffähig sein (HTML, CSS, JavaScript bzw. TypeScript).
Das Ergebnis soll als vollständiges Projekt mit sinnvoller Verzeichnisstruktur geliefert werden.
Der Code soll sauber strukturiert, kommentiert und leicht erweiterbar sein.
Das Spiel muss direkt durch Öffnen der index.html funktionieren oder alternativ über einen einfachen lokalen Webserver gestartet werden können.

Grafik:

Verwende keine ASCII-Art, Emojis oder textbasierte Darstellungen.
Erstelle eine konsistente grafische Spielwelt.
Der Stil soll atmosphärisch sein und sich an klassischen Retro-Spielen orientieren.
Pixel-Art ist ausdrücklich erwünscht.
Grafiken sollen im Projekt enthalten sein und keine externen Abhängigkeiten benötigen.
Kisten, Wände, Boden, Zielmarkierungen und der Spieler sollen klar unterscheidbar sein.
Erstelle sämtliche Grafiken selbst als PNG-Dateien oder Sprite-Sheets. Verwende keine externen Bildquellen oder Platzhaltergrafiken.

Gameplay:

Implementiere die klassischen Sokoban-Regeln.
Kisten dürfen nur geschoben, nicht gezogen werden.
Ein Level gilt als abgeschlossen, wenn alle Kisten auf Zielpositionen stehen.
Implementiere zusätzlich sinnvolle Komfortfunktionen:
Undo-Funktion
Level-Neustart
Zugzähler
Push-Zähler
Levelauswahl
Fortschrittsspeicherung im Browser (LocalStorage)

Leveldesign:

Recherchiere die Prinzipien guter Sokoban-Level und orientiere dich daran.
Erstelle mindestens 20 Level mit ansteigendem Schwierigkeitsgrad.
Die ersten Level sollen Einsteigerfreundlich sein.
Spätere Level sollen typische Sokoban-Konzepte wie Deadlocks, Engstellen und Mehrschrittplanung nutzen.
Verhindere unfair wirkende oder zufällige Rätsel.

Steuerung:

Tastatur:
Pfeiltasten
WASD
Gamepad:
Linker Stick und Steuerkreuz bewegen die Spielfigur
A bestätigt Menüs
B macht den letzten Zug rückgängig
Y startet das aktuelle Level neu
Start öffnet das Pause-Menü
Die Gamepad-Steuerung soll automatisch erkannt werden.

Technische Anforderungen:

Nutze HTML5 Canvas.
Ziel sind stabile 60 FPS.
Trenne Rendering, Eingabe, Spiellogik und Levelverwaltung in eigene Module.
Keine externen Frameworks verwenden.
Das Spiel soll in aktuellen Versionen von Chrome, Edge und Firefox laufen.

Benutzeroberfläche:

Retro-inspirierte Optik.
Titelbildschirm.
Levelauswahl.
Pause-Menü.
Sieg-Bildschirm nach Levelabschluss.
Anzeige von Levelnummer, Zügen und Pushes.

Qualität:

Liefere produktionsreifen Code.
Erstelle eine README mit Startanleitung.
Begründe wichtige Architekturentscheidungen.
Achte auf Wartbarkeit und Erweiterbarkeit.
