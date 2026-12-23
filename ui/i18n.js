'use strict';
// Every word the app shows, in Romanian and English. The rest of the code uses only keys.
// Values are a text, or {one, few, other} chosen by the number `n` with the rules of each language.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WTText = api;
}(typeof self !== 'undefined' ? self : this, function () {
  const TEXT = {
    ro: {
      'app.sub': 'Ce fac acum sesiunile tale AI',
      'badge.live': 'Date reale', 'badge.live.tip': 'Citite acum din fișierele Claude Code de pe acest calculator. Nimic nu este modificat sau trimis.',
      'badge.demo': 'EXEMPLU · date inventate', 'badge.demo.tip': 'Sesiunile de pe ecran nu există. Sunt aici doar ca să vezi cum arată aplicația.',
      'badge.reading': 'Citesc…', 'badge.lost': 'Fără legătură', 'badge.lost.tip': 'Nu mai primesc date noi. Ce vezi pe ecran este vechi de {t}.',
      'btn.demo': 'Vezi un exemplu', 'btn.demo.off': 'Înapoi la datele reale', 'btn.help': 'Cum se citește', 'btn.close': 'Închide', 'btn.all': 'Arată toate sesiunile',
      'lbl.theme': 'Temă', 'lbl.lang': 'Limba',
      'now': 'Acum', 'turn': 'Rândul tău',
      'now.some': { one: 'O sesiune lucrează', few: '{n} sesiuni lucrează', other: '{n} de sesiuni lucrează' },
      'now.none': 'Nicio sesiune nu lucrează',
      'turn.some': { one: 'O sesiune te așteaptă', few: '{n} sesiuni te așteaptă', other: '{n} de sesiuni te așteaptă' },
      'turn.none': 'Nu te așteaptă nimeni',
      'tab.sessions': 'Sesiuni', 'tab.journal': 'Ce s-a întâmplat', 'tab.tree': 'Arbore',
      'tree.working': { one: 'Arborele arată sesiunea care lucrează', few: 'Arborele adună cele {n} sesiuni care lucrează', other: 'Arborele adună cele {n} de sesiuni care lucrează' },
      'tree.waiting': 'Nimeni nu lucrează. Arborele arată ultima cerere din sesiunile deschise',
      'tree.none': 'Nicio sesiune deschisă', 'tree.one': 'Arborele arată doar: {name}',
      'root': 'Acest calculator',
      'step.0': 'Sesiuni AI găsite', 'step.1': 'Cererea', 'step.2': 'Caută informații', 'step.3': 'Citește proiectul', 'step.4': 'Gândește', 'step.5': 'Modifică fișiere', 'step.6': 'Rulează comenzi', 'step.7': 'Testează',
      'tip.0': 'Sesiunile Claude Code găsite pe acest calculator.',
      'tip.1': 'Mesajul de la care a pornit lucrul de acum.',
      'tip.2': 'Caută pe internet sau trimite alți agenți AI să se documenteze.',
      'tip.3': 'Deschide fișiere din proiect și caută în ele, fără să le schimbe.',
      'tip.4': 'Modelul AI își pregătește răspunsul sau planul. În acest timp nu folosește nicio unealtă.',
      'tip.5': 'Scrie în fișierele proiectului: creează, modifică.',
      'tip.6': 'Pornește programe în terminal sau folosește unelte conectate (de exemplu GitHub ori browserul).',
      'tip.7': 'Verifică dacă programul funcționează. Aici apar doar testele recunoscute după numele programului; un test ascuns într-un script propriu apare la comenzi.',
      'leaf.web': 'Internet', 'leaf.helper': 'Ajutoare AI', 'leaf.shell': 'Terminal', 'leaf.connector': 'Unelte conectate',
      'found.open': { one: 'o sesiune deschisă', few: '{n} sesiuni deschise', other: '{n} de sesiuni deschise' },
      'found.none': 'nicio sesiune deschisă', 'found.missing': 'Claude Code nu este pe acest calculator', 'found.nolist': 'nu pot vedea care sunt deschise',
      'req.you': 'trimisă la {t}', 'req.auto': 'pornită automat la {t}', 'req.unknown': 'începutul nu se vede', 'req.last': 'ultima la {t}',
      'st.none': 'nu a fost nevoie până acum', 'st.none.off': 'nefolosit', 'st.running.think': 'chiar acum', 'st.ok.think': 'gata',
      'st.count': { one: 'o dată', few: 'de {n} ori', other: 'de {n} de ori' }, 'st.atleast': 'cel puțin',
      'st.last': 'ultima: {x}', 'st.fail': 'ultima încercare a dat eroare', 'st.unfinished': 'început, neterminat',
      'st.many': { one: 'o sesiune aici', few: '{n} sesiuni aici', other: '{n} de sesiuni aici' },
      'errors': { one: 'o eroare', few: '{n} erori', other: '{n} de erori' },
      'files': { one: 'un fișier modificat', few: '{n} fișiere modificate', other: '{n} de fișiere modificate' },
      'helpers': { one: 'un ajutor AI la lucru', few: '{n} ajutoare AI la lucru', other: '{n} de ajutoare AI la lucru' },
      'status.working': 'Lucrează', 'status.waiting': 'Te așteaptă', 'status.stopped': 'Închisă', 'status.unknown': 'Nu se știe',
      'estimate': 'estimare', 'estimate.tip': 'Lista sesiunilor deschise nu se poate verifica acum. Starea este dedusă din ora ultimei scrieri.',
      'do.web': 'Caută pe internet', 'do.web.t': 'Citește {x}', 'do.helper': 'A trimis un ajutor AI', 'do.read': 'Caută în proiect', 'do.read.t': 'Citește {x}', 'do.plan': 'Își scrie planul', 'do.question': 'Îți pune o întrebare',
      'do.edit': 'Modifică un fișier', 'do.edit.t': 'Modifică {x}', 'do.shell': 'Rulează o comandă', 'do.shell.t': 'Rulează {x}', 'do.connector': 'Folosește o unealtă', 'do.connector.t': 'Folosește {x}', 'do.other': 'Folosește o unealtă', 'do.other.t': 'Folosește {x}',
      'do.test': 'Testează', 'do.test.t': 'Testează cu {x}', 'do.think': 'Se gândește', 'do.for': '{a}, de {t}', 'do.more': '{a}, și încă {n} în paralel',
      'why.long': 'Durează mult. S-ar putea să aștepte aprobarea ta.',
      'why.finished': 'A terminat. Așteaptă următorul tău mesaj.', 'why.question': 'Ți-a pus o întrebare.', 'why.approval': 'Cere aprobarea ta.', 'why.interrupted': 'Oprită la mijloc. Așteaptă un mesaj nou.', 'why.new': 'Deschisă, fără nicio cerere încă.',
      'why.closed': 'Fereastra a fost închisă.', 'why.quiet': 'Nu a mai scris nimic.', 'why.unchecked': 'Nu pot verifica dacă mai rulează.', 'why.unreported': 'Claude Code nu spune ce face.', 'why.empty': 'Fără activitate încă.', 'why.stopped.finished': 'A terminat ultima cerere.',
      'ago': 'acum {t}', 'untitled': 'Sesiune fără nume',
      'more.closed': { one: 'Încă o sesiune închisă în ultimele 24 de ore', few: 'Încă {n} sesiuni închise în ultimele 24 de ore', other: 'Încă {n} de sesiuni închise în ultimele 24 de ore' }, 'less.closed': 'Ascunde sesiunile închise',
      'd.folder': 'Dosar', 'd.branch': 'Ramură Git', 'd.model': 'Model AI', 'd.start': 'Cererea a început', 'd.length': 'Durată', 'd.written': 'Tokeni scriși', 'd.read': 'Tokeni citiți', 'd.cached': 'Tokeni recitiți din memorie',
      'd.tokens.tip': 'Tokenii sunt bucățile de text cu care lucrează un model AI. Un cuvânt are cam unu până la trei. Numărul este doar pentru cererea curentă.',
      'result.ok': 'reușit', 'result.fail': 'eroare', 'result.open': 'în lucru', 'journal.none': 'Încă nu s-a întâmplat nimic.',
      'empty.missing': 'Nu am găsit Claude Code pe acest calculator', 'empty.missing.p': 'Aplicația arată sesiunile Claude Code. Am căutat în dosarul de mai jos și nu există. Dacă îl instalezi, sesiunile apar singure aici.',
      'empty.denied': 'Nu am voie să citesc dosarul', 'empty.denied.p': 'Dosarul există, dar sistemul nu mă lasă să îl deschid.',
      'empty.none': 'Nicio sesiune în ultimele 24 de ore', 'empty.none.p': 'Deschide Claude Code și trimite un mesaj. Sesiunea apare aici în câteva secunde.',
      'empty.reading': 'Citesc sesiunile…', 'empty.lost': 'Nu pot ajunge la calculator', 'empty.lost.p': 'Verifică dacă aplicația este pornită pe calculator.',
      'unreadable': { one: 'O sesiune are un format pe care nu îl cunosc și nu este arătată.', few: '{n} sesiuni au un format pe care nu îl cunosc și nu sunt arătate.', other: '{n} de sesiuni au un format pe care nu îl cunosc și nu sunt arătate.' },
      'key.run': 'Lucrează', 'key.ok': 'Reușit', 'key.warn': 'Te așteaptă', 'key.fail': 'Eroare', 'key.none': 'Nefolosit',
      'help.title': 'Cum se citește arborele',
      'help.1': 'Arborele crește de jos în sus, de la calculatorul tău până la teste. Fiecare nod este un fel de lucru pe care îl face un agent AI.',
      'help.2': 'Un fir subțire este o sesiune care lucrează. Firul se oprește la nodul unde lucrează acum. Este luminos dacă a făcut ceva de curând și se stinge când tace.',
      'help.3': 'Verde înseamnă că ultima acțiune a reușit, roșu că a dat eroare, galben că sesiunea te așteaptă sau a rămas ceva neterminat, gri că nu a fost folosit la cererea curentă.',
      'help.4': 'Apasă pe o sesiune și arborele o arată doar pe ea.',
      'help.trust': 'Ce citește și ce nu', 'help.5': 'Citește doar fișierele pe care Claude Code le ține deja pe calculator. Nu modifică nimic și nu trimite nimic pe internet.',
      'help.6': 'Nu afișează mesajele tale și nici conținutul fișierelor. Vezi doar ce fel de lucru se face, numele fișierului sau al programului, ora și rezultatul.',
      'help.7': 'Dacă ceva nu se poate ști, scrie „nu se știe” sau „estimare”.', 'help.places': 'Dosarul citit',
      'theme.simplu': 'Simplă', 'theme.contrast': 'Contrast mare', 'theme.ie': 'Ie', 'theme.adanc': 'Adânc', 'theme.minte': 'Minte străină', 'theme.ra': 'Lumina lui Ra', 'theme.dincolo': 'Dincolo',
      'crash': 'Aplicația a întâmpinat o eroare, iar ce vezi poate fi vechi. Închide-o și pornește-o din nou. Detalii: {x}',
      'theme.fallback': 'Placa grafică nu poate desena tema aceasta. Folosesc desenul simplu.',
      'u.s': '{n} s', 'u.m': '{n} min', 'u.h': '{n} h', 'u.hm': '{h} h {m} min', 'u.d': { one: 'o zi', few: '{n} zile', other: '{n} de zile' }, 'u.k': '{n} mii', 'u.M': '{n} mil.',
    },
    en: {
      'app.sub': 'What your AI sessions are doing now',
      'badge.live': 'Real data', 'badge.live.tip': 'Read just now from the Claude Code files on this computer. Nothing is changed or sent.',
      'badge.demo': 'EXAMPLE · made-up data', 'badge.demo.tip': 'The sessions on screen do not exist. They are here only to show what the app looks like.',
      'badge.reading': 'Reading…', 'badge.lost': 'No connection', 'badge.lost.tip': 'No new data is coming in. What you see is {t} old.',
      'btn.demo': 'See an example', 'btn.demo.off': 'Back to real data', 'btn.help': 'How to read it', 'btn.close': 'Close', 'btn.all': 'Show all sessions',
      'lbl.theme': 'Theme', 'lbl.lang': 'Language',
      'now': 'Now', 'turn': 'Your turn',
      'now.some': { one: 'One session is working', other: '{n} sessions are working' },
      'now.none': 'No session is working',
      'turn.some': { one: 'One session is waiting for you', other: '{n} sessions are waiting for you' },
      'turn.none': 'Nobody is waiting for you',
      'tab.sessions': 'Sessions', 'tab.journal': 'What happened', 'tab.tree': 'Tree',
      'tree.working': { one: 'The tree shows the session that is working', other: 'The tree adds up the {n} sessions that are working' },
      'tree.waiting': 'Nobody is working. The tree shows the last request of the open sessions',
      'tree.none': 'No open session', 'tree.one': 'The tree shows only: {name}',
      'root': 'This computer',
      'step.0': 'AI sessions found', 'step.1': 'The request', 'step.2': 'Looks things up', 'step.3': 'Reads the project', 'step.4': 'Thinks', 'step.5': 'Edits files', 'step.6': 'Runs commands', 'step.7': 'Tests',
      'tip.0': 'The Claude Code sessions found on this computer.',
      'tip.1': 'The message that started the current work.',
      'tip.2': 'Searches the internet or sends other AI agents to find out more.',
      'tip.3': 'Opens project files and searches in them, without changing them.',
      'tip.4': 'The AI model is preparing its answer or plan. It uses no tool while it does this.',
      'tip.5': 'Writes to the project files: creates and changes them.',
      'tip.6': 'Starts programs in the terminal or uses connected tools (GitHub or a browser, for example).',
      'tip.7': 'Checks that the program works. Only tests recognised by the name of their program appear here; a test hidden in a custom script appears under commands.',
      'leaf.web': 'Internet', 'leaf.helper': 'AI helpers', 'leaf.shell': 'Terminal', 'leaf.connector': 'Connected tools',
      'found.open': { one: 'one open session', other: '{n} open sessions' },
      'found.none': 'no open session', 'found.missing': 'Claude Code is not on this computer', 'found.nolist': 'cannot see which ones are open',
      'req.you': 'sent at {t}', 'req.auto': 'started automatically at {t}', 'req.unknown': 'its beginning cannot be seen', 'req.last': 'the latest at {t}',
      'st.none': 'not needed so far', 'st.none.off': 'not used', 'st.running.think': 'right now', 'st.ok.think': 'done',
      'st.count': { one: 'once', other: '{n} times' }, 'st.atleast': 'at least',
      'st.last': 'latest: {x}', 'st.fail': 'the last attempt ended in an error', 'st.unfinished': 'started, not finished',
      'st.many': { one: 'one session here', other: '{n} sessions here' },
      'errors': { one: 'one error', other: '{n} errors' },
      'files': { one: 'one file changed', other: '{n} files changed' },
      'helpers': { one: 'one AI helper at work', other: '{n} AI helpers at work' },
      'status.working': 'Working', 'status.waiting': 'Waiting for you', 'status.stopped': 'Closed', 'status.unknown': 'Not known',
      'estimate': 'estimate', 'estimate.tip': 'The list of open sessions cannot be checked right now. The status is worked out from the time of the last write.',
      'do.web': 'Searching the internet', 'do.web.t': 'Reading {x}', 'do.helper': 'Sent an AI helper', 'do.read': 'Searching the project', 'do.read.t': 'Reading {x}', 'do.plan': 'Writing its plan', 'do.question': 'Asking you a question',
      'do.edit': 'Editing a file', 'do.edit.t': 'Editing {x}', 'do.shell': 'Running a command', 'do.shell.t': 'Running {x}', 'do.connector': 'Using a tool', 'do.connector.t': 'Using {x}', 'do.other': 'Using a tool', 'do.other.t': 'Using {x}',
      'do.test': 'Testing', 'do.test.t': 'Testing with {x}', 'do.think': 'Thinking', 'do.for': '{a}, for {t}', 'do.more': '{a}, and {n} more at once',
      'why.long': 'This is taking long. It may be waiting for your approval.',
      'why.finished': 'Finished. Waiting for your next message.', 'why.question': 'It asked you a question.', 'why.approval': 'It needs your approval.', 'why.interrupted': 'Stopped halfway. Waiting for a new message.', 'why.new': 'Open, with no request yet.',
      'why.closed': 'Its window was closed.', 'why.quiet': 'It stopped writing.', 'why.unchecked': 'I cannot check whether it still runs.', 'why.unreported': 'Claude Code does not say what it is doing.', 'why.empty': 'No activity yet.', 'why.stopped.finished': 'It finished its last request.',
      'ago': '{t} ago', 'untitled': 'Untitled session',
      'more.closed': { one: 'One more session closed in the last 24 hours', other: '{n} more sessions closed in the last 24 hours' }, 'less.closed': 'Hide closed sessions',
      'd.folder': 'Folder', 'd.branch': 'Git branch', 'd.model': 'AI model', 'd.start': 'Request started', 'd.length': 'Duration', 'd.written': 'Tokens written', 'd.read': 'Tokens read', 'd.cached': 'Tokens reread from memory',
      'd.tokens.tip': 'Tokens are the pieces of text an AI model works with. A word is about one to three of them. The number is for the current request only.',
      'result.ok': 'worked', 'result.fail': 'error', 'result.open': 'in progress', 'journal.none': 'Nothing has happened yet.',
      'empty.missing': 'Claude Code was not found on this computer', 'empty.missing.p': 'This app shows Claude Code sessions. I looked in the folder below and it does not exist. Once you install it, sessions appear here on their own.',
      'empty.denied': 'I am not allowed to read the folder', 'empty.denied.p': 'The folder exists, but the system does not let me open it.',
      'empty.none': 'No session in the last 24 hours', 'empty.none.p': 'Open Claude Code and send a message. The session appears here in a few seconds.',
      'empty.reading': 'Reading the sessions…', 'empty.lost': 'I cannot reach the computer', 'empty.lost.p': 'Check that the app is running on the computer.',
      'unreadable': { one: 'One session has a format I do not know, so it is not shown.', other: '{n} sessions have a format I do not know, so they are not shown.' },
      'key.run': 'Working', 'key.ok': 'Worked', 'key.warn': 'Waiting for you', 'key.fail': 'Error', 'key.none': 'Not used',
      'help.title': 'How to read the tree',
      'help.1': 'The tree grows upwards, from your computer to the tests. Each knot is one kind of work an AI agent does.',
      'help.2': 'A thin thread is one session at work. It ends at the knot where the session is working now. It is bright when something happened recently and fades while it is quiet.',
      'help.3': 'Green means the last action worked, red that it ended in an error, yellow that the session is waiting for you or something was left unfinished, grey that it was not used for the current request.',
      'help.4': 'Click a session and the tree shows only that one.',
      'help.trust': 'What it reads and what it does not', 'help.5': 'It reads only the files Claude Code already keeps on your computer. It changes nothing and sends nothing to the internet.',
      'help.6': 'It never shows your messages or the contents of your files. You see only the kind of work, the name of the file or program, the time and the result.',
      'help.7': 'When something cannot be known, it says “not known” or “estimate”.', 'help.places': 'The folder it reads',
      'theme.simplu': 'Plain', 'theme.contrast': 'High contrast', 'theme.ie': 'Embroidery', 'theme.adanc': 'Deep sea', 'theme.minte': 'Alien mind', 'theme.ra': 'Light of Ra', 'theme.dincolo': 'Beyond',
      'crash': 'The app hit an error and what you see may be old. Close it and start it again. Details: {x}',
      'theme.fallback': 'The graphics card cannot draw this theme. Using the plain drawing.',
      'u.s': '{n} s', 'u.m': '{n} min', 'u.h': '{n} h', 'u.hm': '{h} h {m} min', 'u.d': { one: 'one day', other: '{n} days' }, 'u.k': '{n}k', 'u.M': '{n}M',
    },
  };

  const LANGS = Object.keys(TEXT), rules = {};
  let lang = 'en';
  const pick = (code) => (/^ro\b/i.test(String(code || '')) ? 'ro' : 'en');
  function set(code) { lang = TEXT[code] ? code : 'en'; }
  function T(key, v) {
    let s = TEXT[lang][key];
    if (s === undefined) throw new Error('missing text: ' + key + ' (' + lang + ')');
    if (typeof s === 'object') { const r = rules[lang] || (rules[lang] = new Intl.PluralRules(lang)); s = s[r.select(v.n)] || s.other; }
    return v ? s.replace(/\{(\w+)\}/g, (m, k) => (v[k] === undefined ? m : v[k])) : s;
  }
  const num = (n, digits) => new Intl.NumberFormat(lang === 'ro' ? 'ro-RO' : 'en-GB', { maximumFractionDigits: digits || 0 }).format(n);
  function big(n) { return n >= 1e6 ? T('u.M', { n: num(n / 1e6, 1) }) : n >= 1e4 ? T('u.k', { n: num(n / 1e3, 0) }) : num(n); }
  function span(ms) {
    const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60);
    if (s < 60) return T('u.s', { n: s });
    if (h < 1) return T('u.m', { n: m });
    if (h < 24) return m % 60 ? T('u.hm', { h, m: m % 60 }) : T('u.h', { n: h });
    return T('u.d', { n: Math.floor(h / 24) });
  }
  const clock = (at, sec) => new Date(at).toLocaleTimeString(lang === 'ro' ? 'ro-RO' : 'en-GB', sec ? { hour: '2-digit', minute: '2-digit', second: '2-digit' } : { hour: '2-digit', minute: '2-digit' });

  return { TEXT, LANGS, T, set, pick, num, big, span, clock, get lang() { return lang; } };
}));
