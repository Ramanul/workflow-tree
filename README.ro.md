# Workflow Tree

**Vezi dintr-o privire ce fac acum sesiunile tale AI, ca un arbore viu.** Aplicație gratuită pentru calculator, cu cod deschis,
în română și engleză ([read in English](README.md)).

![Arborele în tema Adânc, cu date de exemplu](docs/adanc.png)

Când ai mai multe sesiuni Claude Code pornite în același timp, e greu de știut care lucrează, care a terminat și care te
așteaptă. Workflow Tree citește fișierele pe care Claude Code le ține deja pe calculatorul tău și îți arată răspunsul pe
un singur ecran. Doar privește: nu poate scrie într-o sesiune, nu o poate opri și nu poate aproba nimic.

Nu trebuie să știi programare ca să îl citești. Fiecare pas are o explicație simplă: pune cursorul pe el.

## Ce vezi pe ecran

![O sesiune deschisă în tema Simplu, cu date de exemplu](docs/open-session.png)

| Parte | Ce îți spune | Ce poți face cu ea |
| --- | --- | --- |
| **Acum** (stânga sus) | câte sesiuni lucrează în acest moment | |
| **Rândul tău** (sus) | câte sesiuni au terminat, ți-au pus o întrebare sau îți cer aprobarea | apasă pe ea ca să sari la prima |
| **Echiv. API** (sus) | cât ar costa munca actuală la prețurile publice API; o estimare, nu factura ta | o poți opri din Setări dacă ai abonament fix |
| **Arborele** (mijloc) | felurile de muncă, de jos în sus: cererea ta, căutări, cititul proiectului, gândire, editarea fișierelor, comenzi, teste. Fiecare nod arată de câte ori și care a fost ultimul | pune cursorul pe un nod pentru explicație |
| **Firele pe trunchi** | un fir este o sesiune care lucrează; se oprește la pasul unde se află sesiunea acum | |
| **Sesiuni** (dreapta) | un card pentru fiecare sesiune: numele, starea, ce face și de cât timp | apasă pe un card: arborele arată doar acea sesiune, iar cardul se deschide cu dosarul, ramura, modelul, durata, tokenii, fișierele schimbate și ultimele ture |
| **Ce s-a întâmplat** (dreapta) | ultimele acțiuni, cu ora și dacă au reușit | |
| **Copiază rezumat / Salvează .md** | un raport scurt în text: feluri de muncă, durate și rezultate, niciodată mesajele tale | lipește-l într-o notiță sau într-un mesaj |

Culorile înseamnă același lucru în fiecare temă: **albastru** lucrează, **verde** a mers, **galben** te așteaptă, **roșu**
este o eroare, **gri** nu a fost folosit.

Poate să te avertizeze și când două sesiuni editează același fișier, sau când una repetă mereu același test care pică.

## Ce îi trebuie calculatorului

| | Minim | Bine de știut |
| --- | --- | --- |
| Sistem | Windows 10 sau 11, pe 64 de biți | testat doar pe Windows 11 x64, vezi [Unde merge](#unde-merge) |
| Memorie | cam 400 MB liberi | folosește între 250 și 390 MB |
| Disc | 380 MB | arhiva de descărcat are cam 150 MB |
| Placă grafică | oricare care merge cu browserele de azi | fără una care funcționează, aplicația trece singură la desenul simplu |
| Internet | nu este nevoie | doar ca să o descarci |
| Claude Code | instalat pe același calculator | fără el poți deschide exemplul inclus |

**Cât folosește.** Măsurat pe un procesor din 2016 (Xeon E5-2673 v4, 2,3 GHz) cu o GTX 1060 3 GB, Windows 11, pe un
calculator care făcea și alte lucruri. Procentele de procesor sunt părți dintr-**un singur nucleu**; Task Manager le împarte
la numărul de fire, așa că 30% dintr-un nucleu apar acolo ca aproximativ 4% pe un procesor cu 8 fire.

| Fereastra este | Teme 3D | Simplu, Contrast mare, Lumină |
| --- | --- | --- |
| în față, sesiuni care lucrează | cam 30%, desenat de 30 de ori pe secundă | între 20 și 25% |
| în față, nimic de lucru | între 17 și 22% | 2% |
| vizibilă, dar lucrezi în altă fereastră | cam 12% | mai puțin |
| minimizată | între 2 și 3% | între 2 și 3% |

- O duzină de sesiuni deschise adaugă între 10 și 15% dintr-un nucleu pentru citirea fișierelor lor, iar pe un calculator
  ocupat totalul a urcat până la 70%.
- Placa grafică a stat între 2 și 11% la 1920 x 1040, în fiecare temă. Una integrată va fi folosită mai mult; nu este
  măsurat încă.

**Pe un laptop sau un calculator mai vechi:** alege tema **Simplu** și pornește **Setări > Oprește animația când fereastra
pierde focusul**. Dacă sistemul tău este setat să arate mai puține animații, temele 3D se mișcă mult mai încet.

## Cum îl pornești

**Windows:** descarcă arhiva zip din [ultima versiune](https://github.com/Ramanul/workflow-tree/releases/latest), dezarhiveaz-o
oriunde, chiar și pe un stick USB, și deschide `Workflow Tree.exe`. Nu există instalator. Setările stau în dosarul
`WorkflowTree-data`, lângă program, așa că ștergerea dosarului scoate tot.

Aplicația nu este semnată încă, deci Windows te poate avertiza prima dată. Dacă ai descărcat-o de pe pagina aceasta, alege
*Mai multe informații*, apoi *Executați oricum*. Fișierul programului este cel oficial de la Electron, neschimbat, de
aceea are în dosar iconița Electron. Dacă Smart App Control îl blochează pe calculatorul tău, lasă protecția pornită și
pornește aplicația din cod.

Apoi:

1. Deschide Claude Code și trimite-i un mesaj, ca de obicei. Sesiunea apare în arbore în câteva secunde.
2. Nu ai Claude Code pe calculator? Apasă **Vezi un exemplu**. Este mereu marcat ca având date inventate.
3. Alege o temă și o limbă din bara de sus. **Cum se citește** explică desenul.

**Din cod, pe orice sistem cu [Node.js](https://nodejs.org) 22.12 sau mai nou:**

```
npm install
npm start
```

## Setări

Apasă **Setări** în bara de sus. Totul rămâne pe calculatorul tău.

| Setare | Ce face | La început |
| --- | --- | --- |
| Cost estimat, prag de buget | prețul muncii la tarifele publice API; avertizează la 80% și 100% din limita ta. Modelele necunoscute apar ca *cost necunoscut* | pornit, fără limită |
| Alerte multi-agent | marchează două sesiuni care editează același fișier și o buclă repetată Edit > Test eșuat | pornit |
| Rezumat git diff | în cardul deschis: numele fișierelor schimbate și câte linii, citite cu `git diff`, niciodată conținutul lor | pornit |
| Alți agenți AI (OTLP) | vezi mai jos | oprit |
| Sunet, notificări pe ecran | te anunță când este rândul tău | oprit |
| Număr în titlul ferestrei | `(2) Workflow Tree` cât timp te așteaptă două sesiuni | pornit |
| Istoric ture, păstrează după închidere | ultimele 50 de ture ale unei sesiuni; păstrate după închidere doar dacă ceri tu | pornit, oprit |
| Bară laterală îngustă | o singură coloană subțire, ca să stea lângă editor | oprit |
| Oprește animația când fereastra pierde focusul | fără mișcare cât timp lucrezi în altă fereastră | oprit |

## Alte feluri de a-l folosi

- **În browser, fără Electron:** `node bin/workflow-tree.js` deschide aceeași pagină pe `127.0.0.1`, doar pentru acest
  calculator. `--no-open` ține în schimb o linie live în terminal.
- **Într-un stream sau o înregistrare (OBS):** adaugă `/obs` ca Browser Source, sau `/obs?compact=1` pentru o casetă mică.
  Tasta `K` schimbă fundalul.
- **Un fișier de sesiune din altă parte:** trage un fișier `.jsonl` peste fereastră. Este citit acolo și nu este trimis
  nicăieri.
- **Alți agenți AI:** cu setarea OTLP (sau `--otlp`), aplicația ascultă pe `127.0.0.1:4318` programele care raportează
  prin OpenTelemetry și sunt setate să trimită acolo. Prompturile, răspunsurile și textele de eroare sunt aruncate la
  sosire. Este testat cu mesaje inventate, nu încă cu fiecare program real.
- **Culorile tale:** vezi [THEMES.md](THEMES.md).

## Pe telefon

Agenții AI rulează pe calculator, deci telefonul este o fereastră spre el. Apasă **Pe telefon**, pornește pagina și
scanează codul. Se deschide în browserul telefonului, fără instalare. Telefonul și calculatorul trebuie să fie în aceeași
rețea Wi-Fi.

Este oprită până o pornești tu, telefonul doar privește, iar codul se schimbă de fiecare dată. Pagina circulă necriptat
în rețeaua ta, deci folosește-o acasă, nu într-o rețea publică.

## Ce citește

- Citește fișierele de sesiune pe care Claude Code le ține deja pe calculator (`~/.claude`) și întreabă `git` doar pentru
  sesiunea pe care ai deschis-o. Nu modifică nimic în ele și nu atinge fișierul index al lui `git`.
- Nu trimite nimic pe internet: fără cont, fără statistici, fără căutare de actualizări.
- Nu afișează mesajele tale și nici conținutul fișierelor: doar felul lucrului, numele fișierului sau al programului, ora
  și rezultatul.
- Când ceva nu se poate ști, scrie „nu se știe” sau „estimare”. Nu ghicește.

Formatul acestor fișiere nu este unul oficial. Dacă Claude Code îl schimbă, unele sesiuni pot să nu apară până la o
versiune nouă; aplicația spune câte nu a putut citi. Făcut și verificat cu Claude Code 2.1.355.

## Teme

Adânc, Lumina lui Ra, Minte străină, Hologramă și Dincolo sunt desenate pe viu de placa grafică. Simplu, Contrast mare și
Lumină sunt desene simple.

| | |
| --- | --- |
| ![Lumina lui Ra](docs/light-of-ra.png) | ![Minte străină](docs/alien-mind.png) |
| ![Hologramă](docs/hologram.png) | ![Dincolo](docs/beyond.png) |
| ![Lumină](docs/lumina.png) | ![Setări](docs/settings.png) |

## Unde merge

| Sistem | Stare |
| --- | --- |
| Windows 11 x64 | testat |
| Windows 10 x64 | ar trebui să meargă (Electron îl suportă), netestat |
| Windows ARM | se poate construi, netestat pe un calculator ARM adevărat |
| Linux, macOS | se poate construi cu `npm run pack` pe acel sistem, netestat încă |
| Android, iPhone, iPad | prin **Pe telefon**, neîncercat încă pe un telefon adevărat |

## Limite cunoscute

- Este făcut pentru Claude Code. Alți agenți apar doar dacă raportează prin OpenTelemetry, și cu mai puține detalii.
- O comandă deschisă de peste două minute poate lucra sau poate aștepta aprobarea ta. Fișierele nu spun care dintre ele,
  așa că aplicația le spune pe amândouă.
- Apar sesiunile din ultimele 24 de ore, cel mult 40; cele deschise nu sunt lăsate niciodată pe dinafară.

## Pentru dezvoltatori

`npm test` rulează testele. `core/` citește și înțelege fișierele, `ui/` desenează. `npm run pack` face copia portabilă,
iar `npm run build:web` exemplul static din `docs/demo/`. Ce s-a schimbat în fiecare versiune: [CHANGELOG.md](CHANGELOG.md).

## Sprijin

Gratuit, cu nimic blocat. Dacă îți economisește timp, îl poți sprijini aici: <https://ko-fi.com/ramanul>. Un raport despre ce
nu merge ajută la fel de mult.

Licență MIT, vezi [LICENSE](LICENSE). Programe ale altora: [THIRD-PARTY.md](THIRD-PARTY.md). Proiect independent, nu este
făcut sau susținut de Anthropic.
