import { defineTexts } from '../i18n/texts.js';

export const GROWING_TEXTS = defineTexts('growing lists', {
  newestFirst: 'Newest first', andMore: 'and {count} more', ownPlace: 'everyone sees their own place on their phone', plusMore: '+{count} more',
  findPlayer: 'Find a player', whichPlayers: 'Which players', allPlayers: 'All {count}', reconnecting: 'Reconnecting {count}', noMatch: 'No player matches “{query}”.',
}, {
  nl: { newestFirst: 'Nieuwste eerst', andMore: 'en nog {count}', ownPlace: 'iedereen ziet zijn eigen plek op zijn telefoon', plusMore: '+{count} meer',
    findPlayer: 'Zoek een speler', whichPlayers: 'Welke spelers', allPlayers: 'Alle {count}', reconnecting: 'Maakt opnieuw verbinding {count}', noMatch: 'Geen speler gevonden voor “{query}”.' },
  de: { newestFirst: 'Neueste zuerst', andMore: 'und {count} weitere', ownPlace: 'alle sehen ihren eigenen Platz auf dem Handy', plusMore: '+{count} weitere',
    findPlayer: 'Spieler suchen', whichPlayers: 'Welche Spieler', allPlayers: 'Alle {count}', reconnecting: 'Verbindet sich neu {count}', noMatch: 'Kein Spieler passt zu „{query}“.' },
  ro: { newestFirst: 'Cei mai noi primii', andMore: 'și încă {count}', ownPlace: 'fiecare își vede locul pe telefon', plusMore: '+{count} în plus',
    findPlayer: 'Caută un jucător', whichPlayers: 'Ce jucători', allPlayers: 'Toți {count}', reconnecting: 'Se reconectează {count}', noMatch: 'Niciun jucător pentru „{query}”.' },
});
