# Workflow Tree

**Care dintre sesiunile tale AI te așteaptă?**  
Un singur ecran local, doar de citire, pentru sesiuni paralele Claude Code: vezi dintr-o privire care **lucrează**, care **a terminat sau îți cere aprobarea** (**Rândul tău**) și care **s-a blocat** (două sesiuni pe același fișier sau o buclă repetată Edit > Test eșuat).  
Doar citire · local · 0 dependențe runtime (CLI) · fără cont · fără telemetrie · MIT  
*Neoficial, neafiliat Anthropic. Testat cu Claude Code 2.1.355.*

**[Încearcă demo-ul live în browser (fără instalare)](https://ramanul.github.io/workflow-tree/demo/?lang=ro)** · [Filmul de un minut și ghidul](https://ramanul.github.io/workflow-tree/ro.html) · [Read in English](README.md)

[![Workflow Tree la lucru: un clic pe „Rândul tău” deschide sesiunea care te așteaptă](docs/film/loop.ro.gif)](https://ramanul.github.io/workflow-tree/ro.html)

### Încearcă-l în 3 pași

1. **Rulează o singură comandă** (Node.js 20+ și Git — 0 dependențe runtime, fără avertisment SmartScreen):
   ```
   npx github:Ramanul/workflow-tree
   ```
   *(Nu ai Claude Code instalat încă? Rulează `npx github:Ramanul/workflow-tree --demo` sau deschide [demo-ul în browser](https://ramanul.github.io/workflow-tree/demo/?lang=ro).)*
2. **Trimite un mesaj în Claude Code** — Workflow Tree citește doar în mod citire `~/.claude` (sau `CLAUDE_CONFIG_DIR` / `--dir=<cale>`); sesiunea apare în arbore în câteva secunde.
3. **Apasă _Rândul tău_** — sari direct la sesiunea care a terminat, ți-a pus o întrebare sau așteaptă aprobarea ta.

*Preferi o fereastră separată pe Windows? [Descarcă arhiva portabilă (nesemnată)](#cum-il-pornesti) și [verifică suma de control și proveniența](#incredere).*

Workflow Tree doar privește: nu poate scrie într-o sesiune, nu o poate opri și nu poate aproba nimic. Nu trebuie să știi programare ca să îl citești — pune cursorul pe orice nod din arbore pentru o explicație simplă.

*Notă sinceră: aplicația este construită dirijând unelte AI (în principal Claude Code) și testând fiecare schimbare
local. Toate testele, CI și arhitectura sunt publice în acest depozit.*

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

L-ai încercat? [Două rânduri despre cum a fost](https://github.com/Ramanul/workflow-tree/issues/new?template=feedback.yml) ajută mai mult decât o stea.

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

<a id="cum-il-pornesti"></a>

## Cum îl pornești

**Recomandat — CLI în browser (orice sistem cu [Node.js](https://nodejs.org) 20 sau mai nou și Git, 0 dependențe, fără avertisment SmartScreen):**

```
npx github:Ramanul/workflow-tree
```

Sau din cod: `node bin/workflow-tree.js` (deschide strict `127.0.0.1`; adaugă `--no-open` pentru linie live în terminal, sau `--dir=<cale>` pentru WSL/dosar personalizat).

**Arhivă portabilă Windows (aplicație desktop opțională, nesemnată):** descarcă arhiva zip din [ultima versiune](https://github.com/Ramanul/workflow-tree/releases/latest), dezarhiveaz-o
oriunde, chiar și pe un stick USB, și deschide `Workflow Tree.exe`. Nu există instalator. Setările stau în dosarul
`WorkflowTree-data`, lângă program, așa că ștergerea dosarului scoate tot.

Fișierul `.exe` nu este semnat încă, deci Windows SmartScreen te poate avertiza prima dată. Dacă ai descărcat arhiva de pe pagina aceasta, alege
*Mai multe informații*, apoi *Executați oricum*. Fișierul programului este cel oficial de la Electron, neschimbat, de
aceea are în dosar iconița Electron. Dacă Smart App Control îl blochează pe calculatorul tău, lasă protecția pornită și
folosește `npx github:Ramanul/workflow-tree` sau pornește aplicația din cod.

Apoi:

1. Deschide Claude Code și trimite-i un mesaj, ca de obicei. Sesiunea apare în arbore în câteva secunde.
2. Nu ai Claude Code pe calculator? Apasă **Vezi un exemplu**. Este mereu marcat ca având date inventate.
3. Alege o temă și o limbă din bara de sus. **Cum se citește** explică desenul.

**Aplicația desktop din cod:**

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
| Ascunde titlurile sesiunilor | înlocuiește numele sesiunilor cu numele dosarului pentru capturi de ecran; pornit automat în `/obs` (fără `?titles=1`) și pe telefon | oprit |
| Alți agenți AI (OTLP) | vezi mai jos | oprit |
| Sunet, notificări pe ecran | te anunță când este rândul tău | oprit |
| Număr în titlul ferestrei | `(2) Workflow Tree` cât timp te așteaptă două sesiuni | pornit |
| Istoric ture, păstrează după închidere | ultimele 50 de ture ale unei sesiuni; păstrate după închidere doar dacă ceri tu | pornit, oprit |
| Bară laterală îngustă | o singură coloană subțire, ca să stea lângă editor | oprit |
| Mereu deasupra | ține fereastra peste celelalte aplicații (util cu bara laterală îngustă și tema Simplu) | oprit |
| Oprește animația când fereastra pierde focusul | fără mișcare cât timp lucrezi în altă fereastră | oprit |

## Alte feluri de a-l folosi

- **În browser, fără Electron:** `node bin/workflow-tree.js` deschide aceeași pagină pe `127.0.0.1`, doar pentru acest
  calculator. `--no-open` ține în schimb o linie live în terminal. Folosește `--dir=<cale>` (sau `CLAUDE_CONFIG_DIR`) dacă
  fișierele stau în alt dosar sau în WSL (de ex. `\\wsl$\Ubuntu\home\<user>\.claude` pe Windows).
- **Într-un stream sau o înregistrare (OBS):** adaugă `/obs` ca Browser Source, sau `/obs?compact=1` pentru o casetă mică.
  Titlurile sesiunilor sunt ascunse implicit pe `/obs` ca să nu apară fragmente de prompt pe stream (pune `?titles=1` dacă vrei să le arăți).
  Tasta `K` schimbă fundalul. Ghid complet: [OBS.md](OBS.md).
- **Un fișier de sesiune din altă parte:** trage un fișier `.jsonl` peste fereastră. Este citit acolo și nu este trimis
  nicăieri.
- **Experimental — alți agenți AI prin OTLP local:** cu setarea OTLP (sau `--otlp`), aplicația ascultă pe `127.0.0.1:4318`
  programele care raportează prin OpenTelemetry și sunt setate să trimită acolo. Prompturile, răspunsurile și textele de
  eroare sunt aruncate la sosire. Testat doar cu mesaje sintetice, nu încă cu fiecare program real.
- **Culorile tale:** vezi [THEMES.md](THEMES.md).

## Pe telefon

*(Experimental — neîncercat încă pe un telefon fizic.)*

Agenții AI rulează pe calculator, deci telefonul este o fereastră spre el. Apasă **Pe telefon**, pornește pagina și
scanează codul. Se deschide în browserul telefonului, fără instalare. Telefonul și calculatorul trebuie să fie în aceeași
rețea Wi-Fi.

Este oprită până o pornești tu, telefonul doar privește, titlurile sesiunilor sunt eliminate automat pe server, iar codul
se schimbă de fiecare dată. Pagina circulă necriptat în rețeaua ta, deci folosește-o acasă, nu într-o rețea publică.

<a id="incredere"></a>

## Încredere și cum verifici

- **Doar citire pe disc:** citește fișierele de sesiune pe care Claude Code le ține deja pe calculator (`~/.claude` sau
  `CLAUDE_CONFIG_DIR`) și întreabă `git` doar pentru sesiunea pe care ai deschis-o. Nu modifică nimic în ele și nu
  atinge fișierul index al lui `git`. Verificat prin testele `test/files.test.js` (*„nothing on the disk is changed by
  reading”*) și `test/git-stat.test.js` (*„reading the changes never writes in the project”*).
- **Fără trafic spre internet:** fără cont, fără statistici, fără căutare de actualizări. Verificat prin
  `test/window.test.js` (*„the app opens no connection of its own and loads nothing from the internet”*).
- **Servere strict locale:** interfața CLI (`core/local-server.js`) și receptorul opțional OTLP (`core/otlp.js`)
  ascultă strict pe `127.0.0.1`, verifică strict `Host`, resping cererile `Origin`/cross-site și nu trimit antete CORS.
  Pagina **Pe telefon** (`core/share.js`) este oprită implicit, ascultă pe o singură adresă privată și folosește o cheie
  aleatoare de 128 biți pusă după `#` (nu se trimite la server).
- **Fără conținutul conversațiilor:** nu afișează mesajele tale și nici conținutul fișierelor: doar felul lucrului,
  numele fișierului sau al programului, ora și rezultatul. Când ceva nu se poate ști, scrie „nu se știe” sau „estimare”.
- **Cum verifici arhiva descărcată:** versiunile publicate conțin `SHA256SUMS.txt` și atestări de proveniență GitHub:
  ```
  sha256sum -c SHA256SUMS.txt
  gh attestation verify <fisier-arhiva> --repo Ramanul/workflow-tree
  ```

Vezi și [SECURITY.md](SECURITY.md) și [PRIVACY.md](PRIVACY.md).

Formatul acestor fișiere nu este unul oficial. Dacă Claude Code îl schimbă, unele sesiuni pot să nu apară până la o
versiune nouă; aplicația spune câte nu a putut citi. Făcut și verificat cu Claude Code 2.1.355.

## Cu ce este diferit

| Față de | Diferența |
| --- | --- |
| Monitoare de consum / cost | Workflow Tree pune accentul pe **atenția live** („cine mă așteaptă?”), coliziuni între două sesiuni pe același fișier și bucle repetate Edit > Test eșuat. |
| Orchestratoare / wrapper-e tmux | Workflow Tree este strict **doar citire**: nu poate trimite comenzi, nu aprobă nimic și nu oprește sesiuni — nu îți poate strica munca. |
| Scripturi de hooks / statusLine | Arată toate sesiunile paralele simultan pe un singur ecran (plus mod opțional `/obs`), fără să îți modifice setările Claude Code. |
| Grafana + OpenTelemetry | Zero configurare pentru Claude Code (citește `~/.claude` direct), zero servicii externe; receptorul OTLP local (`127.0.0.1:4318`) rămâne opțional pentru alți agenți. |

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
| Linux, macOS | verificat prin CI; netestat încă local pe hardware fizic macOS/Linux |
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
