# Oma Gerda: Kanalplan

**Idee in einem Satz:** Die liebste Stimme Deutschlands gehört der gefährlichsten Oma Deutschlands.
**Warum das trägt:** Jeder kennt so eine Oma, also wird das Video an Geschwister, Enkel und Mutti weitergeschickt.

## Profil
- **Name:** Oma Gerda
- **Handle (der Reihe nach probieren, Verfügbarkeit nicht geprüft):** `@omagerda.ruft.an` · `@oma.gerda.kommt` · `@gerda.und.bernd`
- **Bio:** `Lieb. Alt. Bewaffnet mit Kartoffelsalat 🥔 / Folg mir, sonst ruf ich an 📞`
- **Profilbild:** `videos/profilbild.jpg`

## Feste Regeln der Serie (nicht ändern, das ist die Marke)
1. Titel ab Bild 1: „Wenn du … Oma Gerda …“. **Du** bist immer der, der den Fehler macht.
2. Oma schreit fast nie. Je freundlicher sie klingt, desto schlimmer wird es.
3. Bernd (Dackel) arbeitet für Oma. Er kommt in jeder Folge vor.
4. Wiederkehrend: Handtasche, Rollator mit V8, Klöße, „zu dünn“, Ronny muss sonntags um 18 Uhr anrufen.
5. Schluss: Drohung + Omas Zettel mit 1/2/3. Die meistgenannte Zahl wird wirklich gedreht.
6. Kein Blut, keine echten Personen oder Marken. Drogenwitze nur als Ausnahme (siehe Sonderfolge), nicht als Dauerthema.

## Die ersten drei Folgen
Uhrzeit 18:00 ist ein Startwert. Nach zehn Folgen nach den eigenen Follower-Aktivitätszeiten in TikTok Analytics richten.

| Wann | Datei | Beschreibung zum Kopieren | Angepinnter Kommentar |
|---|---|---|---|
| 23.12. | `01-enkeltrick.mp4` | Ronny hat genau EINE falsche Nummer gewählt 📞🥔 Schick das deiner Oma. #omagerda #enkeltrick #oma #humor #animation | Ronny hier. Sie steht hinter mir. Kommentiert 1, 2 oder 3, bitte schnell. |
| 25.12. | `02-ich-bin-satt.mp4` | Sag NIEMALS diese drei Worte 🎄 Markier den, der heute bei Oma isst. #omagerda #weihnachten #oma #klöße #humor | Wie viele Klöße schafft ihr? Oma liest mit. |
| 27.12. | `03-geblitzt.mp4` | 214 in der 30er-Zone. Auf dem Rollator. 👵💨 #omagerda #blitzer #polizei #oma #humor | Wer hat seine Mutti diese Woche noch nicht angerufen? 80 € bitte. |

## Sonderfolge: `04-spiegel.mp4` (Oma ist high und ruft die Polizei)
- **Beschreibung:** Da steht eine alte Frau in meinem Flur und macht mir ALLES nach 😳👵 Wer ist die Frau im Spiegel: 1, 2 oder 3? #omagerda #oma #polizei #humor #animation
- **Angepinnter Kommentar:** Erklärt mir bitte einer das Ende?? 😳
- **Risiko:** TikTok kann Videos mit sichtbarem Joint einschränken oder löschen. Nicht als allererstes Video posten.

## Action-Folge: `05-fressflash.mp4` (Oma ist high und hat Fressflash)
- **Beschreibung:** 90 Minuten Lieferzeit? NICHT MIT OMA GERDA 🍕💨👵 Wo holt sie den Nachtisch: 1, 2 oder 3? #omagerda #oma #pizza #humor #animation
- **Angepinnter Kommentar:** Ronny hier. Ich kündige.
- **Risiko:** Joint sichtbar, gleiche Einschränkung wie oben.
- **Stil „Elan“:** `hype: 1` und `music.hard: 1` in der Folge schalten Kamera-Punches, größere Untertitel und die schnelle Musik ein.

## Weitere Folgen
| # | Titel | Eskalation | Twist |
|---|---|---|---|
| Silvester (30.12.) | Wenn Oma Gerda Silvester feiert | Verbietet Böller, baut dann „nur eine kleine“ Rakete im Keller | Sie fliegt mit, Mitternacht kommt früher |
| 5 | Wenn dein Vermieter Oma Gerda kennenlernt | Mieterhöhung, Oma zieht bei IHM ein | Er zahlt jetzt dir Miete |
| 6 | Wenn Oma Gerda ins Fitnessstudio geht | „Zu dünn“ zu jedem Bodybuilder | Studio ist jetzt ein Kloß-Buffet |
| 7 | Wenn Oma Gerda dein Handy findet | Liest Chats laut vor, antwortet deiner Ex | Hochzeit am Samstag |
| 8 | Wenn der Paketbote bei Oma klingelt | 40 Pakete für Nachbarn, Verhör | Alle Nachbarn wohnen bei Oma |
| 9 | Wenn Oma Gerda zum Elternsprechtag geht | Der Lehrer muss nachsitzen | Oma war SEINE Lehrerin |
| 10 | Wer ist Opa? | Das Nachtsichtgerät war „von Opa“ | Opa sitzt seit 1997 im Schornstein nebenan |

Folge 5, 6 oder 9 rückt nach vorn, je nachdem, was unter Folge 1 gewinnt (1 Vermieter, 2 Fitnessstudio, 3 Lehrer).

## Nach dem Posten
- **Erste Stunde:** Kommentare in Omas Ton beantworten („Du klingst dünn, Kindchen.“).
- **Beste Kommentare** per Videoantwort zur nächsten Folge machen.
- **KI-Hinweis:** Die Stimmen sind KI-generiert. Beim Hochladen den Schalter „KI-generierter Inhalt“ anmachen.
- **Zahlen, auf die es ankommt:** Zuschauer nach 3 Sekunden, durchschnittliche Wiedergabezeit, Weiterleitungen.
  - Viele springen in den ersten 3 s ab: Titel und erstes Bild ändern.
  - Abbruch in der Mitte: Folge kürzen.
  - Viele Weiterleitungen: gleiche Situation als Teil 2.

## Neue Folge bauen
```
npm install
python3 src/audio.py ep6                          # Stimmen, Timing, Ton (braucht ElevenLabs-Zugang)
node src/render.mjs ep6 stills shots build/x.jpg  # Vorschau: ein Bild pro Einstellung
node src/render.mjs ep6 video videos/06.mp4
```
Drehbuch und Regie stehen in `src/episodes/`. `|` = Schnitt, `*Wort*` = gelb, `gesprochen=ANZEIGE` = anderer Untertitel.
