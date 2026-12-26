# Workflow Tree

**Vezi dintr-o privire ce fac acum sesiunile tale AI, ca un arbore viu.** Gratuit, cu cod deschis, în română și engleză.

![Arborele în tema Adânc, cu date de exemplu](docs/adanc.png)

Când ai mai multe sesiuni Claude Code pornite, e greu de știut care lucrează, care a terminat și care te așteaptă.
Workflow Tree îți arată pe un singur ecran:

- **Acum**: câte sesiuni lucrează și la ce: citesc proiectul, modifică fișiere, rulează comenzi, testează.
- **Rândul tău**: ce sesiuni au terminat sau ți-au pus o întrebare.
- **Ce s-a întâmplat**: ultimele acțiuni, cu ora și rezultatul.

Nu trebuie să știi programare. Fiecare pas are o explicație simplă: ține cursorul pe el.

## Cum îl pornești

**Windows:** descarcă arhiva potrivită (`x64` pentru majoritatea calculatoarelor, `arm64` pentru laptopurile cu
Snapdragon), dezarhiveaz-o oriunde, chiar și pe un stick, și deschide `Workflow Tree.exe`. Nu se instalează nimic.
Setările stau în dosarul `WorkflowTree-data`, lângă program. Dacă ștergi dosarul aplicației, dispare tot.

Aplicația nu este semnată încă, deci Windows te poate avertiza prima dată. Dacă ai descărcat-o de pe pagina aceasta, alege
*Mai multe informații*, apoi *Executați oricum*. Fișierul programului este cel oficial de la Electron, neschimbat, de
aceea are în dosar iconița Electron. Dacă Smart App Control îl blochează pe calculatorul tău, lasă protecția pornită și
pornește aplicația din cod.

**Din cod, pe orice sistem cu [Node.js](https://nodejs.org) 22.12 sau mai nou:** `npm install`, apoi `npm start`.

**Mod rapid în browser din terminal (fără Electron, pornește pe `127.0.0.1`):**

```
node bin/workflow-tree.js
node bin/workflow-tree.js --demo --no-open   # linie live în terminal
```

Pentru OBS Studio (Browser Source), deschide `/obs` (sau `/obs?compact=1` pentru capsulă flotantă) și apasă `K` pentru a schimba fundalul (`transparent` / `#000000` / `#00ff00`).

- **Receptor OTLP multi-agent (opt-in, oprit implicit)** pe `127.0.0.1:4318` (`/v1/traces` și `/v1/logs`). Pornește-l din **Setări** (desktop) sau cu `--otlp` în CLI pentru a vedea și alți agenți AI (OpenTelemetry) alături de Claude Code. Prompturile și conținutul sunt eliminate la sosire.
- **Rezumat Git diff (read-only)** și buton **Deschide dosar** pe cardul sesiunii selectate (ascuns pe telefon/LAN; fișierele sensibile sunt redactate).
- **Drag-and-drop local `.jsonl`** — trage orice fișier de sesiune în fereastră sau în demo-ul web static (`npm run build:web` → `docs/demo/`) pentru inspecție locală fără upload.
- **Teme personalizate:** vezi [THEMES.md](THEMES.md).

Nu ai Claude Code pe calculator? Apasă **Vezi un exemplu**. Exemplul este mereu marcat ca având date inventate.

## Setări și noutăți v1.1

Apasă **Setări** în bara de sus pentru a porni sau opri fiecare funcție local:

- **Cost estimat (echivalent API)** și **prag de buget** opțional (tabel offline; modelele necunoscute rămân *cost necunoscut*, cele locale `$0.00`).
- **Alerte multi-agent** pentru coliziuni de fișiere (hash local fără căi complete) și bucle repetate Edit -> Test eșuat.
- **Sunet discret**, **notificări pe ecran** (opt-in) și **număr în titlul ferestrei** când te așteaptă o sesiune.
- **Istoric ture (ultimele 50)** cu salvare opțională după închidere (oprit implicit) și **Copiază / Descarcă `.md`** (doar metadate, fișierele sensibile sunt redactate).
- **Mod Sidebar îngust**, **tema Lumină**, **efecte 3D în OBS** și **oprire animație la pierderea focusului** (implicit scade la 0 FPS doar când fereastra e ascunsă).

| Sistem | Stare |
| --- | --- |
| Windows x64 | testat |
| Windows ARM | construit, netestat încă pe un calculator ARM |
| Linux, macOS | se poate construi cu `npm run pack` pe acel sistem, netestat încă |
| Android, iPhone, iPad | prin butonul **Pe telefon**, vezi mai jos, neîncercat încă pe un telefon adevărat |

## Pe telefon

Agenții AI rulează pe calculator, deci telefonul este o fereastră spre el. Apasă **Pe telefon**, pornește pagina și
scanează codul. Se deschide în browserul telefonului, fără instalare. Telefonul și calculatorul trebuie să fie în aceeași
rețea Wi-Fi.

Este oprită până o pornești tu, telefonul doar privește, iar codul se schimbă de fiecare dată. Pagina circulă necriptat
în rețeaua ta, deci folosește-o acasă, nu într-o rețea publică.

## Ce citește

- Citește fișierele pe care Claude Code le ține deja pe calculator (`~/.claude`). Nu modifică nimic.
- Nu trimite nimic pe internet: fără cont, fără statistici, fără căutare de actualizări.
- Nu afișează mesajele tale și nici conținutul fișierelor: doar felul lucrului, numele fișierului sau al programului, ora
  și rezultatul.
- Când ceva nu se poate ști, scrie „nu se știe” sau „estimare”. Nu ghicește.

Formatul acestor fișiere nu este unul oficial. Dacă Claude Code îl schimbă, unele sesiuni pot să nu apară până la o
versiune nouă; aplicația spune câte nu a putut citi. Verificat cu Claude Code 2.1.355.

## Limite cunoscute

- Deocamdată doar Claude Code.
- O comandă deschisă de peste două minute poate lucra sau poate aștepta aprobarea ta. Fișierele nu spun care dintre ele,
  așa că aplicația le spune pe amândouă.
- Apar sesiunile din ultimele 24 de ore, cel mult 40; cele deschise nu sunt lăsate niciodată pe dinafară.

## Sprijin

Gratuit, cu nimic blocat. Dacă îți economisește timp, îl poți sprijini aici: <https://ko-fi.com/ramanul>. Un raport despre ce nu merge
ajută la fel de mult.

Licență MIT, vezi [LICENSE](LICENSE). Proiect independent, nu este făcut sau susținut de Anthropic.
