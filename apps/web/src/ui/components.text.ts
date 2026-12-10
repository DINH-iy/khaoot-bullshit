import { defineTexts } from '../i18n/texts.js';

export const UI_TEXTS = defineTexts('ui components', {
  close: 'Close', less: 'Less', more: 'More', moreActions: 'More actions', working: 'Working…',
  people: '{count} people', morePeople: 'and {count} more', undo: 'Undo', dismiss: 'Close message', lockedBy: 'Set by: {who}', copied: 'Copied', copyFailed: 'Could not copy', closeSheet: 'Drag down to close',
  stillLoading: 'Still loading… a slow connection, hang on',
}, {
  nl: { close: 'Sluiten', less: 'Minder', more: 'Meer', moreActions: 'Meer acties', working: 'Bezig…',
    people: '{count} mensen', morePeople: 'en nog {count}', undo: 'Ongedaan maken', dismiss: 'Melding sluiten', lockedBy: 'Ingesteld door: {who}', copied: 'Gekopieerd', copyFailed: 'Kopiëren lukte niet', closeSheet: 'Sleep omlaag om te sluiten', stillLoading: 'Still loading… a slow connection, hang on' },
  de: { close: 'Schließen', less: 'Weniger', more: 'Mehr', moreActions: 'Weitere Aktionen', working: 'Wird ausgeführt…',
    people: '{count} Personen', morePeople: 'und {count} weitere', undo: 'Rückgängig', dismiss: 'Meldung schließen', lockedBy: 'Festgelegt von: {who}', copied: 'Kopiert', copyFailed: 'Kopieren fehlgeschlagen', closeSheet: 'Nach unten ziehen zum Schließen', stillLoading: 'Still loading… a slow connection, hang on' },
  ro: { close: 'Închide', less: 'Mai puțin', more: 'Mai mult', moreActions: 'Mai multe acțiuni', working: 'Se lucrează…',
    people: '{count} persoane', morePeople: 'și încă {count}', undo: 'Anulează', dismiss: 'Închide mesajul', lockedBy: 'Setat de: {who}', copied: 'Copiat', copyFailed: 'Nu s-a putut copia', closeSheet: 'Trage în jos pentru a închide', stillLoading: 'Still loading… a slow connection, hang on' },
});
