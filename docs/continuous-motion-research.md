# Voyage — Recherche für eine kontinuierliche Athleten-Homepage

## Ergebnis und Empfehlung

**Empfehlung: eine gemeinsame Bewegungsachse für Runner → Biker → Editorial; darunter eine offene, körperbasierte Bewegungsstudie statt Miniatur-Rennbahn.** Das verbindende Motiv ist der Athlet und sein Bodenkontakt, nicht ein Kreis, ein Portal oder ein UI-Container. Für die untere Studie empfehle ich Richtung A „Bewegungsnegativ“. Richtung B „Typografische Kadenz“ ist eine eigenständige, assetärmere Alternative.

Alle Gestaltungsentscheidungen unten sind Vorschläge, keine bereits freigegebenen Markenregeln. „VOYAGE. FOR THE FEW.“ und „There is more to find out.“ bleiben unverändert. Keine Übernahme fremder Bilder, Videos, Markenlayouts oder Kampagnentexte.

## Methode und Aussagegrenzen

- Live-Prüfung: 31.12.2026, lokale Systemzeit CET; Chromium via Playwright, Desktop-Viewport **1440 × 1000**. Drei Websites tatsächlich geöffnet, jeweils HTTP 200, DOM ausgelesen und Screenshots visuell geprüft. Zusätzlich eine DIA-Projektseite geöffnet.
- Pro Homepage: Einstieg und Scrollposition um 850 px geprüft; bei Tracksmith tatsächlich 811 px. Zweiter Einstieg für Cookie-Dialoge und Videozustände. Keine vollständige Website-, Mobile-, Performance- oder Accessibility-Prüfung.
- Screenshot-Kompositionen sind eigene Beobachtungen. Videozustände sind Browser-Messungen. Aussagen der Referenz über ihre Arbeit sind als solche gekennzeichnet. Kein behaupteter Scroll-Morph, keine behauptete nahtlose Kamerafahrt aus einem Standbild.
- Tracksmith war zunächst durch Cookie-Overlay abgedunkelt; nach „Reject“ war der Hero frei. MAAPs Banner blieb trotz Ablehnungsversuch sichtbar und verdeckte den unteren Bereich. DIA zeigte eine schmale Privacy-Leiste. Diese Einschränkungen sind nicht als Art Direction misszuverstehen.
- Lokale Voyage-Seite: **Quelltextprüfung, kein Render-Test**. Keine Aussage darüber, ob die bestehende Umsetzung im Browser flüssig läuft.
- Rolle: Referenzrecherche; keine Hephaistos-Delegation und keine Quelltextänderungen.

## 1. Ausgangslage im tatsächlichen Voyage-Code

Gelesen im Checkout `/home/pupi/workspace/projects/voyage-homepage`:

- `apps/public-web/app/(site)/page.tsx`: Hero, anschließend Runner/„THE IDEA“, Biker/„THE WORK“, `PaceTrack`, danach „GO FURTHER“ mit In Progress, Blog, Collection.
- `apps/public-web/app/voyage-motion.css`: zwei getrennte sticky Bühnen. Runner 335svh, Radsequenz 315svh; mobil 310svh und 285svh. Große Textzeilen reagieren auf Scrollphasen. Runner wird nach rechts gezogen; Biker bewegt sich bei Speed nach links. Der Wechsel Dunkel → Hell benutzt `clip-path: circle(...)`; weitere Radkreise und eine skalierte Apertur führen zum Instrument. Das sind konkrete Ansatzpunkte für weniger dekorative, körperlich motivierte Übergänge.
- `apps/public-web/components/visuals/PaceTrack.tsx`: geschlossene SVG-Bahn mit vier gerundeten Rechtecken und kreisendem Punkt. Initial pausiert; BASE/TEMPO/PEAK setzen 12/7/4 Sekunden Animationsdauer. `aria-pressed`, Start/Pause-Schalter und dynamische Beschreibung sind bereits vorhanden. Das ist eine Rhythmusstudie, keine gemessene Leistungsanzeige.
- Ergänzend `CampaignMotion.tsx`: zwei unabhängig aus den Section-Bounds berechnete Scrollfortschritte, CSS-Phasen und `voyage:scene`-Events. Native Scroll-Verarbeitung mit requestAnimationFrame; kein Scroll-Jacking. Reduced-Motion wird berücksichtigt.

**Gestalterische Diagnose, aus dem Code abgeleitet:** Die Körper sind bereits zentral, aber die beiden langen Bühnen, gegenläufige Translation und Kreis-Übergänge machen Kontinuität von Kulissenwechseln abhängig. Das separate Oval-Instrument führt anschließend eine dritte Bildsprache ein. Nicht bloß mehr Effekte ergänzen: Bewegungsrichtung, Bodenkontakt und typografischen Maßstab über die Übergänge hinweg erhalten.

## 2. Drei live geprüfte Referenzen

### A. Tracksmith — räumliche Sportfotografie und redaktionelle Ruhe

URL: https://www.tracksmith.com/
Titel im Browser: „Performance Running Gear, Apparel, and Accessories | Tracksmith“.

**Tatsächlich gesehen:**
- Breites, nächtliches Sportplatzmotiv mit realen Bahnmarkierungen; der Läufer ist klein am rechten unteren Bildrand. Viel dunkler Raum oberhalb des Sports.
- Mittig gesetzte Serif-Headline, kurze Einleitung, zwei CTAs; Sportumgebung und Text bilden eine einzige große Fläche, nicht einen gerahmten Hero-Container.
- Nach dem Hero folgt eine helle redaktionelle Überschrift mit Einleitung. Erst darunter beginnt eine dreispaltige Bildreihe. Diese Reihe wurde gesehen, ist aber **nicht** das zu übernehmende Muster.
- Nach Cookie-Ablehnung wurde die Fotografie deutlich heller lesbar; ein heller Headerbereich wirkte im zweiten Screenshot noch wenig kontrastreich. Deshalb keine Empfehlung aus diesem Headerzustand ableiten.

**Motion: verifiziert / nicht verifiziert:** Im abgefragten DOM keine Videoelemente; aus den Screenshots ist keine Bewegung des Läufers oder besondere Scrolltransition belegt. Keine Behauptung eines Film-Heros.

**Transfer:** Die Sportfläche kann zugleich Leseraum sein. Voyage braucht keine neue Box für den Editorial-Absatz: Nach der Fahrt verbleibt derselbe horizontale Bodenbezug, während der Athlet aus dem Leseraum tritt. Kleine Kapitelmarken und ruhige Textbreiten reichen zur Hierarchie. Körpergröße bewusst variieren statt jede Szene maximal zu füllen.

**Nicht übernehmen / Risiko:** Shop-CTAs, Produkt-/Bildkacheln und nostalgische Serifidentität sind keine Voyage-Vorgabe. Ein sehr kleiner Athlet kann auf Mobilgeräten verschwinden; ein ruhiger, lesbarer Crop muss dort separat festgelegt werden.

### B. MAAP — Körperanschnitt, Bewegungsraum und stabile Schrift

URL: https://maap.cc/
Titel im Browser: „MAAP | Performance Cycling Apparel & Cycling Kits“.

**Tatsächlich gesehen:**
- Flächiger violetter Hero mit großem seitlichem Radfahrer links; Fahrrad und Körper werden vom Bildrand angeschnitten. Rechts bleibt großzügiger Raum.
- Große weiße, links unten verankerte Sans-Headline. Kleine Beschreibung darunter, Aktionen rechts unten. Der Körper muss nicht vollständig im Bild stehen, um als Sport gelesen zu werden.
- Beim Scrollen folgt eine weiße Produktstrecke mit freigestellter Kleidung und anschließend ein größerer Textblock. Dieser Shop-Abschnitt ist ausdrücklich kein Zielbild für Voyage.

**Motion: verifiziert / nicht verifiziert:** Vier Videoelemente meldeten `paused: false`; im zweiten Besuch stiegen ihre `currentTime`-Werte zwischen zwei Messungen. Beim ersten Video etwa von 2,293 auf 3,795 Sekunden. Damit ist Playback technisch belegt. Screenshot zeigt den Radfahrer im Hero. Schnittfolge, vollständige Loops, exakte Zuordnung aller Videos und eine Verbindung des Videos mit Scrollfortschritt wurden nicht geprüft. Keine belegte Runner-zu-Biker-Morphing-Technik.

**Transfer:** Für Voyage eine klare Fahrtachse und einen mutigen Körperanschnitt verwenden. Die Typografie bleibt als Referenzpunkt ruhig, während Körper oder Umgebung sich bewegen. Beim Runner→Biker-Wechsel nicht zwei ganze Figuren klein nebeneinander zeigen: Ein kurzer gemeinsamer Ausschnitt an Hüfte/Bodenhöhe kann den Wechsel tragen, bevor die Ansicht wieder Raum öffnet. Das ist ein eigener Vorschlag, kein auf MAAP beobachteter Übergang.

**Nicht übernehmen / Risiko:** Violett, Sale-Sprache und Shopstruktur gehören nicht in Voyages monochrome Clubwelt. Großes Hero-Video bedeutet Daten- und Kontrastrisiken. MAAPs Cookie-Banner verdeckte unten weiterhin Inhalte; daraus keine präzisen Aussagen über den untersten Hero-Rand ableiten.

### C. DIA Studio / Nike Basketball — Schrift als Bewegungsmaterial

URLs: https://dia.tv/ → https://www.dia.studio/
Vertieft geprüft: https://www.dia.studio/work/nike-basketball

**Tatsächlich gesehen:**
- Homepage: extrem dichter monochromer Arbeitsindex mit sehr kleiner, unaufdringlicher Navigation. Bild- und Schriftarbeiten liegen eng nebeneinander. Dieses Raster wird nicht für Voyage empfohlen.
- Nike-Basketball-Projekt: acht sichtbare rechteckige Medienfelder in zwei Reihen; darunter einfacher Fließtext, Credits und Jahresangabe. Mehrere Felder zeigen eng gepackte, beschnittene, gestreckte oder wiederholte weiße Buchstaben auf Schwarz; zwei Felder zeigen diese Schrift auf einer realen Displayinstallation im Basketballraum.
- Entscheidender Befund ist die **Verarbeitung von Buchstaben als räumliche Masse**, nicht das Grid: Verdichtung, Maßstab und Ausschnitt erzeugen Energie bereits im Standbild.

**Motion: verifiziert / nicht verifiziert:** Auf der Homepage keine Videoelemente in der Abfrage; auf der Projektseite sechs. Die Textausgabe enthielt zusätzlich „Loading“, während die Bildschirmaufnahme bereits Inhalte zeigte. Auf dieser Projektseite wurde kein zeitlicher Playback-Vergleich gemacht. Die nahtlosen Loops werden im Projekttext von DIA beschrieben; ihr exakter zeitlicher Verlauf wurde hier **nicht selbst verifiziert**. Kein belegter kontinuierlicher Website-Scrollübergang.

**Transfer:** Voyage-Schrift kann Geschwindigkeit aufnehmen: drei bestehende Textzeilen staffeln sich kurz in Fahrtrichtung und beruhigen sich danach wieder zur lesbaren Überschrift. Nur ein dominanter typografischer Vorgang zugleich. Das nächste Kapitel entsteht aus der vorhandenen Textfläche, statt durch einen neuen dekorativen Kreis angekündigt zu werden.

**Nicht übernehmen / Risiko:** Keine Nike-Wortbilder oder DIA-Kompositionen kopieren. Dauerhafte Wiederholung, starke Verzerrung und viele parallele Loops beeinträchtigen Lesbarkeit und können überfordern. Voyages semantische Überschrift bleibt einmalig und vollständig zugänglich.

## 3. Konkrete Choreografie: Runner → Biker → Editorial

Die folgenden Schritte sind ein eigener Entwurf aus den Prinzipien der Referenzen, keine Beschreibung einer dort beobachteten Sequenz.

1. **Gemeinsame Bühne definieren.** Ein zusammenhängender Szenenkoordinator für die Athletenfolge; Bodenhöhe und Lesekante bleiben nachvollziehbar. Bestehenden nativen Scroll beibehalten. Nicht automatisch die bisherigen langen Section-Höhen übernehmen, sondern Scrollstrecke am tatsächlichen Ereignisgehalt messen.
2. **Runner: Körper vor Typografie.** „There is more to find out.“ bleibt lesbar. Der Runner überschneidet die großen Buchstaben räumlich; eine funktionale Bodenlinie folgt dem Fußkontakt. Keine Perspektivgitter plus zusätzliche Speedlines plus Portal gleichzeitig.
3. **Übergabe: gleicher Vektor, gemeinsamer Kontaktbereich.** Runner verlässt die Bühne in einer gewählten Richtung, Biker setzt diese Richtung fort. Für einen kurzen Übergangsabschnitt eng auf Körperzentrum und Kontaktzone komponieren; match-cut-artige Überblendung statt anatomischem Morph. Weder weißer Kreis noch leere Vollbildfläche soll das eigentliche Verbindungsstück sein. Rechts-/Linksorientierung der verfügbaren Athletenassets muss vor Umsetzung geprüft werden; nicht blind Logos oder Körper spiegeln.
4. **Biker: Bewegung in der Umgebung, Text als Anker.** Eine sichtbare Straßen-/Bodenachse genügt. Vorhandene Typografie kann im Hintergrund kurz verdichtet werden, bleibt aber nicht permanent in perspektivischer Verzerrung. Reale Räder am Fahrrad sind selbstverständlich erlaubt; zusätzlich gezeichnete Radhalos und frei skalierende Kreisblenden entfallen.
5. **Editorial entsteht aus dem Auslaufen.** Athlet verlässt den Leseraum; dieselbe Bodenachse wird zur ruhigen redaktionellen Trennlinie. Hintergrund und Schrift beruhigen sich. Der erste Inhalt/Link von „GO FURTHER“ wird auf derselben linken Lesekante sichtbar, nicht in einer neuen Kartengruppe. Bestehende Linkziele und Texte behalten; Inhaltsseiten nicht umgestalten.
6. **Untere Studie als bewusste Vertiefung.** Die aktuelle DOM-Reihenfolge ist Biker → Studie → Explore. Kontinuität lässt sich innerhalb dieser Reihenfolge herstellen: die Studie als erste offene redaktionelle Fläche behandeln und ihre Achse bis zu Explore weiterführen. Ein Verschieben unter Explore wäre eine separate Entscheidung, keine notwendige Voraussetzung.

**Wichtig:** Scroll steuert den Szenenübergang; Start/Pause und Pace steuern ausschließlich die untere Studie. Scrollen darf eine explizit pausierte Studie nicht wieder starten. Eine gemeinsame visuelle Sprache benötigt keinen globalen Autoplay-Zustand.

## 4. Zwei unterschiedliche Richtungen für die untere Movement Study

### Richtung A — „Bewegungsnegativ“: der Körper hinterlässt eine Studie

**Bildidee:** Eine breite, offene monochrome Fläche ohne Rahmen. Ein Athlet im seitlichen Anschnitt; dahinter wenige dezente Phasen derselben Bewegung, eher wie eine sportwissenschaftliche Mehrfachbelichtung als wie separate Bildkacheln. Nur eine Bodenachse verbindet die Studie mit der vorangegangenen Fahrt und dem folgenden Editorial.

**Interaktion:**
- Initial ein klarer, pausierter Bewegungszustand. START setzt den Zyklus fort, PAUSE hält exakt die aktuelle Phase.
- BASE / TEMPO / PEAK bleiben erhalten; 12 / 7 / 4 Sekunden gelten als Dauer eines vollständigen Studienzyklus, nicht als echte Laufpace oder Trittfrequenz.
- Wechsel der Pace erhält die normalisierte Bewegungsphase, statt die Sequenz neu anzufangen. Die Ghost-Phasen beziehen sich auf denselben Zyklus; Tempo wird nicht durch wahllos mehr Partikel dargestellt.
- Bedienung als ruhige Textzeile unter dem Motiv: links Zustand, daneben Pace-Tasten, rechts Start/Pause; mobil untereinander. Keine floating Konsole und kein Mini-Dashboard.

**Übergang:** Der Biker aus der großen Szene wird kleiner und findet seine Position auf derselben Bodenlinie; erst dann werden die dezenten Bewegungsphasen sichtbar. Alternativ derselbe Runner als bewusstes Wiederaufnehmen der ersten Szene — nicht beide Sportarten gleichzeitig als Sammlung.

**Stärke:** Sport und Körper bleiben das Thema. Die Studie wirkt wie ein Detail aus derselben Welt, nicht wie ein fremdes Widget. Tracksmith liefert das Prinzip des Raums, MAAP den mutigen Ausschnitt.

**Aufwand / Risiko:** Benötigt eine kohärente, verfügbare Bewegungssequenz. Die Qualität und Lizenzlage der vorhandenen Modelle/Animationen wurde hier nicht geprüft. Keine Schattenkopien eines unbewegten Körpers als echte Ganganalyse verkaufen. Bei ungeeigneten Assets einen sauberen Einzelkörper bevorzugen oder Richtung B wählen.

### Richtung B — „Typografische Kadenz“: Wiederholung wird Satzbild

**Bildidee:** Kein Athlet als Hauptmotiv. Die bestehende Zeile „THE WORK CONTINUES“ bildet ein großformatiges typografisches Band direkt auf dem Seitenhintergrund. Eine stationäre Lesekante und leicht versetzte Textlagen erzeugen Rhythmus; großzügiger Weißraum hält das Ergebnis redaktionell. Kein umlaufender Pfad, keine Kreise, keine Serie von Karten.

**Interaktion:**
- Initial eine vollständige, lesbare Zeile. START aktiviert einen kontrollierten Zyklus aus seitlichem Versatz, Verdichtung und Rückkehr zur Ruhe; PAUSE friert die aktuelle Phase ein.
- BASE / TEMPO / PEAK verwenden unverändert 12 / 7 / 4 Sekunden pro vollständigem Zyklus. Auswahl bleibt sichtbar und tastaturbedienbar; Pacewechsel erhält die Phase.
- Eine zusätzliche statische Textfassung bleibt auch bei pausiertem verzerrtem Bild lesbar. Dekorative Kopien sind `aria-hidden`.
- Steuerzeile am unteren Rand der offenen Textfläche, nicht in Pillen- oder Kartencontainern. Funktionale Fokusmarkierungen bleiben deutlich.

**Übergang:** Die letzten bewegten Buchstaben der Biker-Szene ordnen sich zu diesem Band. Anschließend löst sich die Wiederholung in normale redaktionelle Zeilenabstände auf. DIA liefert das Prinzip „Schrift als Material“, nicht einen zu kopierenden Effekt.

**Stärke:** Keine neue Athletenanimation notwendig; direkter Übergang ins Editorial. Geringerer Assetaufwand und starke monochrome Identität.

**Risiko:** Kann zur beliebigen Designstudio-Animation werden und das Sportthema verlieren. Große bewegte Schrift darf nicht flackern oder das Lesen erzwingen. Keine dauernde Marquee ohne Ruhepunkt.

### Entscheidung

**A empfehlen, B als echte Alternative behalten.** Die Leitfrage lautet „kontinuierliche Athleten-Homepage“, nicht „mehr Motion Graphics“. Ein körperbasiertes Bewegungsnegativ schließt inhaltlich stärker an Runner und Biker an und ersetzt den Oval-Track durch einen Teil derselben Welt. Richtung B ist sinnvoll, wenn keine gute, rechtmäßig nutzbare Bewegungssequenz verfügbar ist oder eine ausdrücklich stärker typografische Schlusssektion gewünscht wird. Nicht beide Richtungen parallel stapeln.

## 5. Abnahmekriterien für eine spätere Umsetzung

- An jedem Übergang bleibt mindestens ein räumlicher Anker stabil: Bodenhöhe, Körperzentrum oder Textkante. Kein leerer Zwischenbildschirm als Kaschierung.
- Kein Scroll-Jacking. Auf kleinen Displays kürzere und einfachere Übergabe statt mehr sticky Leerraum; reale Mobile-Prüfung erforderlich.
- Eine vollständige und stabile Textfassung bleibt semantisch verfügbar. Das unveränderte „There is more to find out.“ darf nicht dauerhaft vom Körper verdeckt sein.
- Studie startet pausiert; Start/Pause, Paceauswahl, sichtbarer Fokus und Zustandsbeschriftung funktionieren per Tastatur. Labels müssen zum neuen Motiv passen: „Track marker“ / „Lap“ nicht unverändert für ein Körper- oder Typografieexperiment übernehmen.
- `prefers-reduced-motion`: stabile Komposition ohne scrollgetriebene Vergrößerung oder Autoplay; Paceauswahl weiterhin nutzbar. Eine statische Phasenansicht kann Unterschiede erklären. Nicht nur Animation entfernen und lange leere sticky Bereiche stehen lassen.
- Außerhalb des Viewports keine unnötigen Animationsupdates. Nach Rückkehr bleibt eine vom Nutzer gesetzte Pause bestehen.
- Keine erfundenen Watt-, Pace-, Herzfrequenz- oder Fortschrittswerte. 12/7/4 Sekunden bleiben ausdrücklich Gestaltungsrhythmen.
- Später Desktop, schmales Mobile, Vorwärts-/Rückwärtsscroll, Start→Pause→Pacewechsel und Reduced-Motion tatsächlich rendern und testen. Diese Recherche ersetzt diesen Test nicht.

## Nachweisdateien dieser Sitzung

Temporär unter `/tmp`, nicht als dauerhafte Repository-Assets gedacht:
- `voyage-reference-results.json`: URLs, Status, Titel, Textauszüge, Medienzustände und Scrollwerte.
- `voyage-reference-details.json`: zweiter Besuch und zwei zeitlich getrennte Videoabfragen.
- `voyage-{tracksmith,maap,dia}-{top,scroll}.png`: geprüfte Desktopzustände.
- `voyage-tracksmith-clean.png`, `voyage-maap-clean.png`: zweite Einstiege; der Dateiname „clean“ garantiert bei MAAP ausdrücklich keinen entfernten Banner.
- `voyage-dia-nike.png`: tatsächlich gerenderte Projektansicht.

Es wurden keine Voyage-Quelldateien geändert. Dieser Bericht ist das einzige hinzugefügte Projektartefakt dieser Recherche.
