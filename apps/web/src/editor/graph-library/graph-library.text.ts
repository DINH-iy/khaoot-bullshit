import { defineTexts } from '../../i18n/texts.js';

export const GRAPH_LIBRARY_TEXTS = defineTexts('graph library', {
  title: 'Graph library', search: 'Search graphs', loading: 'Loading graphs…', empty: 'No graphs added yet.', noMatches: 'No matching graphs.',
  unnamed: 'Draw the Graph', viewing: 'View only', edit: 'Edit graph', close: 'Close', back: 'Back to graphs',
  save: 'Save graph', saving: 'Saving…', updated: 'Graph updated.', imported: 'Graphs added to the library.', failed: 'Could not load graphs. Try again.',
  editFailed: 'Could not open this graph. It may have been removed.', saveFailed: 'Could not save this graph. Try again.',
  conflict: 'The source game changed. Go back and reopen the graph before editing again.', retry: 'Try again',
  question: 'Graph question', previewNamed: 'Preview {name}', previewGraph: 'Preview graph', editNamed: 'Edit {name}', deleteNamed: 'Delete {name}', cancel: 'Cancel',
  deleteTitle: 'Delete graph', deleting: 'Deleting…', deleted: 'Graph deleted.', deleteFailed: 'Could not delete this graph. Try again.',
  deleteStored: 'Remove this graph from the library? Scenes already using a copy keep their data.',
  deleteScene: 'Remove the custom data from this scene? The scene will use the built-in sample graph.',
  page: 'Page {page} of {total}',
  // The library in two panes (board GraphLibrary), English only for now.
  all: 'All', thisGame: 'This game', otherGames: 'Other games', newGraph: 'New graph', editThis: 'Edit this graph', deleteThis: 'Delete', previewThis: 'Preview', inUse: 'In use', count: '{shown} of {total} graphs', pick: 'Choose a graph on the left to see it here.', stored: 'In the library', cutoffHint: 'Players draw the part after the line. Changing a graph changes it in every scene that uses it.',
}, {
  nl: {
    title: 'Grafiekbibliotheek', search: 'Zoek grafieken', loading: 'Grafieken laden…', empty: 'Nog geen grafieken toegevoegd.', noMatches: 'Geen passende grafieken.',
    unnamed: 'Teken de grafiek', viewing: 'Alleen bekijken', edit: 'Grafiek bewerken', close: 'Sluiten', back: 'Terug naar grafieken',
    save: 'Grafiek opslaan', saving: 'Opslaan…', updated: 'Grafiek bijgewerkt.', imported: 'Grafieken toegevoegd aan de bibliotheek.', failed: 'Grafieken konden niet worden geladen. Probeer opnieuw.',
    editFailed: 'Deze grafiek kon niet worden geopend. Mogelijk is hij verwijderd.', saveFailed: 'Deze grafiek kon niet worden opgeslagen. Probeer opnieuw.',
    conflict: 'Het bronspel is gewijzigd. Ga terug en open de grafiek opnieuw om verder te bewerken.', retry: 'Opnieuw proberen',
    question: 'Grafiekvraag', previewNamed: 'Bekijk {name}', previewGraph: 'Grafiek bekijken', editNamed: 'Bewerk {name}', deleteNamed: 'Verwijder {name}', cancel: 'Annuleren',
    deleteTitle: 'Grafiek verwijderen', deleting: 'Wordt verwijderd…', deleted: 'Grafiek verwijderd.', deleteFailed: 'De grafiek kon niet worden verwijderd. Probeer opnieuw.',
    deleteStored: 'Deze grafiek uit de bibliotheek verwijderen? Scènes met een kopie behouden hun gegevens.',
    deleteScene: 'De eigen gegevens uit deze scène verwijderen? De scène gebruikt dan de ingebouwde voorbeeldgrafiek.',
    page: 'Pagina {page} van {total}',
    // English until the language pass.
    all: 'All', thisGame: 'This game', otherGames: 'Other games', newGraph: 'New graph', editThis: 'Edit this graph', deleteThis: 'Delete', previewThis: 'Preview', inUse: 'In use', count: '{shown} of {total} graphs', pick: 'Choose a graph on the left to see it here.', stored: 'In the library', cutoffHint: 'Players draw the part after the line. Changing a graph changes it in every scene that uses it.',
  },
  de: {
    title: 'Diagrammbibliothek', search: 'Diagramme suchen', loading: 'Diagramme werden geladen…', empty: 'Noch keine Diagramme hinzugefügt.', noMatches: 'Keine passenden Diagramme.',
    unnamed: 'Zeichne das Diagramm', viewing: 'Nur ansehen', edit: 'Diagramm bearbeiten', close: 'Schließen', back: 'Zurück zu den Diagrammen',
    save: 'Diagramm speichern', saving: 'Wird gespeichert…', updated: 'Diagramm aktualisiert.', imported: 'Diagramme zur Bibliothek hinzugefügt.', failed: 'Diagramme konnten nicht geladen werden. Versuche es erneut.',
    editFailed: 'Das Diagramm konnte nicht geöffnet werden. Es wurde möglicherweise entfernt.', saveFailed: 'Das Diagramm konnte nicht gespeichert werden. Versuche es erneut.',
    conflict: 'Das ursprüngliche Spiel wurde geändert. Gehe zurück und öffne das Diagramm erneut.', retry: 'Erneut versuchen',
    question: 'Diagrammfrage', previewNamed: 'Vorschau für {name}', previewGraph: 'Diagrammvorschau', editNamed: '{name} bearbeiten', deleteNamed: '{name} löschen', cancel: 'Abbrechen',
    deleteTitle: 'Diagramm löschen', deleting: 'Wird gelöscht…', deleted: 'Diagramm gelöscht.', deleteFailed: 'Das Diagramm konnte nicht gelöscht werden. Versuche es erneut.',
    deleteStored: 'Dieses Diagramm aus der Bibliothek entfernen? Szenen mit einer Kopie behalten ihre Daten.',
    deleteScene: 'Eigene Daten aus dieser Szene entfernen? Die Szene verwendet dann das eingebaute Beispieldiagramm.',
    page: 'Seite {page} von {total}',
    // English until the language pass.
    all: 'All', thisGame: 'This game', otherGames: 'Other games', newGraph: 'New graph', editThis: 'Edit this graph', deleteThis: 'Delete', previewThis: 'Preview', inUse: 'In use', count: '{shown} of {total} graphs', pick: 'Choose a graph on the left to see it here.', stored: 'In the library', cutoffHint: 'Players draw the part after the line. Changing a graph changes it in every scene that uses it.',
  },
  ro: {
    title: 'Biblioteca de grafice', search: 'Caută grafice', loading: 'Se încarcă graficele…', empty: 'Nu ai adăugat încă grafice.', noMatches: 'Niciun grafic găsit.',
    unnamed: 'Desenează graficul', viewing: 'Doar vizualizare', edit: 'Editează graficul', close: 'Închide', back: 'Înapoi la grafice',
    save: 'Salvează graficul', saving: 'Se salvează…', updated: 'Grafic actualizat.', imported: 'Grafice adăugate în bibliotecă.', failed: 'Graficele nu au putut fi încărcate. Încearcă din nou.',
    editFailed: 'Graficul nu a putut fi deschis. Este posibil să fi fost eliminat.', saveFailed: 'Graficul nu a putut fi salvat. Încearcă din nou.',
    conflict: 'Jocul-sursă s-a schimbat. Revino și redeschide graficul înainte de a-l edita.', retry: 'Încearcă din nou',
    question: 'Întrebarea graficului', previewNamed: 'Previzualizează {name}', previewGraph: 'Previzualizează graficul', editNamed: 'Editează {name}', deleteNamed: 'Șterge {name}', cancel: 'Anulează',
    deleteTitle: 'Șterge graficul', deleting: 'Se șterge…', deleted: 'Grafic șters.', deleteFailed: 'Graficul nu a putut fi șters. Încearcă din nou.',
    deleteStored: 'Elimini acest grafic din bibliotecă? Scenele cu o copie își păstrează datele.',
    deleteScene: 'Elimini datele personalizate din scenă? Scena va folosi graficul exemplu.',
    page: 'Pagina {page} din {total}',
    // English until the language pass.
    all: 'All', thisGame: 'This game', otherGames: 'Other games', newGraph: 'New graph', editThis: 'Edit this graph', deleteThis: 'Delete', previewThis: 'Preview', inUse: 'In use', count: '{shown} of {total} graphs', pick: 'Choose a graph on the left to see it here.', stored: 'In the library', cutoffHint: 'Players draw the part after the line. Changing a graph changes it in every scene that uses it.',
  },
});
