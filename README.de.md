# SCT (StarCitizenTools)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **Deutsch** · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md)

SCT ist ein inoffizielles Begleitprogramm für Star Citizen, gebaut auf dem von Roberts Space Industries veröffentlichten Star Citizen SDK / Telemetry API. Es zeigt Live-Telemetrie, bietet ein Overlay im Spiel, lässt den Spieler aktuell erlaubte offizielle Aktionen auslösen, enthält einen lokalen oder Cloud-KI-Sprachassistenten und kann von einem Tablet im selben lokalen Netz gesteuert werden.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

Offizielle Seite: https://starcitizentools.app
Ersatzseite: https://sct.cltbbs.com
Anleitung: https://starcitizentools.app/de/guide

## Erstellt von GuguguBear

SCT (StarCitizenTools) wurde von **GuguguBear** erstellt.

- Discord: https://discord.com/invite/nK3shTrhx4
- Über uns: https://starcitizentools.app/de/about

Wünsche, Funktionsideen und Vorschläge sind willkommen.

## Verwandte Seiten

Diese Seiten werden getrennt von SCT gepflegt.

- Cheras Liberation Pirate Group: https://spacexmod.com
- CODE ZERO: https://cz.cltbbs.com
- StarIndex: https://sci.cltbbs.com
- SC LMW: https://sclmw.cltbbs.com
- Star-Citizen-Brett: https://cltbbs.com/b/starcitizen

## Projekterklärung

Dieses Projekt ist ein SDK-Begleitprogramm nach den aktuellen Entwicklerbedingungen von Cloud Imperium Games / Roberts Space Industries, den Star Citizen Developer Terms and Licence und den Anforderungen an Drittanbieter-Werkzeuge in den RSI Terms of Service.

- Das Projekt ist kostenlos, nicht kommerziell und Open Source. Lesen, Lernen und Weiterentwicklung sind erlaubt, solange diese Bedingungen eingehalten werden.
- Es nutzt nur die lokale Telemetrie-Schnittstelle, die RSI Dritten bereitstellt. Es verändert keine Spieldateien, liest keine unautorisierten Daten und automatisiert das Spielen nicht.
- Telemetrieanzeigen dürfen sich mit dem Spielzustand automatisch aktualisieren. Jede Schiffsaktion wird erst gesendet, nachdem der Spieler sie anklickt, gedrückt hält oder bestätigt. Die KI darf eine Aktion vorschlagen und kann sie nicht selbst ausführen.
- Es werden nur Aktionen ausgelöst, die das Spiel aktuell auflistet und die die offizielle Schnittstelle erlaubt. Funktionen, die die Schnittstelle nicht liefert, werden nicht erfunden oder umgangen.
- Werkzeug, Dokumentation und alle Funktionen bleiben kostenlos. Es gibt keine Gebühr, Werbung, Sponsorenwand, bezahltes Bundle oder Pflichtkauf.
- Das Projekt verwendet die eigenen Namen SCT und StarCitizenTools. Logos, offizielle Grafiken oder offizielle Namen von RSI, CIG oder Star Citizen werden nicht als Marke verwendet.
- Die Seite Über uns zeigt das offizielle Zeichen Star Citizen Made By The Community aus dem RSI Fan Kit, zusammen mit dem Hinweis auf die inoffizielle Nutzung und dem vorgeschriebenen Markenhinweis. Dieses Zeichen ist nicht die Marke von SCT.
- Forks und öffentliche Ableitungen müssen den Hinweis auf inoffiziell und unabhängig sowie dieselben kostenlosen und spielergesteuerten Anforderungen behalten. Verwenden Sie einen neuen Namen. Star Citizen SDK oder Telemetry Viewer dürfen nicht als Fork-Name verwendet werden.
- Die in diesem Repository enthaltenen Star Citizen SDK-Materialien bleiben unter `vendor/starcitizen-sdk/LICENSE`. Empfänger dieser SDK-Materialien erhalten die entsprechende Lizenz direkt von RSI. Dieses Projekt legt diesen RSI-Materialien keine widersprüchlichen Einschränkungen auf.

Star Citizen, Squadron 42, Roberts Space Industries, Cloud Imperium Games und verwandte Namen gehören ihren Inhabern. Dieses Projekt ist mit diesen Inhabern weder verbunden noch von ihnen autorisiert oder unterstützt.

## Funktionen und Grenzen

- Verbindung zum lokalen Telemetriedienst des Spiels (Standard `127.0.0.1:2942`)
- Live-Anzeigen für Flug, Schiff, Pilot und Auftrag
- Overlay im Spiel mit Tafel, Kompakt, Holo oder Flugleiste
- Favoriten öffnen sich als Rad, Scheibe oder kategorisiertes Popup. Rad und Scheibe zeigen angeheftete Favoriten; das Popup listet alle aktuellen Aktionen nach Kategorie
- HUD-Einstellungen sind nach Ebene gruppiert. Ebenen mit mehreren Ansichten können den Stil wechseln, und jede Karte kann das Ergebnis zeigen
- Löst nur offizielle Aktionen aus, die das Spiel aktuell erlaubt
- KI-Assistent über einen lokalen OpenAI-kompatiblen Endpunkt oder einen vom Spieler eingerichteten Cloud-Endpunkt
- Spracheingabe und vorgelesene Antworten
- Demomodus, wenn das Spiel nicht läuft
- Nach Aktivierung durch den Spieler kann ein Tablet oder Telefon im selben lokalen Netz koppeln, Telemetrie sehen und aktuell verfügbare Aktionen auslösen
- Eine Android-APK für Handy und Tablet kann von der Website geladen werden. Die am PC angezeigte Adresse lässt sich weiter im Browser öffnen

Dieses Projekt kann keine Informationen liefern, die die offizielle Schnittstelle nicht bereitstellt, etwa Listen naher Spieler, den Erfassungsstatus anderer Spieler oder nicht freigegebene Kampfsteuerungen. Die Telemetry API kann sich mit Spielversionen ändern.

## Daten

- Telemetrie bleibt standardmäßig auf dem eigenen Computer des Spielers.
- Erst wenn der Spieler die LAN-Steuerung einschaltet und die Kopplung abschließt, kann ein gekoppeltes Gerät in diesem lokalen Netz die aktuelle Telemetrie sehen und vom Spieler ausgelöste Aktionen senden.
- Der Cloud-Modus enthält eine aktuelle Statuszusammenfassung erst, nachdem der Spieler das Teilen einer Telemetriezusammenfassung mit der Cloud-KI aktiviert.
- Cloud-API-Schlüssel, das Telemetrie-Passwort des Spiels und der Kopplungscode bleiben auf dem Computer des Spielers und werden nicht in diesem Repository gespeichert.
- Dieses Projekt verkauft, sammelt oder nutzt Spielerdaten nicht für Werbeanalysen.

Support und Fehlerberichte: ein GitHub Issue in diesem Repository. Fügen Sie kein Telemetrie-Passwort, keinen API-Schlüssel und keinen Kopplungscode auf einer öffentlichen Seite ein.

## Vor der Nutzung

1. Im Spiel **Options > Comms, FOIP, VR & Head Tracking** öffnen
2. **Game Telemetry** auf Yes setzen
3. Zum Auslösen von Aktionen **Game Telemetry Actions** auf Yes setzen
4. **Game Telemetry Passphrase** nach SCT kopieren

Das Overlay funktioniert am besten im randlosen oder Fenstermodus. Exklusives Vollbild kann es verdecken.

Lesen Sie diesen Abschnitt und die Projekterklärung vor Installation oder Nutzung, damit klar ist, was das Werkzeug tut, was es nicht kann und wie Daten verwendet werden.

## Automatische Updates

Die Desktop-App prüft neue Versionen über die Releases des Open-Source-Repositorys:

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

Ältere Installationen prüfen weiter `https://github.com/GuguguBear/SCT-releases`. Dieses Repository bleibt eine Weile öffentlich, damit diese Clients aktualisieren können. Nach dem Wechsel auf eine neuere Version kommen spätere Updates aus dem Open-Source-Repository.

Eine Android-APK für Handy und Tablet kann von der Website geladen werden. Die am PC angezeigte Adresse lässt sich weiter im Browser von Handy oder Tablet öffnen und koppeln. Die APK hat derzeit kein eigenes automatisches Update. Die Seite wird von SCT auf dem Computer über das lokale Netz bereitgestellt. Nach einem Update der Desktop-App zeigt ein erneutes Öffnen die neue Seite. Die APK-Hülle selbst muss neu installiert werden.

Zum Veröffentlichen einer neuen Version den folgenden Befehl ausführen. Das Skript erhöht zuerst die Version, sonst ignorieren installierte Clients das Update:

```powershell
.\publish-update.ps1 -Notes "Update notes"
```

Der private Signaturschlüssel bleibt auf dem lokalen Rechner und darf nicht eingecheckt werden. Geht er verloren, können installierte Clients spätere Updates nicht prüfen.

## Entwicklung

```bash
npm install
npm run tauri dev
```

Desktop-App und Tablet-APK bauen. Die fertigen Pakete liegen danach in `release\`:

```powershell
.\build.ps1
```

## Lizenz

- Eigener Code und Dokumentation von SCT werden kostenlos bereitgestellt, nur für nicht kommerzielle Nutzung im Zusammenhang mit Star Citizen.
- Ableitungen müssen diese Erklärung, den Hinweis auf inoffiziell sowie die SDK-Lizenz und NOTICE behalten.
- Star Citizen SDK-Materialien folgen den Star Citizen Developer Terms and Licence. Siehe `vendor/starcitizen-sdk/LICENSE`, `NOTICE` und `TRADEMARKS.md`.
