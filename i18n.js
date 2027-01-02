"use strict";
/* Venue Tracker – Sprache (Deutsch / Englisch)
   Die App ist auf Deutsch geschrieben. Bei Englisch werden alle sichtbaren Texte beim Anzeigen übersetzt
   (Textknoten + Platzhalter/Titel), lange Texte (Anleitung, Einführung, Neuigkeiten) gibt es als eigene Fassung. */
const LANG=(()=>{try{const s=localStorage.getItem("vt-lang");if(s)return JSON.parse(s)}catch(_){}return /^de/i.test(navigator.language||"de")?"de":"en"})();
document.documentElement.lang=LANG;

const I18N_EN={
"Venue Tracker":"Venue Tracker","Beta":"Beta","Neuigkeiten":"What's new","Benachrichtigungen":"Notifications","Einstellungen":"Settings",
"Stadt oder Adresse suchen …":"Search city or address …","Kartenstil":"Map style","In der Nähe":"Nearby","Straßenkarte":"Street map","Atlas-Ansicht":"Atlas view",
"Feedback":"Feedback","Feedback geben":"Give feedback","Neu":"New","Schließen":"Close",
"Karte":"Map","Orte":"Places","Venues":"Venues","Venue":"Venue","Freunde unterwegs":"Friends on the road","Kollegen":"Colleagues",
"Liste":"List","Tippe genau auf die Stelle – du kannst vorher zoomen":"Tap exactly on the spot – you can zoom in first","Abbrechen":"Cancel",
"Die Karte konnte nicht geladen werden (offline?).":"The map could not be loaded (offline?).","Deine Venue-Liste funktioniert trotzdem.":"Your venue list still works.",
"Venue, Stadt oder Produktion suchen …":"Search venue, city or production …","Stadt, Name oder Notiz suchen …":"Search city, name or note …",
"Sortieren:":"Sort:","Meiste Einsätze":"Most gigs","A–Z":"A–Z","Vergangene Tour hinzufügen":"Add past tour","Einsatz nachtragen":"Add past gig",
"Einsätze deiner Freunde der letzten 10 Tage":"Your friends' gigs from the last 10 days",
"Anmelden":"Log in","Registrieren":"Sign up","Konto erstellen":"Create account","Passwort zurücksetzen":"Reset password","Link senden":"Send link",
"Benutzername":"Username","E-Mail":"Email","Passwort":"Password","Passwort vergessen":"Forgot password","Noch kein Konto?":"No account yet?","Zurück zur Anmeldung":"Back to login",
"E-Mail oder Passwort falsch.":"Wrong email or password.","Bitte bestätige zuerst deine E-Mail-Adresse.":"Please confirm your email address first.",
"Passwort bitte mit mindestens 8 Zeichen":"Password needs at least 8 characters","Der Benutzername ist leider schon vergeben.":"Sorry, this username is already taken.",
"Fast geschafft! Bestätige deine E-Mail über den Link, den wir dir gerade geschickt haben – danach hier anmelden.":"Almost done! Confirm your email via the link we just sent you – then log in here.",
"Wir haben dir einen Link zum Zurücksetzen geschickt.":"We sent you a reset link.","Passwort geändert":"Password changed",
"Der Benutzername braucht mindestens 3 Zeichen.":"The username needs at least 3 characters.","Der Benutzername darf höchstens 20 Zeichen haben.":"The username can have at most 20 characters.",
"Erlaubt sind Buchstaben, Zahlen, Punkt, Binde- und Unterstrich – keine Leerzeichen.":"Letters, numbers, dot, hyphen and underscore are allowed – no spaces.",
"Der Benutzername muss mindestens einen Buchstaben enthalten.":"The username must contain at least one letter.",
"Dieser Benutzername ist nicht erlaubt. Bitte wähle einen anderen.":"This username is not allowed. Please choose another one.",
/* Venues & Einsätze */
"Neue Venue":"New venue","Venue bearbeiten":"Edit venue","Nächster Einsatz":"Next gig","Name der Venue *":"Venue name *","z. B. Olympiahalle":"e.g. Olympiahalle",
"Stadt *":"City *","Land *":"Country *","Stadt":"City","Land":"Country","Adresse":"Address","Adresse *":"Address *","Zuletzt gesucht":"Recent searches","Produktion":"Production","Als Adresse suchen":"Search as address","+ Venue anlegen":"+ Add venue","Auch als Adresse nichts gefunden":"Nothing found as an address either","Kollegen suchen …":"Search colleagues …","wird geprüft · nur für dich":"under review · only you","nur für dich":"only you","Nur Stadtmitte – bitte „Genau finden“ oder „Auf Karte“":"City centre only – please use “Find exactly” or “On map”","Bitte die Halle genau auf der Karte setzen: „Genau finden“ oder „Auf Karte“":"Please place the venue exactly: “Find exactly” or “On map”","Bitte die Adresse mit Straße eintragen – „Genau finden“ füllt sie meist automatisch":"Please enter the address with street – “Find exactly” usually fills it in","Adresse * (Straße und Hausnummer)":"Address * (street and number)","Straße und Hausnummer – oder oben „Genau finden“ tippen":"Street and number – or tap “Find exactly” above","Straße und Hausnummer":"Street and number","Bitte die Adresse eintragen – „Genau finden“ füllt sie meist automatisch":"Please enter the address – “Find exactly” usually fills it in","optional":"optional","Genau finden":"Find exactly","Auf Karte":"On map",
"Erster Einsatz – Datum":"First gig – date","Produktion / Tour":"Production / tour","Mit dabei":"Crew","Notizen zur Venue":"Venue notes",
"Ladezone, Catering, Backstage, Parken, Ansprechpartner …":"Loading dock, catering, backstage, parking, contacts …","Löschen":"Delete","Speichern":"Save",
"Speichern & nächster":"Save & next","Noch kein Kartenpunkt":"No map point yet","✓ Genauer Kartenpunkt":"✓ Exact map point","Ungefähr (Stadtmitte)":"Approximate (city centre)",
"Name, Stadt und Land sind Pflicht":"Name, city and country are required","Stadt und Land sind Pflicht":"City and country are required",
"Venue gespeichert":"Venue saved","Venue gespeichert – ohne Einsatz (keine Produktion eingetragen)":"Venue saved – without gig (no production entered)",
"Venue übernommen":"Venue added","Deine Venue – der Einsatz wird dort eingetragen":"Your venue – the gig will be added there","deine Venue":"your venue",
"Diesen Einsatz gibt es schon":"This gig already exists","Bitte die Produktion eintragen":"Please enter the production","Gelöscht":"Deleted",
"+ Einsatz eintragen":"+ Add gig","Bearbeiten":"Edit","↗ Maps":"↗ Maps","Noch keine Einsätze eingetragen.":"No gigs yet.","Einsatz löschen":"Delete gig",
"Kollegen bearbeiten":"Edit crew","Kollegen hinzufügen":"Add colleagues","Notiz (optional)":"Note (optional)","z. B. Aufbau, Probe, Show":"e.g. load-in, rehearsal, show",
"Venues":"Venues","Einsätze":"Gigs","Länder":"Countries","Produktionen":"Productions","Noch keine Produktionen.":"No productions yet.",
"+ Jetzt eintragen":"+ Add now","Noch keine Venues":"No venues yet","Nichts gefunden.":"Nothing found.","Nichts gefunden":"Nothing found",
"Tour auf der Karte zeigen":"Show tour on map","Gute Tour!":"Have a great tour!",
"Produktion bearbeiten":"Edit production","Name":"Name","Art":"Type","Alle löschen":"Delete all","Produktion gespeichert":"Production saved","Produktionen zusammengelegt":"Productions merged",
"Einsätze gelöscht":"Gigs deleted","Zusammenlegen":"Merge",
"Heißt die Produktion schon anders? Gib den Namen einer bestehenden Produktion ein, dann werden beide zusammengelegt.":"Does the production already exist under another name? Enter that name and both will be merged.",
/* Tour / Einzeljob */
"Eine Produktion, mehrere Tage":"One production, several days","Mehrere Produktionen":"Several productions","Einzeljob":"Single gig","Einzeljobs":"Single gigs","Tour":"Tour","Tour starten":"Start tour","Laufende Tour":"Current tour","Tour vorbei":"Tour over","Tour beenden":"End tour",
"Name der Tour":"Tour name","Produktion / Veranstaltung":"Production / event","Wird nur für diesen Eintrag gespeichert.":"Only saved for this entry.",
"Die Tour bleibt bei den nächsten Einträgen drin, bis du „Tour vorbei“ drückst.":"The tour stays in for the next entries until you tap “Tour over”.",
"Nur dieser Eintrag ist ein Einzeljob, die Tour läuft weiter":"Only this entry is a single gig, the tour continues","Tour beendet":"Tour ended",
"Ich bin gerade auf Tour …":"I'm on tour right now …","z. B. Let's Dance Tour 2026":"e.g. Arena Tour 2026",
"Die Tour steht dann bei jedem neuen Eintrag schon drin und deine Freunde sehen in deinem Profil, dass du unterwegs bist.":"The tour will be pre-filled on every new entry and your friends see in your profile that you're on the road.",
"Du bist gerade auf Tour":"You're on tour right now","Gerade auf Tour":"On tour right now",
/* Tracken */
"Venue tracken":"Track venue","Track":"Track","Andere Venue":"Other venue","Oder doch hier?":"Or here?","Suche Venue in deiner Nähe …":"Looking for a venue near you …",
"Keine Venue in der Nähe gefunden":"No venue found nearby","Einsatz tracken":"Track gig","Datum":"Date","Venue bearbeiten":"Edit venue","✓ Einsatz speichern":"✓ Save gig",
"Hier war schon ein Kollege – du noch nicht.":"A colleague has been here – you haven't yet.","Hier warst du noch nicht.":"You haven't been here yet.",
"+ Einsatz hier eintragen":"+ Add gig here","Punkt gesetzt":"Point set","Genau gefunden":"Found exactly","Suche …":"Searching …",
"Suche deinen Standort …":"Finding your location …","Standort nicht verfügbar":"Location not available","Standort-Zugriff wurde nicht erlaubt":"Location access was not allowed",
"In der Nähe":"Nearby","Hier warst du noch nicht":"You haven't been here yet","Im Umkreis von 50 km gibt es noch keine Einträge. Leg doch gleich einen an!":"No entries within 50 km yet. Add one now!",
"Nichts gefunden – setz den Punkt einfach auf der Karte.":"Nothing found – just set the point on the map.","Suche gerade nicht möglich (offline?).":"Search not possible right now (offline?).",
"Erst Name oder Stadt eingeben":"Enter name or city first","Venue":"Venue",
/* Mit dabei / Freunde */
"Noch keine Freunde – tippe oben auf deinen Namen, um Kollegen hinzuzufügen.":"No friends yet – tap your name at the top to add colleagues.",
"Wer war bei dieser Show dabei?":"Who was at this show?","1. Kollegen wählen":"1. Choose colleague","Nur diese Show":"Only this show","Ganze Tour":"Whole tour",
"alle":"all","keine":"none","Nichts geändert":"Nothing changed","Bitte mindestens eine Show auswählen":"Please select at least one show",
"Erst einen Kollegen antippen, dann seine Shows abhaken – dann den nächsten. Zahl am Namen = Shows dabei.":"Tap a colleague first, then tick their shows – then the next one. Number = shows attended.",
"Noch keine Freunde":"No friends yet","Freunde":"Friends","Freunde einladen":"Invite friends","Benutzer suchen …":"Search users …","Anfragen an dich":"Requests to you",
"Gesendete Anfragen":"Sent requests","Annehmen":"Accept","Ablehnen":"Decline","Zurückziehen":"Withdraw","Entfernen":"Remove","+ Anfrage":"+ Request","✓ Freund":"✓ Friend",
"Angefragt":"Requested","fragt dich an":"asked you","Anfrage gesendet":"Request sent","Ihr seid jetzt befreundet":"You're friends now",
"Es gibt schon eine Anfrage zwischen euch":"There's already a request between you","Noch keine Freunde – such oben nach einem Benutzernamen.":"No friends yet – search for a username above.",
"Suche nicht möglich.":"Search not possible.","Lade …":"Loading …","Dein Benutzername:":"Your username:",
"Lade zuerst Kollegen ein – tippe oben auf deinen Namen und dann auf „Freunde einladen“.":"Invite colleagues first – tap your name at the top, then “Invite friends”.",
"Link kopiert – jetzt einfach verschicken":"Link copied – just send it","Einladung":"Invitation","lädt dich in den Venue Tracker ein":"invites you to Venue Tracker",
"Ihr seid schon befreundet.":"You're already friends.","Später":"Later","Als Freund hinzufügen":"Add as friend","Ihr seid schon befreundet":"You're already friends",
"Das ist dein eigener Link":"This is your own link","Der Einladungslink ist ungültig":"The invite link is invalid",
"Erstell dir ein Konto – danach seid ihr direkt Freunde.":"Create an account – then you're friends right away.","Melde dich an, um die Einladung anzunehmen.":"Log in to accept the invitation.",
"hat dich eingeladen.":"invited you.","Gemeinsame Einsätze":"Gigs together","Nur Freunde sehen das ganze Profil.":"Only friends can see the full profile.",
/* Freunde unterwegs */
"Freunde unterwegs":"Friends on the road","Gerade ruhig":"Quiet right now","Heute":"Today","Gestern":"Yesterday","mit dir":"with you",
"Tippe oben auf deinen Namen, such nach Kollegen und schick ihnen eine Anfrage. Danach siehst du hier, wo sie unterwegs sind.":"Tap your name at the top, search for colleagues and send them a request. Then you'll see here where they're working.",
"„Freunde unterwegs“ ist in der Datenbank noch nicht eingerichtet.":"“Friends on the road” isn't set up in the database yet.","Konnte nicht geladen werden – bist du offline?":"Couldn't load – are you offline?",
/* Benachrichtigungen */
"Alles ruhig":"All quiet","Hier erscheint es, wenn dich ein Freund als „mit dabei“ einträgt oder dir eine Anfrage schickt.":"You'll see it here when a friend adds you as crew or sends you a request.",
"Bei mir eintragen":"Add to mine","✓ Bei dir eingetragen":"✓ Added to yours","Ansehen":"View","möchte mit dir befreundet sein.":"wants to be friends.",
"hat deine Freundschaftsanfrage angenommen.":"accepted your friend request.","Alle Benachrichtigungen löschen?":"Delete all notifications?","Löschen fehlgeschlagen":"Delete failed",
"gerade eben":"just now","gestern":"yesterday","Benachrichtigung löschen":"Delete notification",
/* Profil */
"Mein Profil":"My profile","Profil":"Profile","Profil bearbeiten":"Edit profile","Gewerk":"Trade","Qualifikationen":"Qualifications","Über mich":"About me",
"Noch nichts eingetragen.":"Nothing entered yet.","Profilbild ändern":"Change profile picture","Profilbild gespeichert":"Profile picture saved","Bild wird hochgeladen …":"Uploading picture …",
"Andere Qualifikation …":"Other qualification …","Hinzufügen":"Add","Wo kommst du her?":"Where are you from?","z. B. Leipzig":"e.g. Leipzig","Instagram":"Instagram",
"dein.name":"your.name","z. B. seit 2015 on the road, Schwerpunkt Arenatouren …":"e.g. on the road since 2015, mostly arena tours …","Profil gespeichert":"Profile saved",
"Bitte keine beleidigenden oder diskriminierenden Begriffe":"Please no offensive or discriminatory terms","Instagram-Name: nur Buchstaben, Zahlen, Punkt und Unterstrich":"Instagram name: only letters, numbers, dot and underscore",
"Profile sind in der Datenbank noch nicht eingerichtet.":"Profiles aren't set up in the database yet.","Wähle deinen Benutzernamen":"Choose your username","Benutzernamen ändern":"Change username","Bitte neuen Benutzernamen wählen":"Please choose a new username",
"Neu: Jeder hat jetzt einen Benutzernamen. Er erscheint oben neben den Einstellungen.":"New: everyone now has a username. It appears at the top next to the settings.",
"3–20 Zeichen: Buchstaben, Zahlen, Punkt, Binde- und Unterstrich.":"3–20 characters: letters, numbers, dot, hyphen and underscore.","z. B. max.licht":"e.g. max.lights",
"Benutzernamen sind in der Datenbank noch nicht eingerichtet.":"Usernames aren't set up in the database yet.",
/* Gewerke & Qualifikationen */
"Halle hat einen neuen Namen?":"Venue has a new name?","Halle hat offiziell einen neuen Namen? Für alle melden":"Venue officially renamed? Report it for everyone","Neuer Name der Halle":"New venue name","Neuer Name *":"New name *","Hinweis (optional)":"Note (optional)","Melden":"Report","Danke! Der neue Name wird geprüft.":"Thanks! The new name will be reviewed.","Bitte den neuen Namen eingeben":"Please enter the new name","Das ist schon der aktuelle Name":"That is already the current name","Neuer Name gemeldet:":"New name reported:","– wird geprüft":"– under review",
"↻ Neue Version da – tippen zum Aktualisieren":"↻ New version available – tap to update","Nur den Ort eintragen – Festivals sind Produktionen (außer große Festivals ohne feste Venue).":"Only enter the place – festivals are productions (except big festivals without a fixed venue).","Tipp: Wähl einen Namen, unter dem dich Kollegen erkennen – z. B. Vor- und Nachname wie „max.mustermann“ statt nur „Max“. So finden dich deine Freunde leichter.":"Tip: choose a name your colleagues will recognise – e.g. first and last name like “max.mustermann” instead of just “Max”. That makes it easier for friends to find you.","Licht":"Lighting","Datenschutz":"Privacy","Einsatz eintragen":"Log a show","✓ Einsatz speichern":"✓ Save show","Vergangene Produktionen":"Past productions","Notiz zur Venue":"Venue note","Notiz gespeichert":"Note saved","Notiz gelöscht":"Note deleted","Impressum":"Legal notice","Konto löschen":"Delete account","Konto endgültig löschen":"Delete account permanently","Lösche …":"Deleting …","Steadicam Operator":"Steadicam operator","Regie Techniker":"Gallery tech","Setbau":"Set construction","Stagehand":"Stagehand","Projektleitung":"Project management","Örtlicher Technischer Leiter":"Local technical director","Producer":"Producer","Regisseur":"Director","Regieassistent":"Assistant director","Choreograph":"Choreographer","Künstlerbetreuung":"Artist liaison","Kostüm & Styling":"Costume & styling","Kostüm":"Costume","Make Up Artist":"Make-up artist","Hairstyle":"Hair stylist","Licht & Pyro":"Lighting & pyro","Licht Techniker":"Lighting tech","Laser Techniker":"Laser tech","Licht Operator":"Lighting operator","Pyro/SFX Techniker":"Pyro/SFX tech","Pyro/SFX Operator":"Pyro/SFX operator","Audio Techniker":"Audio tech","Audio Fly Tech":"Audio fly tech","Audio Monitor":"Audio monitor","Playback Operator":"Playback operator","LED Techniker":"LED tech","Kamera Operator":"Camera operator","Bildmischer":"Vision mixer","Medienserver & Zuspielung":"Media server & playback","Streaming Operator":"Streaming operator","Technischer Leiter":"Technical director","Veranstalter":"Promoter","Rigging & Bühne":"Rigging & stage","Produktion & Management":"Production & management","Transport & Crew-Service":"Transport & crew services","Licht Systemer":"Lighting systems tech","Audio Systemer":"Audio systems tech","Audio":"Audio","Video":"Video","LED":"LED","Rigging":"Rigging","Fly Tech":"Fly Tech","Bühnenbau":"Stage building","Backline":"Backline","FOH":"FOH","Monitor":"Monitor",
"Stage Management":"Stage management","Produktionsleitung":"Production management","Tourmanagement":"Tour management","Strom / Elektrik":"Power / electrics","Pyro / SFX":"Pyro / SFX",
"Laser":"Laser","Kamera":"Camera","Transport / Trucking":"Transport / trucking","Catering":"Catering","Security":"Security","Merch":"Merch","Sonstiges":"Other",
"Fachkraft für Veranstaltungstechnik":"Event technician (certified)","Meister für Veranstaltungstechnik":"Master event technician","Elektrofachkraft":"Qualified electrician",
"Sachkundiger Traversen":"Truss inspector","Höhenrettung":"Rope rescue","Hubarbeitsbühne / IPAF":"Aerial work platform / IPAF","Staplerschein":"Forklift licence","Erste Hilfe":"First aid",
"Brandschutzhelfer":"Fire safety officer","Führerschein C/CE":"Truck licence C/CE","Pyrotechnik (Befähigungsschein)":"Pyrotechnics licence","Laserschutzbeauftragter":"Laser safety officer",
/* Import */
"Mehrere Termine eintragen":"Add several dates","Jahr, falls nicht angegeben":"Year, if not given","Termine erkennen":"Recognize dates","Produktion / Tour für alle *":"Production / tour for all *",
"z. B. Eisbrecher – Kaltfront 2025":"e.g. Arena Tour 2025","Termine":"Dates","Zurück":"Back","Speichere …":"Saving …","➕ Neue Venue anlegen …":"➕ Create new venue …","Name der Halle":"Venue name",
"Bitte die Produktion / Tour eintragen":"Please enter the production / tour","Keine Termine ausgewählt":"No dates selected","Halle übernommen":"Venue selected","online gefunden":"found online","Kollegen":"Colleagues","Verzeichnis":"Directory",
"Bitte zuerst die Stadt eintragen":"Please enter the city first","Keine Stadt erkannt – bitte „Neue Venue anlegen“ wählen und die Stadt eintragen":"No city recognized – choose “Create new venue” and enter the city",
/* Einstellungen */
"Anleitung":"Guide","Einführung ansehen":"Show introduction","Einführung nochmal ansehen":"Show introduction again","Tourdaten eintragen":"Add tour dates",
"Termine aus Webseite, Mail oder Tourplan einfach als Text einfügen – die App erkennt Datum, Stadt und Halle.":"Simply paste dates from a website, email or tour plan as text – the app recognizes date, city and venue.",
"Backup-Datei einspielen":"Restore backup file","Datei wählen":"Choose file","Importieren":"Import","Backup":"Backup","Backup herunterladen":"Download backup",
"Abmelden":"Log out","Feedback-Postfach":"Feedback inbox","Sprache":"Language","Als App installieren":"Install as app",
"Keine Daten in der Datei gefunden":"No data found in the file","Der Text ist unvollständig oder kein Daten-Text.":"The text is incomplete or not data text.",
/* Feedback */
"Was fehlt, was nervt, was ist kaputt? Schreib's uns – gern mit Screenshot.":"What's missing, annoying or broken? Tell us – screenshots welcome.","Deine Nachricht …":"Your message …",
"Screenshot anhängen (optional)":"Attach screenshot (optional)","Senden":"Send","Sende …":"Sending …","Danke für dein Feedback!":"Thanks for your feedback!","Bitte eine Nachricht schreiben":"Please write a message",
"Noch kein Feedback.":"No feedback yet.",
/* Neuigkeiten */
"Beta-Phase":"Beta phase","aktuell":"current","Version":"Version",
"Der Venue Tracker wird gerade aufgebaut. Es kann noch hier und da haken – über den Feedback-Knopf auf der Karte hilfst du, ihn besser zu machen.":"Venue Tracker is still being built. Things may glitch here and there – the feedback button on the map helps make it better.",
/* Einführung */
"Überspringen":"Skip","Weiter":"Next","Los geht's":"Let's go","Profil ausfüllen":"Fill in profile",
/* Sonstiges */
"Server nicht erreichbar – zeige gespeicherte Daten":"Server unreachable – showing saved data","Offline":"Offline","Hat nicht geklappt":"Didn't work",
"Speichern fehlgeschlagen":"Saving failed","Kategorie":"Category","Anderer Ort …":"Other place …"
};
// Teil-Ersetzungen für Texte mit Zahlen oder Namen
const I18N_RX=[
 [/^(\d+) Termine erkannt$/,"$1 dates recognized"],[/^(\d+) Einsätze speichern$/,"Save $1 gigs"],[/^Freunde \((\d+)\)$/,"Friends ($1)"],
 [/^Freunde von (.+) \((\d+)\)$/,"Friends of $1 ($2)"],[/^(\d+) davon kennst du schon\.$/,"You already know $1 of them."],
 [/^vor (\d+) Min\.$/,"$1 min ago"],[/^vor (\d+) Std\.$/,"$1 h ago"],[/^vor (\d+) Tagen$/,"$1 days ago"],
 [/^Feedback \((\d+)\)$/,"Feedback ($1)"],[/^Beta (.+)$/,"Beta $1"],[/^Version (.+)$/,"Version $1"],
 [/^(.+): jetzt (\d+)×$/,"$1: now $2×"],[/^Kollegen bei (\d+) Shows? aktualisiert$/,"Crew updated for $1 show(s)"],
 [/^(\d+) Einsätze eingetragen(.*)$/,(m,a,b)=>`${a} gigs added`+(b?b.replace(/· (\d+) gab es schon/,"· $1 already existed"):"")],
 [/^Hallo (.+)!$/,"Hi $1!"],[/^Du und (.+) seid jetzt Freunde$/,"You and $1 are now friends"],
 [/^In (.+) kennt die App noch keine Halle\.$/,"The app doesn't know a venue in $1 yet."],
 [/^🔍 Andere Halle in (.+) suchen …$/,"🔍 Search other venue in $1 …"],[/^🔍 Andere Halle suchen …$/,"🔍 Search other venue …"],
 [/^Online nach „(.*)“ in (.+) suchen$/,"Search online for “$1” in $2"],
 [/^2\. Bei welchen Shows war$/,"2. Which shows was"],[/^dabei\?$/,"there?"],
 [/^(\d+)× zusammen gearbeitet ›$/,"worked together $1× ›"],[/^noch keine gemeinsamen Einsätze ›$/,"no gigs together yet ›"],
 [/^aus (.+)$/,"from $1"],[/^Wird bei deiner Venue „(.+)“ eingetragen\.$/,"Will be added to your venue “$1”."],
 [/^(.+) – noch keine gemeinsamen Einsätze$/,"$1 – no gigs together yet"]
];
// Wortgruppen, die in längeren Texten mit Zahlen/Namen vorkommen
const I18N_PHRASES=[
 [/(\d+) m entfernt/g,"$1 m away"],[/(\d+[,.]?\d*) km entfernt/g,"$1 km away"],[/schon (\d+)× gearbeitet/g,"worked here $1×"],[/bisher (\d+)×/g,"so far $1×"],
 [/· neue Venue/g,"· new venue"],[/(\d+)× zusammen gearbeitet/g,"worked together $1×"],[/(\d+) Touren/g,"$1 tours"],[/(\d+) Tour\b/g,"$1 tour"],
 [/(\d+) Einzeljobs?/g,(m,n)=>`${n} single gig${n==1?"":"s"}`],[/(\d+) Venues?\b/g,(m,n)=>`${n} venue${n==1?"":"s"}`],[/(\d+) Shows zusammen/g,"$1 shows together"],
 [/(\d+) Shows/g,"$1 shows"],[/(\d+) Einsätze/g,"$1 gigs"],[/(\d+) Einsatz\b/g,"$1 gig"],[/(\d+) Länder/g,"$1 countries"],[/(\d+) Land\b/g,"$1 country"],[/(\d+) Produktionen/g,"$1 productions"],[/(\d+) Produktion\b/g,"$1 production"],
 [/(\d+) Orte/g,"$1 places"],[/ist heute in/g,"is at"],[/\bwar in\b/g,"was at"],[/hat dich bei/g,"added you as crew at"],[/als „mit dabei“ eingetragen\./g,""],
 [/ in (?=[A-ZÄÖÜ])/g," in "],[/auf Tour: /g,"on tour: "],[/Laufende Tour: /g,"Current tour: "],[/Gemeinsam mit/g,"Together with"],
 [/Offline · (\d+) Änderungen? warten/g,"Offline · $1 change(s) waiting"],[/(\d+) Änderungen? werden gespeichert …/g,"Saving $1 change(s) …"],
 [/Montag/g,"Monday"],[/Dienstag/g,"Tuesday"],[/Mittwoch/g,"Wednesday"],[/Donnerstag/g,"Thursday"],[/Freitag/g,"Friday"],[/Samstag/g,"Saturday"],[/Sonntag/g,"Sunday"],
 [/Bitte Halle prüfen|bitte Halle prüfen/g,"please check venue"],[/Für (diesen Tag|heute) ist hier schon ein Einsatz eingetragen\./g,"There's already a gig here for this day."],
 [/(\d+) Zeilen? ohne erkennbares Datum übersprungen\./g,"$1 line(s) without a recognizable date skipped."],
 [/Bei (\d+) Zeile\(n\) fehlt Hallenname oder Stadt/g,"$1 line(s) are missing venue name or city"],
 [/(\d+) gemeinsame Einsätze/g,"$1 gigs together"],[/Sprache/g,"Language"]
];

/* Ländernamen */
const COUNTRY_EN={"Deutschland":"Germany","Österreich":"Austria","Schweiz":"Switzerland","Niederlande":"Netherlands","Belgien":"Belgium","Frankreich":"France","Vereinigtes Königreich":"United Kingdom","Italien":"Italy","Spanien":"Spain","Polen":"Poland","Tschechien":"Czechia","Ungarn":"Hungary","Dänemark":"Denmark","Schweden":"Sweden","Norwegen":"Norway","Finnland":"Finland","Irland":"Ireland","Luxemburg":"Luxembourg","Kroatien":"Croatia","Serbien":"Serbia","Rumänien":"Romania","Türkei":"Turkey","Südkorea":"South Korea","Südafrika":"South Africa","Griechenland":"Greece","Slowakei":"Slovakia","Slowenien":"Slovenia","Bulgarien":"Bulgaria","Litauen":"Lithuania","Lettland":"Latvia","Estland":"Estonia","Island":"Iceland","Kanada":"Canada","Mexiko":"Mexico","Brasilien":"Brazil","VAE":"UAE","Singapur":"Singapore","Australien":"Australia"};
Object.assign(I18N_EN,COUNTRY_EN,{
"Noch keine Orte":"No places yet",", um dein erstes Hotel, Restaurant oder deinen Lieblings-Waschsalon einzutragen.":" to add your first hotel, restaurant or favourite laundromat.",
"Füge hier die Daten aus deinem alten Tour-Atlas ein (Text kopieren & einfügen) oder wähle eine Backup-Datei.":"Paste the data from your old Tour Atlas here (copy & paste text) or choose a backup file.",
"Lädt alle deine Venues und Orte als Datei herunter.":"Downloads all your venues and places as a file.",
"iPhone: In Safari auf „Teilen“ → „Zum Home-Bildschirm“. Android: Im Chrome-Menü „App installieren“.":"iPhone: in Safari tap “Share” → “Add to Home Screen”. Android: in the Chrome menu “Install app”.",
"(mehrere möglich)":"(several possible)","(optional)":"(optional)",
"Kopiere Tourdaten (z. B. von der Tour-Webseite, aus einer Mail oder dem Tourplan) hier hinein –":"Paste tour dates here (e.g. from the tour website, an email or the tour plan) –",
"eine Zeile pro Termin":"one line per date",", mit Datum, Stadt und Halle in beliebiger Reihenfolge.":", with date, city and venue in any order.",
"Mit dabei (für alle)":"Crew (for all)","Wie oft":"How often","Tippe auf":"Tap",
"Wer nur bei einem Teil der Tour dabei war: Häkchen bei den anderen Shows einfach entfernen.":"For anyone who was only on part of the tour: just untick the other shows.",
"Noch nichts zusammen eingetragen":"Nothing together yet","Shows zusammen":"shows together","Mehr! Theater am Großmarkt":"Mehr! Theater am Großmarkt"
});
I18N_PHRASES.unshift([/(\d+) Land\/Länder/g,"$1 countries"],[/ \(deine\)/g," (yours)"],[/ · nebenbei selbstständig/g," · also freelancing"],[/^Dein Jahr (\d{4})$/,"Your year $1"],[/^Termine in (.+)$/,"Dates at $1"],[/^(\d+) Termine? speichern$/,"Save $1 date(s)"],[/^(\d+) Tage$/,"$1 days"],[/^1 Tag$/,"1 day"],[/ hat (.+) erreicht$/," reached $1"],[/ hast (.+) erreicht$/," reached $1"],[/ gefällt deine Errungenschaft /," likes your achievement "],[/ und du$/," and you"],[/^Dein Feedback: „/,"Your feedback: “"],[/^(\d+) Venues? · (\d+) weitere$/,"$1 venue(s) · $2 more"],[/^(\d+) Venues?( · (\d+) Städte)? · alphabetisch$/,(m,a,b,c)=>a+" venue(s)"+(c?" · "+c+" cities":"")+" · A–Z"],[/^Auch für (\d+) weitere[n]? Termine? in (.+) übernehmen$/,"Also use for $1 more date(s) in $2"],[/^✓ Wird auch für (\d+) weitere[n]? Termine? verwendet$/,"✓ Also used for $1 more date(s)"],[/^(\d+) Termine? übernommen$/,"$1 date(s) updated"],[/ \(neu\)$/," (new)"],[/^(ca\. )?([\d.,]+) km gefahren$/,(m,c,n)=>(c?"approx. ":"")+n+" km driven"],[/^(ca\. )?([\d.,]+) km bisher$/,(m,c,n)=>(c?"approx. ":"")+n+" km so far"],[/ km gefahren$/," km driven"],[/ km bisher$/," km so far"],[/^✓ Kartenpunkt: /,"✓ Map point: "],[/^Suche Kartenpunkt für (.+) …$/,"Finding map point for $1 …"],
 [/(^|, |· )(Deutschland|Österreich|Schweiz|Niederlande|Belgien|Frankreich|Vereinigtes Königreich|Italien|Spanien|Polen|Tschechien|Ungarn|Dänemark|Schweden|Norwegen|Finnland|Irland|Luxemburg|Kroatien|Serbien|Rumänien|Türkei|Griechenland|Slowakei|Slowenien|Bulgarien)(?=$|,| ·)/g,(m,a,c)=>a+(COUNTRY_EN[c]||c)]);

Object.assign(I18N_EN,{"Beschäftigung":"Employment","Selbstständig":"Self-employed","Bei einer Firma":"At a company","Bei einer Firma angestellt":"Employed at a company","bei":"at","Stadt, Venue oder Adresse suchen …":"Search city, venue or address …","Meine Venue":"My venue","Darstellung":"Display","Hilfe":"Help","Konto":"Account","Mehr: Backup, App installieren":"More: backup, install app","Mehr: Backup":"More: backup","Hier waren Kollegen":"Colleagues were here","Beispiel ansehen":"Show example","Beispiel ausprobieren":"Try example","Eine Zeile pro Termin. Reihenfolge egal, Trennzeichen egal – einfach so einfügen, wie es auf der Tour-Webseite oder im Tourplan steht.":"One line per date. Order and separators don't matter – paste it just as it appears on the tour website or plan.","Jetzt auf „Termine erkennen“ tippen":"Now tap “Recognize dates”","Mehrere Termine":"Several dates","Liste einfügen":"Paste list","Übernehmen":"Apply","Produktion":"Production","Termin":"Date","(für alle Termine)":"(for all dates)","Kein Datum erkannt":"No date recognised","Diese Termine gibt es schon":"These dates already exist","Bitte mindestens ein Datum mit Produktion eintragen":"Please enter at least one date with a production","Zeile entfernen":"Remove row","Zurück auf einen Tag":"Back to one day","Einzeljobs":"One-off jobs","Alle":"All","bis":"to","(mehrere Tage)":"(several days)","Keine Produktionen in diesem Filter.":"No productions in this filter.","„bis“ muss nach dem Startdatum liegen (max. 31 Tage)":"“to” must be after the start date (max. 31 days)","QR-Code zum Einladen":"QR code to invite","QR-Code":"QR code","Als Bild":"As image","Link teilen":"Share link","Bild gespeichert":"Image saved","QR-Code gerade nicht verfügbar":"QR code not available right now",": Dein Feedback ist erledigt.":": Your feedback has been dealt with.","Touren":"Tours","Land":"Country","Deine Venues":"Your venues","Weitere Hallen (Kollegen & Verzeichnis)":"More venues (colleagues & directory)","✓ Neue Halle aus einem anderen Termin – wird nur einmal angelegt":"✓ New venue from another date – created only once","Datumsformat":"Date format","Automatisch":"Automatic","TT.MM. / TT/MM (DE)":"DD.MM. / DD/MM (EU)","MM/TT/JJ (US)":"MM/DD/YY (US)","Datum gelesen als":"Date read as","Monat/Tag (US)":"month/day (US)","Tag/Monat":"day/month","Andersrum lesen":"Read the other way","Erkannt werden z. B. 05.12.2026 · 5.12. · 2026-12-05 · 12/05/26 · 5. Dez. · Dec 5, 2026 · 5th December":"Recognised e.g. 05.12.2026 · 5.12. · 2026-12-05 · 12/05/26 · 5 Dec · Dec 5, 2026 · 5th December","Show hinzufügen":"Add show","Einsatz bearbeiten":"Edit show","Datum, Halle oder Produktion ändern":"Change date, venue or production","Datum und Produktion sind Pflicht":"Date and production are required","Diesen Einsatz gibt es dort schon":"This show already exists there","Speichern fehlgeschlagen":"Saving failed","Einsatz nicht gefunden":"Show not found","Gespeichert":"Saved","Halle":"Venue","Notiz":"Note","Suche auch online …":"Also searching online …","online":"online","Nichts gefunden – einfach Name, Stadt und Land eintragen und „Genau finden“ tippen.":"Nothing found – just enter name, city and country and tap “Find exactly”.","Feelgood Management":"Feelgood management","Physio":"Physio","Nightliner-Fahrer/in":"Nightliner driver","Kinetik (Automation)":"Kinetics (automation)","Fachkundige für Veranstaltungsrigging":"Event rigging specialist","Tourroute auf der Karte":"Tour route on the map","An":"On","Aus":"Off","Tourroute eingeblendet":"Tour route shown","Tourroute ausgeblendet":"Tour route hidden","Tourroute einblenden":"Show tour route","Tourroute ausblenden":"Hide tour route","Tour läuft noch":"Tour still running","Jahresrückblick ansehen & teilen":"View & share your year in review","Neue Venue":"New venue","Name der Halle *":"Venue name *","Stadt *":"City *","Adresse (optional)":"Address (optional)","Noch kein genauer Kartenpunkt – wird beim Speichern gesucht":"No exact map point yet – will be searched when saving","Halle fehlt? Neu anlegen":"Venue missing? Create new","Nicht dabei? Neu anlegen":"Not listed? Create new","Kartenpunkt übernommen":"Map point set","Bitte Name und Stadt eintragen":"Please enter name and city","Nichts gefunden – du kannst trotzdem speichern (Punkt in der Stadtmitte) oder die Adresse ergänzen.":"Nothing found – you can still save (point in the city centre) or add the address.","Suche weitere Treffer …":"Searching for more …","Adresse":"Address","Bei welcher Firma? (optional)":"Which company? (optional)","Beides möglich, z. B. angestellt und nebenbei selbstständig.":"Both possible, e.g. employed and freelancing on the side."," · nebenbei selbstständig":" · also freelancing"});
function tr(s){
  if(LANG!=="en"||!s)return s;
  const lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0];let t=s.trim();if(!t)return s;
  if(I18N_EN[t]!==undefined)return lead+I18N_EN[t]+trail;
  const m=t.match(/^(.*?)([.!?:…]+)$/);if(m&&I18N_EN[m[1]]!==undefined)return lead+I18N_EN[m[1]]+m[2]+trail;
  for(const [rx,rep] of I18N_RX)if(rx.test(t))return lead+t.replace(rx,rep)+trail;
  let out=t;for(const [rx,rep] of I18N_PHRASES)out=out.replace(rx,rep);
  return lead+out+trail;
}
function translateTree(root){
  if(LANG!=="en"||!root)return;
  const walk=n=>{
    if(n.nodeType===3){const v=n.nodeValue;if(v&&/[A-Za-zÄÖÜäöü]/.test(v)){const t=tr(v);if(t!==v)n.nodeValue=t}return}
    if(n.nodeType!==1)return;
    const tag=n.tagName;if(tag==="SCRIPT"||tag==="STYLE"||tag==="TEXTAREA"||n.classList.contains("leaflet-tile-pane")||n.classList.contains("leaflet-marker-pane")||n.classList.contains("leaflet-tooltip-pane")||n.classList.contains("leaflet-overlay-pane")||n.classList.contains("leaflet-shadow-pane")||n.classList.contains("vt-ico")||n.classList.contains("leaflet-tooltip")||n.hasAttribute("data-noi18n"))return;
    for(const a of ["placeholder","title","aria-label"])if(n.hasAttribute(a)){const v=n.getAttribute(a),t=tr(v);if(t!==v)n.setAttribute(a,t)}
    for(const c of n.childNodes)walk(c);
  };
  walk(root);
}
if(LANG==="en"){
  const start=()=>{translateTree(document.body);
    new MutationObserver(ms=>{for(const m of ms){if(m.type==="characterData"){const t=tr(m.target.nodeValue);if(t!==m.target.nodeValue)m.target.nodeValue=t}
      else if(m.type==="attributes"){const v=m.target.getAttribute(m.attributeName),t=tr(v);if(v&&t!==v)m.target.setAttribute(m.attributeName,t)}
      else if(!(m.target.closest&&m.target.closest(".leaflet-map-pane")))m.addedNodes.forEach(translateTree)}})
      .observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["placeholder","title","aria-label"]});};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
}
function setLang(l){try{localStorage.setItem("vt-lang",JSON.stringify(l))}catch(_){}location.reload()}

/* Lange Texte auf Englisch */
const HELP_EN=[
 {i:"plus",t:"The purple +",d:"The purple <b>+</b> at the bottom right holds <b>every way to add</b>: <b>I'm here right now</b>, <b>Add a single past gig</b> (multi-day too), <b>Paste a whole tour</b> and <b>Many dates at one venue</b>."},
 {i:"arena",t:"I'm here right now",d:"Purple <b>+</b> → <b>I'm here right now</b>: the app uses your location to find the venue you're in and asks: “Track venue: Olympiahalle”. <b>Track</b> opens the entry page – the date is already today, you just confirm the production. Allow location access once."},
 {i:"ticket",t:"Tour or single gig",d:"When adding a gig choose <b>Single gig</b> (only for this date) or <b>Start tour</b>. A running tour is pre-filled on every following entry – until you tap <b>Tour over</b>. You can also see your current tour in your profile."},
 {i:"inbox",t:"Add past dates",d:"Purple <b>+</b> → <b>Paste a whole tour</b> – copy tour dates from a website, email or tour plan as text, the app recognizes date, city and venue (even old venue names). For single jobs: <b>Add past gig</b> and <b>Save &amp; next</b>. Lots of separate dates at the same venue (e.g. a theatre or house job): <b>Many dates at one venue</b> (or open the venue → <b>Several dates</b>) – each row with its own date and production, or paste a list. You can use new venues right away; others see them once they have been reviewed (protection against wrong entries). New venues need an address with street and an exact map point (“Find exactly” or “On map”). Got the tour plan as PDF, Excel or photo? Tap <b>Read tour plan</b> – days off, travel and setup days are left out automatically. If you add a venue that already exists (spelled differently), the app asks; duplicate venues in your list can be merged in the Venues tab. Date formats like 15.03.2026, 03/15/26 or “Mar 15” are recognized; if a venue is missing, create it right while checking."},
 {i:"map",t:"Map",d:"Purple dots are your venues, the number shows how many are in that city. <b>Grey dots</b> are venues you haven't been to yet – from colleagues or the directory of big venues. Zoom in to see streets and the exact location. At the top: search (city, venue or a whole country – lists all its venues A–Z), map style and “Nearby”."},
 {i:"arena",t:"Venue list",d:"All your venues by country, sortable by <b>most gigs</b> or <b>A–Z</b>. Expand a venue to see every gig; the people icon lets you add colleagues afterwards – for one show or per person for the whole tour. Under <b>Productions</b> you see every tour and can show it on the map."},
 {i:"users",t:"Friends & crew",d:"If a colleague isn't in the app yet, tap <b>Colleague not in the app yet</b> under crew and invite them – when they join, link your shows with one tap. Under <b>Friends</b> you'll find suggestions for colleagues you may know. Tap your name at the top → <b>Invite friends</b> sends your personal link (or show the <b>QR code</b>), e.g. via WhatsApp. When adding a gig, pick under <b>Crew</b> who was there – your colleague gets a notification and can copy the gig with one tap. Everyone keeps their own list."},
 {i:"users",t:"Friends on the road",d:"The third tab shows where your friends worked in the last 10 days. Tap to jump to the venue on the map."},
 {i:"edit",t:"Editing shows",d:"Every show has a <b>pencil</b>: change or delete date, venue, production or note. In a tour, <b>+ Show</b> adds more dates – even after the tour has ended. Add multi-day jobs like festivals at once with the <b>to</b> date."},
 {i:"route",t:"Tour route & kilometres",d:"Your current tour appears as a line on the map (played solid, upcoming dashed) – toggle it with the eye. Every production shows the road kilometres driven. Filter productions by <b>tours</b> and <b>one-off jobs</b>. When a tour is over you can <b>share it as an image</b> with route and numbers (post or story) – right after “Tour over” or later in the tour under productions."},
 {i:"star",t:"Achievements",d:"In your profile under <b>Achievements</b>: badges for venues, shows, tours, countries, cities, friends, kilometres and more – up to 6 levels. New levels appear for your friends in <b>Friends on the road</b>, where they can give a <b>thumbs up</b>."},
 {i:"clock",t:"Year in review",d:"From 1 December your profile has <b>Your year</b>: shows, kilometres, venue of the year, crew and busiest month – also as an image to share. Past years any time."},
 {i:"bell",t:"Notifications",d:"The bell at the top shows friend requests, when someone adds you as crew, new achievements and replies to your feedback. Delete single notifications with ✕."},
 {i:"inbox",t:"Feedback & what's new",d:"Use the <b>Feedback</b> button on the map to send ideas or bugs, screenshot welcome – once it's fixed you get a message. Tap the <b>version number</b> next to the name at the top to see what's new."},
 {i:"camera",t:"Profile",d:"Tap your name at the top: profile picture, trade, qualifications, employment (freelance, company or both), hometown, Instagram and “About me”. The bar shows what's still missing. Friends see your profile, your numbers and your tours together – strangers only name and picture."},
 {i:"users",t:"Crew notes",d:"Tap a venue → tab <b>Crew notes</b>: loading dock, power, nightliner, rigging height and tips from colleagues who worked there. Anyone with a gig there can add and rate with ✓/✗ – your username is shown. Entries with many “not correct” votes are deleted automatically. Your <b>private notes</b> are still only visible to you."},
 {i:"settings",t:"Privacy & data",d:"Crew notes are visible to everyone, with your username. Others only see the name and location of your venues as a grey dot. Gigs and productions are only visible to confirmed friends – notes to nobody. You can download a backup in the settings."},
 {i:"globe",t:"Install as an app",d:"iPhone: in Safari tap <b>Share → Add to Home Screen</b>. Android: in the Chrome menu <b>Install app</b>. The app works offline too – entries are saved as soon as you're back online."}
];
const ONBOARD_EN=[
 {i:"arena",t:"Welcome to Venue Tracker",d:"Collect every venue you've worked in – with tour, date and crew. A quick overview in a few steps."},
 {i:"pin",t:"A gig in seconds",d:"At the venue, just tap the purple <b>+</b>. The app recognises the venue by your location – you only confirm. Festival over several days? Just pick a <b>to</b> date."},
 {i:"ticket",t:"Start a tour",d:"Choose <b>Start tour</b> on your first entry. After that the tour is pre-filled until you tap <b>Tour over</b>. Your route shows on the map, the kilometres driven at the production."},
 {i:"inbox",t:"Add past tours",d:"Purple <b>+</b> → <b>Paste a whole tour</b>: paste tour dates as text – the app recognises date, city and venue. Missing a venue? Create it once and use it for all dates there.<br><br>Lots of separate dates at <b>the same venue</b>? Tap the venue to open it → <b>Several dates</b>: enter date and production row by row and save them all at once."},
 {i:"edit",t:"Everything stays editable",d:"Use the <b>pencil</b> on any show to change date, venue or production. <b>+ Show</b> adds to tours later on."},
 {i:"search",t:"Map & search",d:"Purple dots are your venues, grey ones your colleagues'. Search for a city, venue, address or <b>country</b> at the top – unknown venues are found online too."},
 {i:"users",t:"Bring your crew",d:"In your profile: <b>Invite friends</b> by link or <b>QR code</b>. Under <b>Crew</b> you mark who was with you – <b>Friends on the road</b> shows where your friends are working."},
 {i:"star",t:"Achievements",d:"Earn badges for venues, shows, tours, countries and more – from bronze to legend. Friends see new levels and can give you a <b>thumbs up</b>. From 25 December your <b>year in review</b> is waiting."},
 {i:"camera",t:"Almost done!",d:"Quickly fill in your <b>profile</b> – picture, trade and qualifications. The full guide is always available in the settings."}
];
const CHANGELOG_EN={
 "0.10.42":["Crew notes now belong to exactly one venue – even if another venue is right next door (e.g. Wiener Stadthalle D and F)"],
 "0.10.41":["Faster start: the map only reloads venues when something has changed and needs much less data – handy with bad reception on tour"],
 "0.10.40":["“Venue has a new name?” now works for every venue on the map – even if you haven’t been there yourself"],
 "0.10.39":["Cleaner map: every venue now appears only once – instead of once for every colleague who worked there. Your own venues and gigs stay unchanged"],
 "0.10.37":["New: crew notes – loading dock, power, nightliner, rigging height and tips from colleagues who worked in the venue. With “correct”/“not correct”, nonsense disappears automatically","Venues now open in their own window with three tabs: Gigs, Crew notes and Private notes","After adding a gig: 2 quick questions for the next crew (skippable)"],
 "0.10.30":["Map back to its familiar look (country highlighting removed)"],
 "0.10.24":["Better search: exact matches first, no random mid-word hits, abbreviations like FFM, HH or NYC"],
 "0.10.23":["Closing an achievement in a profile takes you back to the profile"],
 "0.10.22":["Different halls at the same place (e.g. Stadthalle D and F) are no longer merged"],
 "0.10.21":["Settings: notification choices now collapsible"],
 "0.10.20":["Terms of use – at the bottom of the settings"],
 "0.10.19":["Small improvements to reports"],
 "0.10.18":["Report and block users – at the bottom of their profile","Manage blocked users in Settings → Account"],
 "0.10.17":["New profile design as a business card: banner matching your trade, stats at a glance","Pick your own banner in “Edit profile”"],
 "0.10.16":["Smooth transitions when switching tabs at the bottom"],
 "0.10.15":["New switches for tour route and notifications"],
 "0.10.14":["Notifications: settings load reliably"],
 "0.10.13":["Notifications on your phone: turn them on/off in the settings and choose what for (friend requests, added to a show, friend in your city, everything else)"],
 "0.10.12":["Offline notice: without a connection you see at the top that your entries will be saved once you are back online"],
 "0.10.11":["Phone: large windows stay below the status bar and above the tab bar"],
 "0.10.10":["Scrollbars in purple to match the design"],
 "0.10.9":["On desktop too: header without version number and username"],
 "0.10.8":["Profile picture at the top now as big as the bell and settings"],
 "0.10.7":["Phone: tidier header – no version number or username. “What’s new” is now in the settings"],
 "0.10.6":["iPhone: header sits a little lower, out of the iOS blur strip"],
 "0.10.5":["Windows no longer reappear as a ghost after closing"],
 "0.10.4":["Windows now close smoothly"],
 "0.10.3":["Feedback button and legend no longer overlap at the bottom left"],
 "0.10.2":["Windows no longer flash briefly when closing"],
 "0.10.1":["Windows now open and close much more smoothly"],
 "0.10.0":["New window design: all windows now float as a card in the middle and grow out of the button you tapped"],
 "0.9.99":["The “+” menu now opens out of the plus button and shrinks back into it"],
 "0.9.98":["Map legend no longer hidden behind the bar"],
 "0.9.97":["New bottom bar: the active tab sits in a pill that glides when you switch – or swipe your finger along the bar"],
 "0.9.96":["The “Welcome to venuetracker.de” notice now appears only once"],
 "0.9.95":["No more duplicate notifications: achievements only once (also on phone + PC), multi-day gigs send one note, old duplicates are merged"],
 "0.9.94":["Faster start: colleagues’ venues are only loaded when new or changed"],
 "0.9.93":["Colleagues’ venues load faster: all parts at once instead of one after another"],
 "0.9.92":["Tour import: save button counts only ticked dates"],
 "0.9.90":["Tours: “More dates from file / list” – upload a new tour plan, dates already saved are skipped"],
 "0.9.89":["Admin area on phones: nothing cut off anymore"],
 "0.9.88":["Smoother map on phones: coast shadow uses far less graphics memory"],
 "0.9.87":["New venue: clearer warning when the venue already exists – so each hall is on the map only once"],
 "0.9.86":["Friends tab: “People you may know” – suggestions from your friends’ friends","If a venue isn’t approved, you now get a message with the reason"],
 "0.9.85":["Grey dots now appear one zoom level earlier"],
 "0.9.84":["Cleaner map: grey dots (colleagues were here) only appear once you zoom in further"],
 "0.9.83":["Settings: removed the duplicate “Friends” button – friends have their own tab"],
 "0.9.82":["Profile tidied up: friends, invites and QR code are now in the “Friends” tab"],
 "0.9.81":["iPhone: second fix for the blurred header"],
 "0.9.80":["iPhone: header no longer blurred by the iOS top-edge blur"],
 "0.9.79":["The app no longer bounces along when swiping the map on iPhone"],
 "0.9.78":["Top icons (bell, settings, map buttons) now pixel-sharp on phones"],
 "0.9.77":["Map search bar now crisp instead of frosted"],
 "0.9.76":["“Friends” tab centred on desktop"],
 "0.9.75":["New “Friends” tab in the bottom bar: friend list, requests, search and invites in one tap"],
 "0.9.74":["One-time tip: a username your colleagues recognise helps friends find you"],
 "0.9.73":["Username tip now also under “Edit profile”"],
 "0.9.72":["Username tip: a name your colleagues recognise helps friends find you"],
 "0.9.71":["You now see all of your friends’ achievements – with level and progress, just like your own"],
 "0.9.70":["Colleagues’ achievements now look like your own: with name, level and progress – tap to see the levels"],
 "0.9.69":["Tap a name to open the profile – in notifications and “Friends on the road”"],
 "0.9.68":["Admin: new “Same place” tab for differently named venues at the same spot"],
 "0.9.67":["Map zooms and pans much more smoothly","Typing in the search responds instantly – suggestions follow right after","Colleagues’ venues load faster"],
 "0.9.66":["Note when adding new venues: only enter the place – festivals are productions"],
 "0.9.65":["Admin: add, edit and delete venues in the directory by hand"],
 "0.9.64":["Much faster start – especially with poor reception at the venue: the app now loads straight from your phone’s storage","New versions load in the background; a small notice shows when one is ready"],
 "0.9.63":["Venue renamed? Report the new name right at the venue – once reviewed, it changes for everyone","Search also finds venues by their former name"],
 "0.9.62":["Admin: new “Spelling” tab for city names with typos"],
 "0.9.61":["Search is much faster (especially on phones)","Half-typed words with c are found again (“münc” → München)","If a city matches exactly, similarly spelled ones are no longer shown next to it"],
 "0.9.60":["Preparing the move to the new address venuetracker.de: notice in the app, automatic forwarding, nothing gets lost"],
 "0.9.59":["Read tour plan: dates like “17-Apr-23”, plans with the weekday before the date, week/show numbers, theatre plans (preview, premiere, one-day load-in) and holidays are now recognised correctly"],
 "0.9.58":["Tidier venue view: note on top, then “Past productions”, “Shows” and “Log a show” to expand"],
 "0.9.56":["Tidier venues: a venue's productions are collapsed under “Past productions”"],
 "0.9.55":["Venue note: write it right in the venue under “Venue note” – loading dock, parking, catering … Collapsed to one line"],
 "0.9.54":["New venues from colleagues now appear without reloading – when you return to the app and every 10 minutes"],
 "0.9.53":["Legal notice (Impressum) added","Fonts now load with the app itself (no longer from Google) – better for privacy"],
 "0.9.52":["Privacy policy in settings and on the login screen","Delete account: settings → at the bottom – removes all your data (backup first if you like)"],
 "0.9.51":["“Many dates at one venue” now looks like normal logging – choose: one production over several days or several productions"],
 "0.9.50":["Fewer duplicate venues: when tracking on site, venues already in the app come before map results, and the app asks before creating a venue that may already exist"],
 "0.9.49":["“Log a show here” on the map: now with from–to for several days"],
 "0.9.48":["Your year 2026 is here: the year in review is now always available from 1 December"],
 "0.9.47":["Crew: add colleagues who aren't in the app yet by name and invite them right away – when they join, link your shows with one tap","Friends: suggestions for colleagues you may know (mutual friends, same company, same trade)","After a tour plan import: “Who else was there?”","First steps: “Find 3 colleagues” · new achievement “Talent scout” for invited colleagues"],
 "0.9.46":["New trades: costume & styling (costume, make-up artist, hair), set construction, stagehand, Steadicam operator, gallery tech, project management, local technical director, producer, director, assistant director, choreographer, artist liaison"],
 "0.9.45":["Trades reorganised and more specific: e.g. lighting operator, audio FOH, UHF, playback operator, vision mixer, media server & playback, technical director, promoter"],
 "0.9.43":["Trades in your profile are grouped (lighting, audio, video, rigging & stage …) – tap to expand"],
 "0.9.42":["New trades: lighting systems tech and audio systems tech"],
 "0.9.41":["Read tour plan: calendar views too (month as heading, “1 THU …”, several months side by side) and dark screenshots","“CITY | VENUE #1” is picked out of notes; load-in, production, rehearsal, pre-rigging days and holidays are skipped"],
 "0.9.40":["Year in review in story format: fills the whole screen on Instagram – with a map of your route","Sharing as a post (4:5) still works"],
 "0.9.39":["Read tour plan: scanned PDFs and Excel/CSV lists too","Skipped days (off, travel, setup …) can be viewed and added with one tap","English city names, “Frankfurt” without “am Main” and photo reading errors are recognized","Pick a venue once – it's used for the other days in the same city","Tours over New Year without a year: January dates go into the new year"],
 "0.9.38":["Read a tour plan from PDF, Excel or photo: “Add past tour” → “Read tour plan” – show dates are detected, days off, travel and setup left out","Deleted by mistake? After deleting a show or venue you get “Undo” for 6 seconds","Better search: recent searches, highlighted matches, your own tours, help when nothing is found"],
 "0.9.37":["You can use new venues right away – others see them once they have been reviewed. This keeps the shared map clean","Suggestions now find venues in any word order (“Stadthalle Wien” → “Wiener Stadthalle”)"],
 "0.9.36":["New venues now need an address with street and an exact map point – so every venue sits in the right place","Address search keeps working when the map service is down","Delete a venue right inside the venue"],
 "0.9.35":["Duplicate venues: when adding, the app asks whether you mean an existing venue (different spelling)","Merge duplicate venues in the Venues tab","Trade: Props and Kinetics (automation), qualifications: SQQ2 level 1–3, event rigging specialist","Closing a friend's profile returns to the friends list"],
 "0.9.34":["Tour completed: share finished tours with route, shows, cities, countries and kilometres as an image – as post or story","Guide brought up to date","First steps: read the guide instead of tour and friend"],
 "0.9.33":["All ways to add something are now under the purple + (the buttons in the Venues tab have moved)"],
 "0.9.32":["Plus button with choices: I'm here, add a past show, paste a whole tour, many dates at one venue","“First steps” checklist for new users","Short tips on your first visit of a section","Profile progress in your own profile","Example in the tour import, tidier settings"],
 "0.9.31":["Faster map with many colleague venues","Less data usage on updates: map data and libraries stay cached","Profile badges “App developer” and “Pioneer”"],
 "0.9.30":["Add many separate dates at one venue at once – each with its own date and production, also as a pasted list"],
 "0.9.29":["“What's new”: a short overview of new features after an update"],
 "0.9.28":["Filter productions: all, tours or one-off jobs","Multi-day jobs: add e.g. a festival over several days at once with a “to” date"],
 "0.9.27":["Achievements show up for friends in “Friends on the road” – with a thumbs-up that arrives as a notification"],
 "0.9.26":["New achievement levels also show up as a notification"],
 "0.9.25":["Achievements in your profile: badges with up to 6 levels for venues, shows, tours, countries, cities, friends, kilometres and more – with a notice when you reach a new one"],
 "0.9.24":["Faster: venue list builds details only when opened, quicker page load, fewer duplicate requests"],
 "0.9.23":["Venues without shows (e.g. after deleting the last entry) turn grey on the map and no longer count in your numbers"],
 "0.9.22":["Tour import: venues with generic names (e.g. “Arena”) are no longer suggested in the wrong city"],
 "0.9.21":["QR code to invite friends: a colleague scans it with the phone camera and lands right on your invite (also as an image to share)"],
 "0.9.20":["Feedback: you get a message in the app as soon as your feedback has been dealt with"],
 "0.9.19":["Removed the “Leaflet” label on the map, map source only as a small ⓘ"],
 "0.9.18":["Removed the zoom buttons on the map (they overlapped the +)"],
 "0.9.17":["Profile: number of tours as a fourth figure"],
 "0.9.16":["Keyboard: Tab jumps from field to field (Shift+Tab back), focus stays in the open window"],
 "0.9.15":["Map search: entering a country (also UK, USA, England …) lists all its venues alphabetically"],
 "0.9.14":["Tour import: a newly created venue can be picked directly for the following dates – or applied to all dates in that city with one tap"],
 "0.9.13":["Tour import recognises more date formats: US dates (MM/DD/YY), ISO, “Dec 5, 2026”, “5th December” – with a day/month switch"],
 "0.9.12":["Edit tours afterwards: “+ Show” adds more shows, also to finished tours"],
 "0.9.11":["Edit a single show: change date, venue, production and note (pencil icon in the tour and at the venue)"],
 "0.9.10":["Add a show: venues the app doesn't know yet (e.g. Cardiff, Glasgow) are now found online"],
 "0.9.9":["Faster zooming and panning on the map","Tour import no longer creates new venues twice"],
 "0.9.8":["Running tour is shown on the map as a route (done solid, upcoming shows dashed)","Kilometres driven for every production (road route)","Tour route can be shown or hidden (eye icon on the map or in settings)"],
 "0.9.7":["Year in review “Your year”: shows, kilometres, venue of the year, crew, busiest month – as an image to share. The current year unlocks on 25 December, past years any time (profile & settings)"],
 "0.9.6":["Tour import: create a missing venue right while reviewing – with address and exact map point"],
 "0.9.5":["Map search: own suggestion list with cities, venues and addresses – now works in every browser"],
 "0.9.4":["Profile: self-employed and/or at a company (with company name)"],
 "0.9.3":["Language selection: German and English (settings)"],
 "0.9.2":["Add crew per person and show: e.g. Fabian the whole tour, Simon only 2 shows"],
 "0.9.1":["Add colleagues for single shows of a tour – one tick per show"],
 "0.9.0":["Version number and this “What's new” list next to the name","Feedback button on the map – with text and screenshot","Instagram name in the profile","Edit productions: rename, merge, tour/single gig, delete","See friends of friends in profiles and send requests","Guide in the settings and introduction for new users","Gigs together grouped by tour","“On tour right now” in profiles and the friends list","Crew is no longer pre-selected automatically"],
 "0.8.0":["Paste several dates at once – tour dates as text","Quick entry with “Save & next”","Over 115 venues also found by their old names (e.g. O2 World)","Add colleagues afterwards for one show or the whole tour","Sort venues: most gigs or A–Z","Venue search right in the import"],
 "0.7.0":["Profiles with picture, trade, qualifications, hometown and “About me”","Friends' profiles with gigs together","Invite links: one tap and you're friends","Fixed a stripe on the atlas map"],
 "0.6.0":["Directory of 269 big venues across Europe","City names only when zooming in","Notifications with “Add to mine”","Monochrome icons instead of emojis"],
 "0.5.0":["Usernames","Search friends and friend requests","Crew: mark colleagues on a gig","“Friends on the road” tab","Colleagues' venues as grey dots on the map"],
 "0.4.0":["Track a venue by location with the +","Running tour pre-filled on every entry","Single gig or tour","Exact address points for all venues"],
 "0.3.0":["Atlas map like the first version, streets when zooming in","Dark design throughout"],
 "0.2.0":["Import of existing data and backup download","Detailed error messages on import","Map tiles from OpenStreetMap"],
 "0.1.0":["First version as a web app: map, venues, tours, login, works offline"]
};
Object.assign(I18N_EN,{"Profil-Banner":"Profile banner","„Automatisch“ passt sich deinem ersten Gewerk an.":"“Automatic” follows your first trade."});
Object.assign(I18N_EN,{"Melden":"Report","Blockieren":"Block","Blockierte Nutzer":"Blocked users","Blockierung aufheben":"Unblock","Aufheben":"Unblock","Was ist los?":"What's wrong?","Details":"Details","Was ist passiert?":"What happened?","Meldung senden":"Send report","Beleidigung oder Belästigung":"Insults or harassment","Unangemessenes Profilbild oder Text":"Inappropriate profile picture or text","Fake-Profil oder Spam":"Fake profile or spam","Etwas anderes":"Something else","Du hast niemanden blockiert.":"You haven't blocked anyone.","Dieses Profil ist nicht verfügbar.":"This profile is not available.","Bitte einen Grund auswählen":"Please choose a reason","Danke für deine Meldung – wir schauen uns das an.":"Thanks for your report – we'll look into it.","Diese Personen sehen dich nicht in der Suche und können dir keine Anfragen schicken.":"These people don't see you in search and can't send you requests."});
Object.assign(I18N_EN,{"Nutzungsbedingungen":"Terms of use"});
Object.assign(I18N_EN,{"Mit „Registrieren“ akzeptierst du die":"By tapping “Sign up” you accept the","und die":"and the","Datenschutzerklärung":"privacy policy"});
Object.assign(I18N_EN,{"Crew-Notizen":"Crew notes","Private Notizen":"Private notes","Crew-Notiz ergänzen":"Add crew note","Anfahrt & Laden":"Access & loading","Strom & Rigging":"Power & rigging","Für die Crew":"For the crew","Tipps":"Tips","Ladezone":"Loading dock","Anzahl Docks":"Number of docks","Sattelzug bis ans Tor":"Semi-trailer to the door","Nightliner-Parkplatz":"Nightliner parking","Stromanschlüsse für Nightliner":"Shore power for nightliners","Größter Stromanschluss":"Largest power supply","Rigging-Punkte":"Rigging points","Max. Rigging-Höhe":"Max. rigging height","Catering":"Catering","Duschen":"Showers","WLAN für die Crew":"Wi-Fi for the crew","Andere Angabe":"Other answer","Kurz 2 Fragen für die Crew":"2 quick questions for the crew","Überspringen":"Skip","Mehr eintragen …":"Add more …","Noch keine Crew-Notizen zu dieser Halle.":"No crew notes for this venue yet.","Noch keine Crew-Notizen möglich.":"Crew notes not possible yet.","Crew-Notizen gibt es, sobald die Halle geprüft und freigegeben ist.":"Crew notes become available once the venue has been reviewed and approved.","Crew-Notizen gehören fest zu einer Halle. Sobald deine Venue geprüft und freigegeben ist, kannst du hier welche eintragen.":"Crew notes belong to exactly one venue. Once your venue has been reviewed and approved, you can add some here.","Von Kolleg*innen, die hier gearbeitet haben. Deine privaten Notizen sieht nur du.":"From colleagues who worked here. Only you can see your private notes.","Nur für dich sichtbar – niemand sonst sieht diese Notizen.":"Only visible to you – nobody else sees these notes.","Notiz zur Venue schreiben":"Write a note about the venue","Rampe":"Ramp","LKW-Docks":"Truck docks","Ebenerdig":"Ground level","Lastenaufzug":"Freight elevator","Kran":"Crane","Ja":"Yes","Nein":"No","Nur nach Absprache":"By arrangement only","Keiner":"None","Vor Ort":"On site","Extern":"External","Keins":"None","Meter":"Metres","Fuß & Zoll":"Feet & inches","Löschen":"Delete"});
