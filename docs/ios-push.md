# Mitteilungen in der iPhone-App – was noch zu tun ist

Vorbereitet (Zweig `native-push`, noch nicht live):
- `supabase/push_apns.sql` – Tabelle für iPhone-Gerätecodes, Anmelden/Abmelden, Auslöser, Schalter `app_flags.apns`
- `supabase/functions/push-send/index.ts` – verschickt zusätzlich über Apple (APNs); ohne Schlüssel werden iPhones übersprungen
- `push.js` – Einstellungen und einmalige Frage nutzen in der iPhone-App das Capacitor-Plugin; solange `apns` = false, bleibt der Hinweis „kommt mit dem nächsten Update“

## 1. Apple (Max, sobald das Entwicklerkonto freigeschaltet ist)
1. developer.apple.com → Account → Certificates, IDs & Profiles → **Keys** → „+“
2. Name z. B. „Venue Tracker Push“, Haken bei **Apple Push Notifications service (APNs)** → Continue → Register
3. **.p8-Datei herunterladen** (geht nur ein einziges Mal!) und die **Key ID** notieren
4. Die **Team ID** steht unter Account → Membership details

## 2. Supabase (Max – den Schlüssel nie in den Chat kopieren)
Dashboard → Edge Functions → **Secrets** → vier Einträge:
- `APNS_KEY_P8` = kompletter Inhalt der .p8-Datei (inkl. BEGIN/END-Zeilen)
- `APNS_KEY_ID` = Key ID
- `APNS_TEAM_ID` = Team ID
- `APNS_BUNDLE_ID` = `de.venuetracker.app`

## 3. Xcode (zusammen)
1. Signing & Capabilities → Team = bezahltes Team
2. „+ Capability“ → **Push Notifications**
3. AppDelegate.swift: die zwei Weiterleitungen für Capacitor ergänzen (didRegisterForRemoteNotificationsWithDeviceToken / didFailToRegister…)
4. Neu bauen, auf dem iPhone testen

## 4. Einschalten (Claude, nach Test)
1. `supabase/push_apns.sql` einspielen (vorher prüfen, dass `notify_push` in der Datenbank noch der Fassung aus push.sql entspricht)
2. Edge Function `push-send` im Dashboard mit der neuen index.ts aktualisieren
3. Zweig `native-push` veröffentlichen
4. Test: DemoFreund schickt DemoCrew eine Freundschaftsanfrage → Mitteilung auf dem iPhone
5. `update public.app_flags set value = 'true' where key = 'apns';`
