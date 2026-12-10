# Strat Planner

Android-App zum Planen von Counter-Strike-2-Strategien. Läuft komplett offline – alle Daten bleiben auf dem Gerät, es gibt kein Konto und keinen Server.

## Funktionen

- **Startseite** mit Übersicht, zuletzt bearbeiteten Strategien und Schnellzugriff „Strategie anlegen“
- **Seitenmenü** (☰ oben links): Strategien (anlegen / verwalten), Team, Maps, Einstellungen
- **Strategie anlegen**: Name, Beschreibung, optional Map und Seite (T/CT)
  - `@` öffnet eine Liste mit Player1–Player5, weiteren Rollen und eigenen Teammitgliedern
  - `/` öffnet alle Waffen und Items nach Kategorien, durchsuchbar (z. B. `/ak`, `/smoke`, `/kit`)
  - Erwähnungen erscheinen als farbige Chips (Waffen mit eigenem Symbol) und werden als Ganzes gelöscht
- **Phasen**: Jede Strategie besteht aus Phasen (z. B. Default, Execute, Post-Plant, Retake, Fallback), jeweils mit eigener Beschreibung inkl. Erwähnungen. Im Pop-up hinzufügen, umbenennen, duplizieren, verschieben, löschen; in der Ansicht durchblättern (Tippen, Pfeile, Wischen). Alte Strategien werden einmalig automatisch zur Phase „Hauptplan“ umgestellt (vorher wird eine Sicherheitskopie abgelegt). Jede Phase hat ein reserviertes Feld `mapState` für einen späteren Map-Editor.
- **Strategie verwalten**: Suche, Filter (T/CT, Map), Sortierung; öffnen, bearbeiten, duplizieren, löschen (mit „Rückgängig“)
- **Team**: Mitglieder mit Name und optionaler Rolle
- **Maps**: Platzhalter, vorbereitet für einen späteren Map-Editor
- **Rollen-Test**: Präferenzen (Schieberegler, Waffen, Seite) und 12 Situationsfragen ergeben per Punktesystem die passende Rolle (Entry, Support, Lurker, AWPer, IGL, Anchor). Ergebnisse lassen sich speichern, löschen und einem Teammitglied zuordnen. Eigener Speicherbereich, rein lokal.
- **Einstellungen**: Backup exportieren/importieren (JSON-Datei), alles löschen
- **Darstellung** (unter Einstellungen): Akzentfarbe (9 Vorlagen oder eigene Farbe/Hex-Code, Schriftfarbe auf Akzentflächen automatisch lesbar), Hintergrund Dunkel oder AMOLED-Schwarz, Waffen- und Spieler-Chips farbig oder einfarbig (Farben einzeln anpassbar), Waffensymbole in Chips an/aus, Schriftgröße, Dichte, Eckenrundung, Menü links/rechts. Mit Live-Vorschau; wirkt sofort und bleibt gespeichert (eigener Speicherbereich, nicht Teil des Backups). Ohne Änderung sieht die App aus wie zuvor.

Alle Waffen-Symbole sind selbst gezeichnete SVG-Grafiken (`src/data/icons.ts`), keine Original-Grafiken von Valve.

## APK herunterladen

Jeder Push baut über GitHub Actions automatisch eine installierbare APK:

- **Releases** (rechts auf der Repo-Startseite): Vorab-Version `apk-<branch-name>` → `StratPlanner.apk`
- alternativ unter **Actions** → letzter Lauf „Android APK“ → Abschnitt *Artifacts* (ZIP mit der APK)

Die APK ist immer mit demselben Schlüssel signiert (`android/app/strat-planner.keystore`), dadurch lässt sich jede neue Version als Update installieren, ohne dass gespeicherte Daten verloren gehen. Der Schlüssel ist nur für die private Installation gedacht, nicht für den Play Store.

## Technik

- [Capacitor 9](https://capacitorjs.com) (Android-Hülle) + Vite + TypeScript, ohne UI-Framework
- Daten: `@capacitor/preferences` (lokal), Backup über `@capacitor/filesystem` und `@capacitor/share`

```
src/
  main.ts            App-Gerüst, Seitenmenü, Routing, Zurück-Taste
  store.ts           Datenmodell, lokales Speichern, Backup
  mentions.ts        Erwähnungen (@ / /) und Chips
  theme.ts           Darstellung: zentrale Farb- und Layoutwerte (CSS-Variablen), eigener Speicher
  data/items.ts      Waffen und Items nach Kategorien
  data/icons.ts      eigene SVG-Symbole
  data/maps.ts       Map-Liste (später Map-Editor)
  ui/                Dialoge, Editor mit Erwähnungen, Phasen-Editor, Icons
  roletest/          Rollen-Test: Fragen, Punktevergabe, eigener Speicher
  pages/             Startseite, Strategien, Detail, Team, Maps, Einstellungen
android/             natives Android-Projekt (Capacitor)
```

## Selbst bauen

Voraussetzungen: Node.js 24, JDK 21, Android SDK.

```bash
npm ci
npm run build          # Web-App nach dist/
npx cap sync android   # in das Android-Projekt kopieren
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Zum Entwickeln im Browser: `npm run dev`.
