# Massage-Kalender

Ein Adventskalender für Massage-Minuten. Jedes geöffnete Türchen schreibt Minuten gut,
eingelöste Massagen werden abgezogen, nichts verfällt. Die Türchen werden bei jedem Laden
und nach jedem Öffnen neu gemischt. Hinter jedem Türchen wartet ein Foto von einem Elch,
einer Kuh oder einem Golden Retriever.

Ohne Supabase-Zugang läuft die Seite im Demo-Modus (Daten nur im Browser).

## Einrichtung (einmalig, ca. 15 Minuten)

1. **Supabase-Projekt anlegen** auf [supabase.com](https://supabase.com) (kostenloser Plan, Region Frankfurt).
2. **Datenbank anlegen:** In `supabase/schema.sql` ganz unten deine E-Mail eintragen, dann den
   ganzen Inhalt im Supabase *SQL Editor* ausführen.
3. **Zwei Logins anlegen:** *Authentication > Users > Add user > Create new user*, für dich und
   für sie, jeweils mit „Auto Confirm User“.
4. **Selbst-Registrierung abschalten:** *Authentication > Sign In / Providers > Email*:
   „Allow new users to sign up“ ausschalten. So kann sich niemand sonst ein Konto anlegen.
5. **Zugang eintragen:** *Project Settings > API*: Project URL und den `anon`/`publishable` Key
   in `config.js` eintragen. Beide dürfen öffentlich sein, die Daten schützen Login und die
   Regeln aus `schema.sql`. Den `service_role`/`secret` Key **niemals** eintragen.
6. **Auf ihr iPhone:** Seite in Safari öffnen, anmelden, Teilen > „Zum Home-Bildschirm“.
   Sie bleibt dort angemeldet. Wenn Safari das Passwort speichert, füllt Face ID es aus.

## Tierfotos

Die Action **Tierfotos laden** (*Actions > Tierfotos laden > Run workflow*) holt frei lizenzierte
Fotos von Wikimedia Commons nach `images/tiere/`, mit Urheber und Lizenz in `images/tiere.json`.
Die Angaben stehen auch unter jedem Foto auf der Seite.

Ein Foto gefällt nicht? Dateinamen in `images/ausschliessen.txt` eintragen und committen,
dann ersetzt die Action es automatisch. Alle Fotos siehst du in den Einstellungen unter
„Alle Fotos ansehen“. Solange keine Fotos da sind, zeigt die Seite Zeichnungen.

## Einstellungen

Nur Admins (E-Mails in der Tabelle `admins`) sehen den Button „Einstellungen“. Dort:

- Startdatum des Kalenders
- Minuten pro Tag: Standard und pro Monat entweder **fest** oder als **Bereich**.
  Im Bereich bekommt jeder Tag einen festen Zufallswert in 5-Minuten-Schritten.
  Die Minuten werden beim Öffnen festgeschrieben.
- Türchen wieder schließen: geöffnetes Türchen antippen, dann „Türchen wieder schließen“. Die Minuten werden wieder abgezogen.
- Datum simulieren (nur lokal zum Testen; die Datenbank lässt zukünftige Türchen trotzdem nicht zu)
