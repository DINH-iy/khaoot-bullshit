import { defineTexts } from '../i18n/texts.js';

// The smaller room pieces on phones and screens: uploads, the timer, a scene's media, explanations, join QR and links,
// taking over a seat, picking your name or getting a personal code, signing in with a key, the phone menu, challenge
// banners, reactions and the awards show (room/*.tsx, room-extras/*.tsx, people/key-sign-in.tsx).
export const EXTRAS_TEXTS = defineTexts('room-extras', {
  // media-upload.tsx
  uTooLarge: 'That file is too large. Pictures can be up to 8 MB, GIFs 12 MB and videos 40 MB.', uType: 'That file type is not accepted in this round.', uBusy: 'The server is busy with other uploads. Try again in a moment.',
  uFull: 'This room has no upload space left. Tell the host.', uClosed: 'This round is no longer accepting uploads.', uSaved: 'Your answer is already saved.', uFailed: 'The upload did not finish. Check your connection and choose the file again.',
  uploading: 'Uploading', uploadingN: 'Uploading… {percent}%', uploaded: 'Uploaded. Check it below, then save your answer. Choose another file to replace it.', yourUpload: 'Your upload',
  // stage-timer.tsx, stage-media.tsx, explain-panel.tsx
  timeLeft: 'Time left', timeUp: 'Time is up.', picture: 'Picture: {label}', video: 'Video: {label}', song: 'Song: {label}', watchScreen: 'Watch the video on the shared screen.', listenScreen: 'Listen: the song plays on the shared screen.',
  videoScreen: 'The video plays on the shared screen.', songScreen: 'The song plays on the shared screen.', playVideo: 'Play the video', playSong: 'Play the song', pauseSong: 'Pause the song', seekSong: 'Seek in the song', songVolume: 'Volume', startMusic: 'Start the music', whoReady: 'Who is ready', ready: 'ready',
  // join-qr.tsx
  copied: 'Copied!', copiedShort: 'Copied', couldNotCopy: 'Could not copy', scanToJoin: 'Scan to join room {code}', qrUnavailable: 'QR unavailable. Use the room code or link.', copyLink: 'Copy link', roomCode: 'Room code {code}', copyRoomCode: 'Copy room code',
  // seat-reclaim.tsx
  noRoom: 'No open room has that code.', checkCode: 'Check the room code.', seatGone: 'That seat is no longer free: its phone may be connected again.', seatDenied: 'The host turned down this request.',
  tooMany: 'Too many attempts. Wait a minute and try again.', unreachable: 'The server could not be reached. Try again.', codeFirst: 'Enter the six-character room code first.', 
  
  
  refreshSeats: 'Refresh seats', backToJoining: 'Back to joining',
  leaveRoom: "Leave room",
  phoneSettings: "Settings", leaveTitle: "Leave the room?", leaveWarning: "You’ll return to the join screen.", stayRoom: "Stay", confirmLeave: "OK, leave",
  hostLeaveWarning: "You’ll return to the host menu. The room stays open for players.", hostLeaveToJoin: "You’ll return to the join screen. The room stays open for players.",
  // room-people.tsx (phones)
  pDenied: 'The host turned this down.', pGone: 'That name can no longer be picked. Ask the host.', pTaken: 'Someone already has that name. Pick another.', pForbidden: 'Making an account is not switched on in this room.',
  playedBefore: 'Played with us before? Tap your name', askingHost: 'Asking the host to let you in as {name}…', keepOpen: 'Keep this screen open. It moves on by itself.', useOtherName: 'Use another name', tapName: 'The host lets you in, and this phone stays you from now on.',
  personalCode: 'Personal code {code}', copyCode: 'Copy code',
  didNotGoThrough: 'That did not go through. Try again.',
  // key-sign-in.tsx
  haveKey: 'Have a personal key? Sign in', keyWrong: 'That key does not work. Check it, or ask the organiser.', 
  signingIn: 'Signing in…', signIn: 'Sign in', cancel: 'Cancel',
  // phone-dock.tsx, challenge-alert.tsx, reactions.tsx, show-extras.tsx
  changeLook: 'Change look', thisPhone: 'This phone', soundHint: 'Music and effects on this phone', effects: 'Effects', effectsHint: 'Confetti and animations', vibrate: 'Vibrate', vibrateHint: 'When a round starts or time runs out', biggerText: 'Bigger text', biggerTextHint: 'Questions and answers', testMic: 'Test my microphone', testMicHint: 'For clap and shout games', micTitle: 'Microphone test', languageNote: 'Only changes your phone. The game’s own texts stay as the host made them.', back: 'Back', sidePausedNote: 'Side games pause while a round needs you.', pointsLine: '{points} points', leave: 'Leave', effectStyle: 'Effect style', reactRecent: 'Recent', reactOwn: 'This game’s own', reactAll: 'All', reactShows: 'Shows on the big screen', breakHostOnly: 'Only you see this button.', breakHostVotes: 'Only you see this button. {votes} of {count} voted for the break.', dockPlayers: 'Players', dockScores: 'Scores', dockSounds: 'Sounds', dockLabel: 'Phone menu', sidePaused: 'Round started: your side game is paused', menu: 'Menu', more: 'More', react: 'React', gamesPaused: 'Games paused', games: 'Games', challenge: 'Challenge', sound: 'Sound', news: 'news',
  you: ' (you)', connected: 'connected', disconnected: 'disconnected', sideGames: 'Side games', challenges: 'Challenges', close: 'Close',
  someone: 'Someone', challengesYou: '{name} challenges you to {game}!', challengesYouFor: '{name} challenges you to {game} for {stake}!', yourMove: 'Your move against {name} in {game}',
  afterRound: 'After this round', open: 'Open', later: 'Later', send: 'Send {reaction}', slowDown: 'Slow down: {limit} per 10 seconds. Ready in {seconds} s.', leftForNow: '{count} of {limit} left for now.',
  previousAward: 'Previous award', nextAward: 'Next award', awards: 'Awards',
  // The awards' heading counts its slides (show-extras.tsx).
  awardOf: '{current} of {total}',
}, {
  nl: {
    uTooLarge: 'Dat bestand is te groot. Foto’s mogen tot 8 MB, GIF’s 12 MB en video’s 40 MB.', uType: 'Dat soort bestand wordt in deze ronde niet aangenomen.', uBusy: 'De server is bezig met andere uploads. Probeer het zo opnieuw.',
    uFull: 'Deze kamer heeft geen uploadruimte meer. Zeg het tegen de host.', uClosed: 'Deze ronde neemt geen uploads meer aan.', uSaved: 'Je antwoord is al opgeslagen.', uFailed: 'De upload is niet afgemaakt. Controleer je verbinding en kies het bestand opnieuw.',
    uploading: 'Uploaden', uploadingN: 'Uploaden… {percent}%', uploaded: 'Geüpload. Bekijk het hieronder en sla dan je antwoord op. Kies een ander bestand om het te vervangen.', yourUpload: 'Je upload',
    timeLeft: 'Resterende tijd', timeUp: 'De tijd is om.', picture: 'Foto: {label}', video: 'Video: {label}', song: 'Nummer: {label}', watchScreen: 'Kijk de video op het gedeelde scherm.', listenScreen: 'Luister: het nummer speelt op het gedeelde scherm.',
    videoScreen: 'De video speelt op het gedeelde scherm.', songScreen: 'Het nummer speelt op het gedeelde scherm.', playVideo: 'De video afspelen', playSong: 'Het nummer afspelen', pauseSong: 'Het nummer pauzeren', seekSong: 'Positie in het nummer', songVolume: 'Volume', startMusic: 'De muziek starten', whoReady: 'Wie klaar is', ready: 'klaar',
    copied: 'Gekopieerd!', copiedShort: 'Gekopieerd', couldNotCopy: 'Kopiëren lukte niet', scanToJoin: 'Scan om mee te doen in kamer {code}', qrUnavailable: 'Geen QR-code. Gebruik de kamercode of de link.', copyLink: 'Link kopiëren', roomCode: 'Kamercode {code}', copyRoomCode: 'Kamercode kopiëren',
    noRoom: 'Geen open kamer met die code.', checkCode: 'Controleer de kamercode.', seatGone: 'Die plek is niet meer vrij: de telefoon is misschien weer verbonden.', seatDenied: 'De host heeft dit verzoek geweigerd.',
    tooMany: 'Te veel pogingen. Wacht een minuut en probeer het opnieuw.', unreachable: 'De server is niet bereikbaar. Probeer het opnieuw.', codeFirst: 'Vul eerst de kamercode van zes tekens in.', 
    
    
    refreshSeats: 'Plekken vernieuwen', backToJoining: 'Terug naar meedoen',
    leaveRoom: "Verlaat de kamer",
    phoneSettings: "Instellingen", leaveTitle: "De kamer verlaten?", leaveWarning: "Je gaat terug naar het beginscherm.", stayRoom: "Blijven", confirmLeave: "Oké, verlaten",
    hostLeaveWarning: "Je gaat terug naar het hostmenu. De kamer blijft open voor spelers.", hostLeaveToJoin: "Je gaat terug naar het beginscherm. De kamer blijft open voor spelers.",
    pDenied: 'De host heeft dit geweigerd.', pGone: 'Die naam kan niet meer gekozen worden. Vraag het de host.', pTaken: 'Iemand heeft die naam al. Kies een andere.', pForbidden: 'Een account maken staat in deze kamer niet aan.',
    playedBefore: 'Al eens met ons gespeeld? Tik op je naam', askingHost: 'De host vragen je binnen te laten als {name}…', keepOpen: 'Houd dit scherm open. Het gaat vanzelf verder.', useOtherName: 'Een andere naam gebruiken', tapName: 'De host laat je binnen, en deze telefoon blijft voortaan jij.',
    personalCode: 'Persoonlijke code {code}', copyCode: 'Code kopiëren',
    didNotGoThrough: 'Dat ging niet door. Probeer het opnieuw.',
    haveKey: 'Een persoonlijke code? Log in', keyWrong: 'Die code werkt niet. Controleer hem, of vraag het de organisator.', 
    signingIn: 'Inloggen…', signIn: 'Inloggen', cancel: 'Annuleren',
    changeLook: 'Uiterlijk aanpassen', thisPhone: 'Deze telefoon', soundHint: 'Muziek en effecten op deze telefoon', effects: 'Effecten', effectsHint: 'Confetti en animaties', vibrate: 'Trillen', vibrateHint: 'Als een ronde begint of de tijd op is', biggerText: 'Grotere tekst', biggerTextHint: 'Vragen en antwoorden', testMic: 'Mijn microfoon testen', testMicHint: 'Voor klap- en schreeuwspellen', micTitle: 'Microfoontest', languageNote: 'Verandert alleen je telefoon. De eigen teksten van het spel blijven zoals de host ze maakte.', back: 'Terug', sidePausedNote: 'Bijspellen pauzeren als een ronde je nodig heeft.', pointsLine: '{points} punten', leave: 'Weggaan', effectStyle: 'Soort effect', reactRecent: 'Recent', reactOwn: 'Van dit spel', reactAll: 'Alles', reactShows: 'Verschijnt op het grote scherm', breakHostOnly: 'Alleen jij ziet deze knop.', breakHostVotes: 'Alleen jij ziet deze knop. {votes} van {count} stemden voor de pauze.', dockPlayers: 'Spelers', dockScores: 'Scores', dockSounds: 'Geluiden', dockLabel: 'Telefoonmenu', sidePaused: 'De ronde is begonnen: je bijspel staat op pauze', menu: 'Menu', more: 'Meer', react: 'Reageren', gamesPaused: 'Spellen op pauze', games: 'Spellen', challenge: 'Uitdagen', sound: 'Geluid', news: 'nieuw',
    you: ' (jij)', connected: 'verbonden', disconnected: 'niet verbonden', sideGames: 'Bijspellen', challenges: 'Uitdagingen', close: 'Sluiten',
    someone: 'Iemand', challengesYou: '{name} daagt je uit voor {game}!', challengesYouFor: '{name} daagt je uit voor {game} om {stake}!', yourMove: 'Jouw zet tegen {name} in {game}',
    afterRound: 'Na deze ronde', open: 'Openen', later: 'Later', send: '{reaction} sturen', slowDown: 'Rustig aan: {limit} per 10 seconden. Weer klaar over {seconds} s.', leftForNow: 'Nog {count} van {limit} over.',
    previousAward: 'Vorige prijs', nextAward: 'Volgende prijs', awards: 'Prijzen',
    // English until the language pass.
    awardOf: '{current} of {total}',
  },
  de: {
    uTooLarge: 'Diese Datei ist zu groß. Bilder dürfen bis 8 MB, GIFs 12 MB und Videos 40 MB haben.', uType: 'Diese Dateiart wird in dieser Runde nicht angenommen.', uBusy: 'Der Server ist mit anderen Uploads beschäftigt. Versuche es gleich noch einmal.',
    uFull: 'Dieser Raum hat keinen Upload-Platz mehr. Sag es dem Host.', uClosed: 'Diese Runde nimmt keine Uploads mehr an.', uSaved: 'Deine Antwort ist schon gespeichert.', uFailed: 'Der Upload wurde nicht fertig. Prüfe deine Verbindung und wähle die Datei erneut.',
    uploading: 'Wird hochgeladen', uploadingN: 'Wird hochgeladen… {percent} %', uploaded: 'Hochgeladen. Prüfe es unten und speichere dann deine Antwort. Wähle eine andere Datei, um es zu ersetzen.', yourUpload: 'Dein Upload',
    timeLeft: 'Verbleibende Zeit', timeUp: 'Die Zeit ist um.', picture: 'Bild: {label}', video: 'Video: {label}', song: 'Lied: {label}', watchScreen: 'Schau das Video auf dem gemeinsamen Bildschirm.', listenScreen: 'Hör zu: Das Lied läuft auf dem gemeinsamen Bildschirm.',
    videoScreen: 'Das Video läuft auf dem gemeinsamen Bildschirm.', songScreen: 'Das Lied läuft auf dem gemeinsamen Bildschirm.', playVideo: 'Das Video abspielen', playSong: 'Das Lied abspielen', pauseSong: 'Das Lied pausieren', seekSong: 'Position im Lied', songVolume: 'Lautstärke', startMusic: 'Die Musik starten', whoReady: 'Wer bereit ist', ready: 'bereit',
    copied: 'Kopiert!', copiedShort: 'Kopiert', couldNotCopy: 'Kopieren ging nicht', scanToJoin: 'Scannen, um Raum {code} beizutreten', qrUnavailable: 'Kein QR-Code. Nutze den Raumcode oder den Link.', copyLink: 'Link kopieren', roomCode: 'Raumcode {code}', copyRoomCode: 'Raumcode kopieren',
    noRoom: 'Kein offener Raum hat diesen Code.', checkCode: 'Prüfe den Raumcode.', seatGone: 'Dieser Platz ist nicht mehr frei: Sein Handy ist vielleicht wieder verbunden.', seatDenied: 'Der Host hat diese Anfrage abgelehnt.',
    tooMany: 'Zu viele Versuche. Warte eine Minute und versuche es erneut.', unreachable: 'Der Server ist nicht erreichbar. Versuche es erneut.', codeFirst: 'Gib zuerst den sechsstelligen Raumcode ein.', 
    
    
    refreshSeats: 'Plätze aktualisieren', backToJoining: 'Zurück zum Beitreten',
    leaveRoom: "Raum verlassen",
    phoneSettings: "Einstellungen", leaveTitle: "Raum verlassen?", leaveWarning: "Du kehrst zum Beitrittsbildschirm zurück.", stayRoom: "Bleiben", confirmLeave: "OK, verlassen",
    hostLeaveWarning: "Du kehrst zum Host-Menü zurück. Der Raum bleibt für die Spieler geöffnet.", hostLeaveToJoin: "Du kehrst zum Beitrittsbildschirm zurück. Der Raum bleibt für die Spieler geöffnet.",
    pDenied: 'Der Host hat das abgelehnt.', pGone: 'Dieser Name kann nicht mehr gewählt werden. Frag den Host.', pTaken: 'Jemand hat diesen Namen schon. Wähle einen anderen.', pForbidden: 'Konten erstellen ist in diesem Raum nicht eingeschaltet.',
    playedBefore: 'Schon mal mit uns gespielt? Tippe auf deinen Namen', askingHost: 'Der Host wird gebeten, dich als {name} hereinzulassen…', keepOpen: 'Lass diesen Bildschirm offen. Es geht von selbst weiter.', useOtherName: 'Einen anderen Namen nehmen', tapName: 'Der Host lässt dich herein, und dieses Handy bleibt ab jetzt du.',
    personalCode: 'Persönlicher Code {code}', copyCode: 'Code kopieren',
    didNotGoThrough: 'Das ging nicht durch. Versuche es erneut.',
    haveKey: 'Einen persönlichen Schlüssel? Anmelden', keyWrong: 'Dieser Schlüssel funktioniert nicht. Prüfe ihn oder frag den Veranstalter.', 
    signingIn: 'Wird angemeldet…', signIn: 'Anmelden', cancel: 'Abbrechen',
    changeLook: 'Aussehen ändern', thisPhone: 'Dieses Handy', soundHint: 'Musik und Effekte auf diesem Handy', effects: 'Effekte', effectsHint: 'Konfetti und Animationen', vibrate: 'Vibrieren', vibrateHint: 'Wenn eine Runde beginnt oder die Zeit abläuft', biggerText: 'Größere Schrift', biggerTextHint: 'Fragen und Antworten', testMic: 'Mikrofon testen', testMicHint: 'Für Klatsch- und Schreispiele', micTitle: 'Mikrofontest', languageNote: 'Ändert nur dein Handy. Die eigenen Texte des Spiels bleiben, wie der Host sie gemacht hat.', back: 'Zurück', sidePausedNote: 'Nebenspiele pausieren, solange eine Runde dich braucht.', pointsLine: '{points} Punkte', leave: 'Verlassen', effectStyle: 'Art des Effekts', reactRecent: 'Zuletzt', reactOwn: 'Von diesem Spiel', reactAll: 'Alle', reactShows: 'Erscheint auf dem großen Bildschirm', breakHostOnly: 'Nur du siehst diesen Knopf.', breakHostVotes: 'Nur du siehst diesen Knopf. {votes} von {count} haben für die Pause gestimmt.', dockPlayers: 'Spieler', dockScores: 'Punkte', dockSounds: 'Sounds', dockLabel: 'Handymenü', sidePaused: 'Die Runde hat begonnen: dein Nebenspiel ist pausiert', menu: 'Menü', more: 'Mehr', react: 'Reagieren', gamesPaused: 'Spiele pausiert', games: 'Spiele', challenge: 'Herausfordern', sound: 'Ton', news: 'neu',
    you: ' (du)', connected: 'verbunden', disconnected: 'getrennt', sideGames: 'Nebenspiele', challenges: 'Herausforderungen', close: 'Schließen',
    someone: 'Jemand', challengesYou: '{name} fordert dich zu {game} heraus!', challengesYouFor: '{name} fordert dich zu {game} um {stake} heraus!', yourMove: 'Dein Zug gegen {name} in {game}',
    afterRound: 'Nach dieser Runde', open: 'Öffnen', later: 'Später', send: '{reaction} schicken', slowDown: 'Langsamer: {limit} pro 10 Sekunden. Bereit in {seconds} s.', leftForNow: 'Noch {count} von {limit} übrig.',
    previousAward: 'Vorheriger Preis', nextAward: 'Nächster Preis', awards: 'Preise',
    // English until the language pass.
    awardOf: '{current} of {total}',
  },
  ro: {
    uTooLarge: 'Fișierul este prea mare. Pozele pot avea până la 8 MB, GIF-urile 12 MB și videoclipurile 40 MB.', uType: 'Acest tip de fișier nu este acceptat în această rundă.', uBusy: 'Serverul este ocupat cu alte încărcări. Încearcă din nou imediat.',
    uFull: 'Camera nu mai are spațiu de încărcare. Spune-i gazdei.', uClosed: 'Această rundă nu mai acceptă încărcări.', uSaved: 'Răspunsul tău este deja salvat.', uFailed: 'Încărcarea nu s-a terminat. Verifică-ți conexiunea și alege din nou fișierul.',
    uploading: 'Se încarcă', uploadingN: 'Se încarcă… {percent}%', uploaded: 'Încărcat. Verifică mai jos, apoi salvează răspunsul. Alege alt fișier ca să-l înlocuiești.', yourUpload: 'Încărcarea ta',
    timeLeft: 'Timp rămas', timeUp: 'Timpul a expirat.', picture: 'Poză: {label}', video: 'Video: {label}', song: 'Melodie: {label}', watchScreen: 'Urmărește videoclipul pe ecranul comun.', listenScreen: 'Ascultă: melodia cântă pe ecranul comun.',
    videoScreen: 'Videoclipul rulează pe ecranul comun.', songScreen: 'Melodia cântă pe ecranul comun.', playVideo: 'Pornește videoclipul', playSong: 'Pornește melodia', pauseSong: 'Pune melodia pe pauză', seekSong: 'Poziția în melodie', songVolume: 'Volum', startMusic: 'Pornește muzica', whoReady: 'Cine e gata', ready: 'gata',
    copied: 'Copiat!', copiedShort: 'Copiat', couldNotCopy: 'Nu s-a putut copia', scanToJoin: 'Scanează ca să intri în camera {code}', qrUnavailable: 'Cod QR indisponibil. Folosește codul camerei sau linkul.', copyLink: 'Copiază linkul', roomCode: 'Codul camerei {code}', copyRoomCode: 'Copiază codul camerei',
    noRoom: 'Nicio cameră deschisă nu are acest cod.', checkCode: 'Verifică codul camerei.', seatGone: 'Locul nu mai este liber: telefonul lui poate fi conectat din nou.', seatDenied: 'Gazda a refuzat această cerere.',
    tooMany: 'Prea multe încercări. Așteaptă un minut și încearcă din nou.', unreachable: 'Serverul nu poate fi accesat. Încearcă din nou.', codeFirst: 'Introdu întâi codul de șase caractere al camerei.', 
    
    
    refreshSeats: 'Reîmprospătează locurile', backToJoining: 'Înapoi la intrare',
    leaveRoom: "Părăsește camera",
    phoneSettings: "Setări", leaveTitle: "Părăsești camera?", leaveWarning: "Vei reveni la ecranul de conectare.", stayRoom: "Rămâi", confirmLeave: "OK, părăsește",
    hostLeaveWarning: "Vei reveni la meniul gazdei. Camera rămâne deschisă pentru jucători.", hostLeaveToJoin: "Vei reveni la ecranul de conectare. Camera rămâne deschisă pentru jucători.",
    pDenied: 'Gazda a refuzat.', pGone: 'Acest nume nu mai poate fi ales. Întreab-o pe gazdă.', pTaken: 'Cineva are deja acest nume. Alege altul.', pForbidden: 'Crearea de conturi nu este pornită în această cameră.',
    playedBefore: 'Ai mai jucat cu noi? Atinge-ți numele', askingHost: 'Se cere gazdei să te lase să intri ca {name}…', keepOpen: 'Ține ecranul acesta deschis. Merge mai departe singur.', useOtherName: 'Folosește alt nume', tapName: 'Gazda te lasă să intri, iar telefonul acesta rămâne de acum al tău.',
    personalCode: 'Codul personal {code}', copyCode: 'Copiază codul',
    didNotGoThrough: 'Nu a mers. Încearcă din nou.',
    haveKey: 'Ai o cheie personală? Conectează-te', keyWrong: 'Cheia nu funcționează. Verific-o sau întreabă organizatorul.', 
    signingIn: 'Se conectează…', signIn: 'Conectează-te', cancel: 'Anulează',
    changeLook: 'Schimbă aspectul', thisPhone: 'Acest telefon', soundHint: 'Muzică și efecte pe acest telefon', effects: 'Efecte', effectsHint: 'Confetti și animații', vibrate: 'Vibrații', vibrateHint: 'Când începe o rundă sau expiră timpul', biggerText: 'Text mai mare', biggerTextHint: 'Întrebări și răspunsuri', testMic: 'Testează microfonul', testMicHint: 'Pentru jocuri cu bătăi din palme și strigăte', micTitle: 'Test de microfon', languageNote: 'Schimbă doar telefonul tău. Textele jocului rămân cum le-a făcut gazda.', back: 'Înapoi', sidePausedNote: 'Jocurile secundare se opresc cât timp o rundă are nevoie de tine.', pointsLine: '{points} puncte', leave: 'Ieși', effectStyle: 'Tipul efectului', reactRecent: 'Recente', reactOwn: 'Ale acestui joc', reactAll: 'Toate', reactShows: 'Apare pe ecranul mare', breakHostOnly: 'Doar tu vezi acest buton.', breakHostVotes: 'Doar tu vezi acest buton. {votes} din {count} au votat pentru pauză.', dockPlayers: 'Jucători', dockScores: 'Scoruri', dockSounds: 'Sunete', dockLabel: 'Meniul telefonului', sidePaused: 'Runda a început: jocul tău secundar este pe pauză', menu: 'Meniu', more: 'Mai mult', react: 'Reacționează', gamesPaused: 'Jocuri pe pauză', games: 'Jocuri', challenge: 'Provoacă', sound: 'Sunet', news: 'nou',
    you: ' (tu)', connected: 'conectat', disconnected: 'deconectat', sideGames: 'Jocuri secundare', challenges: 'Provocări', close: 'Închide',
    someone: 'Cineva', challengesYou: '{name} te provoacă la {game}!', challengesYouFor: '{name} te provoacă la {game} pe {stake}!', yourMove: 'E rândul tău contra lui {name} la {game}',
    afterRound: 'După această rundă', open: 'Deschide', later: 'Mai târziu', send: 'Trimite {reaction}', slowDown: 'Mai încet: {limit} la 10 secunde. Gata în {seconds} s.', leftForNow: 'Mai ai {count} din {limit} deocamdată.',
    previousAward: 'Premiul anterior', nextAward: 'Premiul următor', awards: 'Premii',
    // English until the language pass.
    awardOf: '{current} of {total}',
  },
});
