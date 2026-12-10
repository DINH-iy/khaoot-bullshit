import { defineTexts } from '../../i18n/texts.js';

export const BRICK_TEXTS = defineTexts('brick rally', {
  solo: 'Play Brick Rally solo', map: 'Map', steps: 'Steps', circuit: 'Circuit', cascade: 'Cascade', oudje: 'oudje', custom: 'Custom map',
  mapCount: '{bricks} bricks · {tough} tough', edit: 'Edit map', apply: 'Apply map', cancel: 'Cancel', clear: 'Empty', blank: 'Blank map', brick: 'Brick', strong: 'Tough brick', brush: 'Paint with',
  hitsToBreak: 'Hits to break', hits: '{hits} hits', strongHits: 'Tough brick ({hits} hits)',
  split: 'Split ball', wide: 'Wide paddle',
  paintHint: 'Drag across the grid to paint. With a keyboard, use the arrow keys and press Space.',
  cell: 'Row {row}, column {column}: {tile}', empty: 'Add at least one brick.', play: 'Start', restart: 'Restart', close: 'Close',
  board: 'Brick Rally board. Use Left and Right to move the paddle.', controls: 'Drag to move the paddle, or use the arrow keys.',
  remaining: 'Bricks left: {count}', cleared: 'Cleared in {time} s', expired: 'Time’s up', submit: 'Submit time',
  lives: 'Lives', unlimited: 'Unlimited', timer: 'Timer', seconds: '{seconds} s', timeLeft: '{seconds} s left', livesLeft: 'Lives left: {count}', outOfLives: 'Out of lives',
  // The map editor in the board's layout (Ed_brick), English only for now.
  fewerHits: 'One hit fewer', moreHits: 'One hit more', startFrom: 'Start from', counts: '{bricks} bricks · {tough} tough',
}, {
  nl: {
    solo: 'Speel Brick Rally alleen', map: 'Kaart', steps: 'Trappen', circuit: 'Circuit', cascade: 'Waterval', oudje: 'oudje', custom: 'Eigen kaart',
    mapCount: '{bricks} bricks · {tough} tough', edit: 'Kaart bewerken', apply: 'Kaart toepassen', cancel: 'Annuleren', clear: 'Leeg', blank: 'Lege kaart', brick: 'Steen', strong: 'Stevige steen', brush: 'Teken met',
    hitsToBreak: 'Treffers om te breken', hits: '{hits} treffers', strongHits: 'Stevige steen ({hits} treffers)',
    split: 'Splitsbal', wide: 'Brede balk',
    paintHint: 'Sleep over het raster om te tekenen. Gebruik de pijltjestoetsen en de spatiebalk met het toetsenbord.',
    cell: 'Rij {row}, kolom {column}: {tile}', empty: 'Plaats minstens één steen.', play: 'Start', restart: 'Opnieuw', close: 'Sluiten',
    board: 'Brick Rally-speelveld. Gebruik links en rechts om de balk te bewegen.', controls: 'Sleep om de balk te bewegen of gebruik de pijltjestoetsen.',
    remaining: 'Stenen over: {count}', cleared: 'Klaar in {time} s', expired: 'Tijd voorbij', submit: 'Tijd versturen',
    lives: 'Levens', unlimited: 'Onbeperkt', timer: 'Timer', seconds: '{seconds} s', timeLeft: 'Nog {seconds} s', livesLeft: 'Levens over: {count}', outOfLives: 'Geen levens meer',
    // English until the language pass.
    fewerHits: 'One hit fewer', moreHits: 'One hit more', startFrom: 'Start from', counts: '{bricks} bricks · {tough} tough',
  },
  de: {
    solo: 'Brick Rally allein spielen', map: 'Karte', steps: 'Stufen', circuit: 'Rundkurs', cascade: 'Kaskade', oudje: 'oudje', custom: 'Eigene Karte',
    mapCount: '{bricks} bricks · {tough} tough', edit: 'Karte bearbeiten', apply: 'Karte übernehmen', cancel: 'Abbrechen', clear: 'Leer', blank: 'Leere Karte', brick: 'Stein', strong: 'Stabiler Stein', brush: 'Malen mit',
    hitsToBreak: 'Treffer zum Zerstören', hits: '{hits} Treffer', strongHits: 'Stabiler Stein ({hits} Treffer)',
    split: 'Ball teilen', wide: 'Breiter Schläger',
    paintHint: 'Zum Malen über das Raster ziehen. Mit der Tastatur die Pfeiltasten und die Leertaste verwenden.',
    cell: 'Zeile {row}, Spalte {column}: {tile}', empty: 'Platziere mindestens einen Stein.', play: 'Start', restart: 'Neustart', close: 'Schließen',
    board: 'Brick Rally-Spielfeld. Bewege den Schläger mit Links und Rechts.', controls: 'Ziehe den Schläger oder benutze die Pfeiltasten.',
    remaining: 'Übrige Steine: {count}', cleared: 'Geschafft in {time} s', expired: 'Zeit abgelaufen', submit: 'Zeit senden',
    lives: 'Leben', unlimited: 'Unbegrenzt', timer: 'Zeitlimit', seconds: '{seconds} s', timeLeft: 'Noch {seconds} s', livesLeft: 'Übrige Leben: {count}', outOfLives: 'Keine Leben mehr',
    // English until the language pass.
    fewerHits: 'One hit fewer', moreHits: 'One hit more', startFrom: 'Start from', counts: '{bricks} bricks · {tough} tough',
  },
  ro: {
    solo: 'Joacă Brick Rally singur', map: 'Hartă', steps: 'Trepte', circuit: 'Circuit', cascade: 'Cascadă', oudje: 'oudje', custom: 'Hartă proprie',
    mapCount: '{bricks} bricks · {tough} tough', edit: 'Editează harta', apply: 'Aplică harta', cancel: 'Anulează', clear: 'Gol', blank: 'Hartă goală', brick: 'Cărămidă', strong: 'Cărămidă rezistentă', brush: 'Desenează cu',
    hitsToBreak: 'Lovituri pentru spargere', hits: '{hits} lovituri', strongHits: 'Cărămidă rezistentă ({hits} lovituri)',
    split: 'Minge dublă', wide: 'Paletă lată',
    paintHint: 'Trage pe grilă pentru a desena. Cu tastatura, folosește săgețile și bara de spațiu.',
    cell: 'Rândul {row}, coloana {column}: {tile}', empty: 'Adaugă cel puțin o cărămidă.', play: 'Start', restart: 'Repornește', close: 'Închide',
    board: 'Terenul Brick Rally. Folosește săgețile stânga și dreapta pentru a muta paleta.', controls: 'Trage paleta sau folosește tastele cu săgeți.',
    remaining: 'Cărămizi rămase: {count}', cleared: 'Terminat în {time} s', expired: 'Timpul a expirat', submit: 'Trimite timpul',
    lives: 'Vieți', unlimited: 'Nelimitat', timer: 'Cronometru', seconds: '{seconds} s', timeLeft: 'Mai sunt {seconds} s', livesLeft: 'Vieți rămase: {count}', outOfLives: 'Nu mai ai vieți',
    // English until the language pass.
    fewerHits: 'One hit fewer', moreHits: 'One hit more', startFrom: 'Start from', counts: '{bricks} bricks · {tough} tough',
  },
});
