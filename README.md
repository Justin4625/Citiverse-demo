# Citiverse GO demo

Dit is een korte rondleiding door [Citiverse GO](https://github.com/Justin4625/Citiverse), de stempeltocht door Rotterdam voor jongeren van 11 tot 15 jaar. In de echte game loop je met gps naar plekken in de stad. In deze demo hoeft dat niet: je speelt twee stops op je eigen telefoon, waar je ook bent, en een Buddy legt onderweg alles uit. Een rondje duurt een paar minuten.

De demo is gemaakt om het spel te laten zien, bijvoorbeeld op het AI Symposium. Bezoekers scannen een QR-code en spelen het meteen.

- Live versie: https://justin4625.github.io/Citiverse-demo/ (let op de hoofdletters)
- Volledige game: https://github.com/Justin4625/Citiverse

## Op je eigen computer zetten

De demo is gewone HTML, CSS en JavaScript, net als de game. Er is geen build-stap en je hoeft niets te installeren met npm.

### Stap 1: Git en Python installeren

Open een terminal (Mac: Terminal, Windows: PowerShell) en kijk of je ze al hebt:

```bash
git --version
python3 --version
```

Krijg je geen versienummer terug:

- Mac: typ `xcode-select --install`. Daarmee krijg je Git en Python 3.
- Windows: installeer Git via https://git-scm.com/download/win en Python via https://www.python.org/downloads/. Vink bij Python "Add python.exe to PATH" aan. Op Windows heet het commando vaak `python` of `py` in plaats van `python3`.

### Stap 2: De repository clonen

```bash
cd ~/Documents
git clone https://github.com/Justin4625/Citiverse-demo.git
cd Citiverse-demo
```

### Stap 3: Een lokale server starten

Dubbelklikken op `index.html` werkt niet, de browser moet de bestanden via een server krijgen. Start in de map `Citiverse-demo`:

```bash
python3 -m http.server 8100
```

Laat dit venster open staan.

### Stap 4: De demo openen

Open http://localhost:8100/ in Chrome of Safari. De demo is gemaakt voor een telefoon. Op een laptop open je de DevTools (F12 of Cmd+Option+I), klik je op het telefoon-icoon en kies je een breedte van ongeveer 390 pixels.

Wil je hem op je telefoon proberen, zet je telefoon dan op hetzelfde wifi-netwerk, start de server met `python3 -m http.server 8100 --bind 0.0.0.0` en open `http://<ip-van-je-laptop>:8100/` op je telefoon. De demo gebruikt geen gps, dus dat werkt hier gewoon.

De demo onthoudt waar je was. Wil je opnieuw beginnen, speel hem dan uit en tik op **Afsluiten**, of wis de websitegegevens van localhost in je browser.

### Stap 5 (optioneel): Je eigen live versie

1. Fork de repo op GitHub, of maak een nieuwe repo aan en push de code ernaartoe.
2. Ga naar Settings > Pages.
3. Kies "Deploy from a branch", branch `main` en map `/ (root)`.
4. Na een paar minuten staat de demo op `https://<jouw-naam>.github.io/<repo-naam>/`.

Pas je iets aan, verhoog dan het nummer bij `CACHE` in `sw.js`. Anders blijven telefoons de oude versie uit hun cache laten zien.

## Hoe de demo werkt

Je begint bij een willekeurige stop van de tien. De tweede stop is altijd de stop die daar het dichtst bij ligt. De rondleiding kun je niet overslaan. Knoppen die nog niet aan de beurt zijn, zijn grijs en doen niets, zodat niemand vastloopt of de draad kwijtraakt. Alle tips worden voorgelezen door de Buddy van je eerste stop.

1. Je ziet eerst een scherm dat dit een demo is en dat je normaal met gps speelt.
2. De Buddy stelt zich voor en vertelt bij welke stop je staat.
3. Je leert de kaart draaien (één vinger in een rondje), inzoomen en uitzoomen (twee vingers).
4. Je tikt op de stop van de Buddy en speelt de minigame, met eerst een oefenronde. Je krijgt XP, een geheim en je eerste stempel.
5. Je opent je profiel via het logo linksboven en kijkt rond bij je level en badges.
6. Je opent het stempelboek met de GO-knop en tikt op **Route** bij de volgende stop.
7. Je Twinny loopt zelf naar de tweede stop, dat duurt maximaal 20 seconden.
8. Je speelt de tweede stop.
9. Het eindscherm bedankt je. Tik je op **Afsluiten**, dan wordt alles gewist en begint de demo weer bij het startscherm, klaar voor de volgende speler.

## Wat er in de demo zit

De demo gebruikt dezelfde kaart van Rotterdam, dezelfde Buddies, dezelfde stemmen en dezelfde tien minigames als de echte game. Welke twee je speelt, hangt af van waar je begint.

| Stop | Recht (thema) | Buddy | Minigame |
| --- | --- | --- | --- |
| Rotterdam Centraal | Privacy | Privy | Wat hebben ze nodig? |
| Markthal | Fair | Fairy | Koopjesjacht |
| Kubuswoningen | Freedom | Freely | Moderator |
| Erasmusbrug | Everybody | Every | Iedereen over de brug |
| Rechtbank | Rules | Ruly | Kruisverhoor |
| Euromast | Opinion | Opiny | Overtuig de stad |
| Het Park | Healthy | Healy | Ontsnap uit de app |
| Politiebureau | Safe | Safy | Nep of echt? |
| Stadhuis | Active | Acty | Pitch in de raad |
| Centrale Bibliotheek | Chances | Chancy | Jij bent het algoritme |

Hoe elk spel werkt, staat in de README van de [volledige game](https://github.com/Justin4625/Citiverse).

Een paar dingen uit de game zitten bewust niet in de demo: gps en zelf lopen, de testmodus, de AI-chat met de Buddies en een spel nog een keer spelen. Instellingen bevat alleen de bronnen.

Alles wordt alleen op de telefoon zelf bewaard. Er zijn geen accounts en er is geen server.

## Hoe de code in elkaar zit

De demo is begonnen als kopie van de game (commit 855866f). Bijna alle bestanden zijn hetzelfde. Het verschil zit in `js/demo/`:

| Bestand | Wat erin zit |
| --- | --- |
| `js/demo/flow.js` | De stappen van de rondleiding, welke knop wanneer werkt, en het opslaan van waar je bent |
| `js/demo/demo.js` | Laat de tips zien, laat knoppen oplichten en laat de Twinny lopen |
| `js/demo/locks.js` | Maakt knoppen grijs die nog niet aan de beurt zijn |
| `js/demo/texts.js` | Alles wat de demo zegt. Pas je hier een tekst aan, maak dan de stem opnieuw met `node tools/voices.mjs` |

De stemmen zijn gemaakt met ElevenLabs. Voor `tools/voices.mjs` heb je Node.js en een eigen ElevenLabs API-sleutel nodig in `~/.config/elevenlabs.key`. Zet die sleutel nooit in de repo, want de repo is openbaar. Zonder opgenomen stem leest de browser de tekst zelf voor.

### Testen

Er zijn tests voor de stappen van de rondleiding en tests die de hele demo in Chrome doorspelen. Je hebt Node.js 22 of nieuwer en Google Chrome nodig. Laat de server uit stap 3 draaien en voer uit:

```bash
node --test tests/
node tests/e2e/flow.mjs
```

De andere bestanden in `tests/e2e/` testen losse onderdelen, zoals het eindscherm en verder spelen na een refresh. Staat Chrome ergens anders dan in de standaardmap op een Mac, geef dan het pad mee met `CHROME=/pad/naar/chrome`.

Het ontwerp en het plan van de demo staan in `docs/superpowers/specs/2026-11-27-demo-design.md` en `docs/superpowers/plans/2026-11-27-demo.md` (in het Engels).

## Artwork en bronnen

De Buddies, het logo, de iconen en de stempels in `img/dcr/` zijn van Digital Child Rights. De kaart komt uit [3D Rotterdam](https://www.3drotterdam.nl/) © Gemeente Rotterdam (CC BY 4.0), de looproutes van OpenStreetMap via routing.openstreetmap.de, en de foto's van de stops van Wikimedia Commons. De makers en licenties van de foto's staan in `js/locations.js` en in de demo onder Instellingen > Bronnen.
