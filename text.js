// Every word the player sees, in English and Czech. Names of cards and attacks stay as printed on the card.
// Czech: only present tense and no declined names, so it is right for any creature.
const acc = ['bezbarvou energii', 'trávu', 'oheň', 'vodu', 'elektřinu', 'psychickou energii', 'bojovou energii', 'temnotu', 'kov', 'víly', 'draky'];
const dat = ['bezbarvé energii', 'trávě', 'ohni', 'vodě', 'elektřině', 'psychické energii', 'bojové energii', 'temnotě', 'kovu', 'vílám', 'drakům'];
const type = ['Colorless', 'Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon'];
const energie = n => `${n} ${n === 1 ? 'energii' : n < 5 ? 'energie' : 'energií'}`;

export const WORDS = {
  en: {
    voice: 'en-US',
    // choosing
    duel: 'One on one', teams: 'Teams', kind: 'Kind of battle', battle: 'Battle!', startOver: 'Start over', bringBack: 'Get cards back',
    card: ['First card', 'Second card'], team: ['First team', 'Second team'], theTeam: ['The first team', 'The second team'], whole: 'Fit the whole card in the picture.',
    takePhoto: 'Take a photo', again: 'Try again', gallery: 'From gallery', byName: 'Find by name', newPhoto: 'New photo', wrongCard: 'Wrong card?', addCard: 'Add a card',
    looking: 'Looking…', reading: 'Finding your card.', loading: 'Loading the cards. The first time takes a little longer.',
    upTo: n => `Up to ${n} cards. The first card starts.`, count: (k, n) => `${k} of ${n} cards. The first card starts.`, full: 'The team is full.', change: n => `Change ${n}`,
    twin: (i, n) => `${i ? 'Second' : 'First'} ${n}`,
    notLoaded: 'Something did not load. Check the internet and open the page again.',
    badPhoto: ['That photo did not work', 'Please take it again.'], noCard: ["I can't see a card", 'Lay the card flat, move closer and keep all four corners in the picture.'],
    back: ["That's the back of the card", 'Turn it over and try again.'], helper: "This card can't battle, it only helps. Pick a card with HP in the top corner.",
    // camera
    camera: 'Camera', shoot: 'Take the photo', cancel: 'Cancel', shut: 'Close', sound: 'Sound',
    hint: ['Put the card in the frame', 'Move back a little', 'Move closer', 'Press the button!'], camLoading: 'Loading the cards…', gotIt: 'Got it!', camNoCard: "I can't see a card. Try again", camBad: 'That did not work. Try again',
    noCamera: ["The camera won't open", 'Use the button below instead.'],
    // picking by hand
    which: 'Which card is it?', unsure: "I'm not sure. Is it one of these?", typeName: 'Type the name on the card', cardName: 'Card name', drop: 'Take this card off the team',
    hp: n => `${n} HP`, noAttacks: 'No attacks', notFound: 'No card with that name. Check the spelling.', typeTop: 'Type the name from the top of the card.',
    // battle
    log: 'Battle log', logShort: 'Log', skip: 'Skip', heads: 'Heads', tails: 'Tails', weakness: 'Weakness', resistance: 'Resistance', retreat: 'Retreat cost',
    first: n => `${n} goes first`, ko: n => `${n} is knocked out!`, stepsIn: n => `${n} steps in!`, swaps: (a, b) => `${a} steps back, ${b} steps in!`,
    wait: { first: () => 'No attack on the first turn', par: n => `${n} can't move`, slp: n => `${n} is asleep`, stun: n => `${n} can't attack now`, rest: n => `${n} has to rest`, charge: n => `${n} needs more energy`, none: n => `${n} has no attack that works` },
    hitsSelf: n => `${n} hits itself!`, misses: n => `${n} misses!`, wakes: n => `${n} wakes up!`, blocksAll: n => `${n} blocks it all!`, nothing: a => `${a}: nothing happens this time`,
    weakHit: 'Weakness!', resistHit: 'Resisted', sturdyHit: 'Still standing!',
    chip: { par: "Can't move", slp: 'Asleep', cnf: 'Confused', psn: 'Poisoned', brn: 'Burned', stun: "Can't attack" },
    gets: { par: n => `${n} can't move!`, slp: n => `${n} falls asleep!`, cnf: n => `${n} is confused!`, psn: n => `${n} is poisoned!`, brn: n => `${n} is burned!`, stun: n => `${n} can't attack next turn!` },
    heals: n => `${n} heals`, recoil: n => `${n} is hurt by its own attack`, bench: 'The attack hits the waiting cards too!', thorns: n => `${n} hurts the attacker!`, guard: n => `${n} gets ready to block`, drain: n => `${n} loses energy`, smoke: n => `${n} may miss next time`,
    // result
    timeUp: "Time's up!", wins: n => `${n} wins!`, draw: "It's a draw!", why: 'Why?', whyClose: 'Why so close?', lucky: n => `Lucky win this time! ${n} usually wins`,
    nobody: 'Neither side could knock the other out.', moreLeft: n => `Time ran out. ${n} had more health left.`, together: 'Both were knocked out at the same time.',
    even: big => `These two ${big ? 'teams' : 'cards'} are about equally strong.`, starterWins: 'Whoever goes first usually wins.', secondWins: 'Whoever goes second usually wins.', luck: 'It comes down to luck.',
    health: 'Health', usual: 'Usual damage', toWin: 'Hits to win', never: 'never', hundred: 'Wins in 100 battles', draws: 'Draws', rematch: 'Rematch', newCards: 'New cards', read: 'Read it to me',
    // reasons
    weak: (l, w, t, x) => `${l} is weak to ${type[t]}, so ${w} does ${x ? x + ' more damage' : 'double damage'}.`,
    resist: (w, l, t, n) => `${w} resists ${type[t]}, so hits from ${l} do ${n} less damage.`,
    harmless: (l, w) => `${l} has no attack that can hurt ${w}.`,
    tougher: (w, a, b) => `${w} has more health: ${a} HP against ${b} HP.`, stronger: (w, a, b) => `${w} has the stronger attack: ${a} damage against ${b}.`,
    faster: (w, l, a, b) => `${w} is quicker: it ${a ? `needs ${a} energy to attack` : 'can attack without energy'}, ${l} needs ${b}.`,
    close: 'The cards are almost equally strong. It helps to go first and to be lucky.',
    star: (n, d) => `${n} is the star: it does about ${d} damage in each battle.`, edge: (t, n) => `${t} has more cards that are strong against the other team, like ${n}.`,
    teamTougher: (t, a, b) => `${t} has more health: ${a} HP in total against ${b} HP.`, moreCards: t => `${t} has more cards.`,
  },
  cs: {
    voice: 'cs-CZ',
    duel: '1 na 1', teams: 'Týmy', kind: 'Druh boje', battle: 'Do boje!', startOver: 'Začít znovu', bringBack: 'Vrátit karty',
    card: ['První karta', 'Druhá karta'], team: ['První tým', 'Druhý tým'], theTeam: ['První tým', 'Druhý tým'], whole: 'Na fotce musí být celá karta.',
    takePhoto: 'Vyfotit', again: 'Zkusit znovu', gallery: 'Z galerie', byName: 'Najít podle jména', newPhoto: 'Nová fotka', wrongCard: 'Nesedí karta?', addCard: 'Přidat kartu',
    looking: 'Hledám…', reading: 'Zjišťuju, která karta to je.', loading: 'Načítám karty. Poprvé to trvá trochu déle.',
    upTo: n => `Až ${n} karet. Začíná první karta.`, count: (k, n) => `${k} z ${n} karet. Začíná první karta.`, full: 'Tým je plný.', change: n => `Změnit: ${n}`,
    twin: (i, n) => `${n} č. ${i + 1}`,
    notLoaded: 'Něco se nenačetlo. Zkontroluj internet a otevři stránku znovu.',
    badPhoto: ['Fotka se nepovedla', 'Vyfoť kartu znovu.'], noCard: ['Nevidím kartu', 'Polož ji na stůl a dej mobil blíž. Musí být vidět všechny čtyři rohy.'],
    back: ['To je zadní strana', 'Otoč kartu a zkus to znovu.'], helper: 'Tahle karta nebojuje, jen pomáhá. Vyber kartu, která má nahoře v rohu HP.',
    camera: 'Kamera', shoot: 'Vyfotit', cancel: 'Zrušit', shut: 'Zavřít', sound: 'Zvuk',
    hint: ['Dej kartu do rámečku', 'Dej mobil trochu dál', 'Dej mobil blíž', 'Zmáčkni tlačítko!'], camLoading: 'Načítám karty…', gotIt: 'Mám ji!', camNoCard: 'Nevidím kartu. Zkus to znovu', camBad: 'Nepovedlo se to. Zkus to znovu',
    noCamera: ['Kamera nejde otevřít', 'Použij tlačítko tady dole.'],
    which: 'Která karta to je?', unsure: 'Nevím to jistě. Je to některá z těchhle?', typeName: 'Napiš jméno z karty', cardName: 'Jméno karty', drop: 'Vyřadit kartu z týmu',
    hp: n => `${n} HP`, noAttacks: 'Žádné útoky', notFound: 'Kartu s tímhle jménem neznám. Zkontroluj, jestli je napsané správně.', typeTop: 'Napiš jméno, které je nahoře na kartě.',
    log: 'Průběh boje', logShort: 'Průběh', skip: 'Přeskočit', heads: 'Panna', tails: 'Orel', weakness: 'Slabina', resistance: 'Odolnost', retreat: 'Cena ústupu',
    first: n => `${n} začíná`, ko: n => `${n} je ze hry!`, stepsIn: n => `${n} jde do boje!`, swaps: (a, b) => `${a} ustupuje, ${b} jde do boje!`,
    wait: { first: () => 'V prvním tahu se neútočí', par: n => `${n} se nemůže hýbat`, slp: n => `${n} spí`, stun: n => `${n} teď nemůže útočit`, rest: n => `${n} musí odpočívat`, charge: n => `${n} potřebuje víc energie`, none: n => `${n} nemá útok, který by zabral` },
    hitsSelf: n => `${n} útočí na sebe!`, misses: n => `${n} útočí, ale vedle!`, wakes: n => `${n} se probouzí!`, blocksAll: n => `${n} odráží celý útok!`, nothing: a => `${a}: tentokrát se nic nestane`,
    weakHit: 'Slabina!', resistHit: 'Odolnost', sturdyHit: 'Pořád stojí!',
    chip: { par: 'Nehýbe se', slp: 'Spí', cnf: 'Zmatek', psn: 'Má v sobě jed', brn: 'Hoří', stun: 'Neútočí' },
    gets: { par: n => `${n} se nemůže hýbat!`, slp: n => `${n} usíná!`, cnf: n => `${n} má v hlavě zmatek!`, psn: n => `${n} má v sobě jed!`, brn: n => `${n} hoří!`, stun: n => `${n} v příštím tahu neútočí!` },
    heals: n => `${n} se léčí`, recoil: n => `${n} se zraňuje vlastním útokem`, bench: 'Útok zasahuje i čekající karty!', thorns: n => `${n} zraňuje útočníka!`, guard: n => `${n} se chystá bránit`, drain: n => `${n} ztrácí energii`, smoke: n => `${n} se příště možná netrefí`,
    timeUp: 'Čas vypršel!', wins: n => `${n} vyhrává!`, draw: 'Remíza!', why: 'Proč?', whyClose: 'Proč tak těsně?', lucky: n => `Šťastná výhra! Jindy častěji vyhrává ${n}`,
    nobody: 'Nikdo nedokázal soupeře porazit.', moreLeft: n => `Čas vypršel. ${n} má na konci víc zdraví.`, together: 'Oba soupeři vypadli ze hry zároveň.',
    even: big => big ? 'Tyhle dva týmy jsou skoro stejně silné.' : 'Tyhle dvě karty jsou skoro stejně silné.', starterWins: 'Většinou vyhrává ten, kdo začíná.', secondWins: 'Většinou vyhrává ten, kdo je na tahu druhý.', luck: 'Rozhoduje štěstí.',
    health: 'Zdraví', usual: 'Běžný zásah', toWin: 'Zásahů k výhře', never: 'nikdy', hundred: 'Výhry ve 100 bojích', draws: 'Remízy', rematch: 'Odveta', newCards: 'Nové karty', read: 'Přečti mi to',
    weak: (l, w, t, x) => `${l} má slabinu na ${acc[t]}, a tak ${w} ubírá ${x ? 'o ' + x + ' HP víc' : 'dvakrát tolik HP'}.`,
    resist: (w, l, t, n) => `${w} má odolnost proti ${dat[t]}, a tak ${l} ubírá o ${n} HP méně.`,
    harmless: (l, w) => `${l} nemá žádný útok, který by tady zabral. ${w} se nemá čeho bát.`,
    tougher: (w, a, b) => `${w} má víc zdraví: ${a} HP proti ${b} HP.`, stronger: (w, a, b) => `${w} má silnější útok: ${a} proti ${b}.`,
    faster: (w, l, a, b) => `${w} je rychlejší: ${a ? `na útok stačí ${a === 1 ? '1 energie' : energie(a)}` : 'útočí bez energie'}, ${l} potřebuje ${energie(b)}.`,
    close: 'Karty jsou skoro stejně silné. Pomůže začínat a mít štěstí.',
    star: (n, d) => `Hvězda týmu je ${n}: v každém boji ubere asi ${d} HP.`, edge: (t, n) => `${t} má víc karet, které jsou silné proti soupeři. Třeba ${n}.`,
    teamTougher: (t, a, b) => `${t} má víc zdraví: celkem ${a} HP proti ${b} HP.`, moreCards: t => `${t} má víc karet.`,
  },
};

const page = typeof document !== 'undefined'; let saved = null; try { saved = page && localStorage.getItem('lang'); } catch { }
export let lang = saved in WORDS ? saved : page && /^(cs|sk)/i.test(navigator.language) ? 'cs' : 'en', t = WORDS[lang];
/** switches the words and fills in the fixed parts of the page: data-t = text, data-a = label for screen readers, data-p = placeholder */
export function setLang(l, keep = true) {
  lang = l; t = WORDS[l]; if (!page) return; if (keep) try { localStorage.setItem('lang', l); } catch { }
  document.documentElement.lang = l;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t[e.dataset.t]; });
  document.querySelectorAll('[data-a]').forEach(e => { const [k, i] = e.dataset.a.split('.'); e.setAttribute('aria-label', i ? t[k][i] : t[k]); });
  document.querySelectorAll('[data-p]').forEach(e => { e.placeholder = t[e.dataset.p]; });
}
