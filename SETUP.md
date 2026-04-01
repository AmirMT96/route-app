# Route — Setup-Anleitung

Diese Anleitung beschreibt Schritt für Schritt, wie du die App lokal einrichtest.

---

## 1. Google Cloud Projekt einrichten

### 1.1 Projekt anlegen

1. Gehe zu [console.cloud.google.com](https://console.cloud.google.com/)
2. Klicke oben links auf das Projekt-Dropdown → **Neues Projekt**
3. Name: z.B. `Route App`
4. Klicke auf **Erstellen**
5. Warte bis das Projekt erstellt ist und wähle es aus

### 1.2 Google Calendar API aktivieren

1. Im Projekt-Dashboard: Gehe zu **APIs & Dienste** → **Bibliothek**
2. Suche nach **Google Calendar API**
3. Klicke auf das Ergebnis und dann auf **Aktivieren**

### 1.3 OAuth 2.0 Consent Screen konfigurieren

1. Gehe zu **APIs & Dienste** → **OAuth-Zustimmungsbildschirm**
2. Wähle **Extern** (es sei denn du hast eine Google Workspace Organisation)
3. Fülle aus:
   - App-Name: `Route`
   - Support-E-Mail: deine E-Mail
   - Autorisierte Domains: leer lassen (für lokale Entwicklung)
   - E-Mail-Adresse des Entwicklers: deine E-Mail
4. Klicke **Speichern und fortfahren**
5. Bei **Bereiche**: Klicke auf **Bereiche hinzufügen oder entfernen**
   - Suche nach `Google Calendar API` → wähle `.../auth/calendar.readonly`
   - Klicke **Aktualisieren** → **Speichern und fortfahren**
6. Bei **Testnutzer**: Klicke auf **Add users** → trage deine eigene Gmail-Adresse ein
7. Klicke **Speichern und fortfahren** → **Zurück zum Dashboard**

### 1.4 OAuth 2.0 Client ID erstellen

1. Gehe zu **APIs & Dienste** → **Anmeldedaten**
2. Klicke auf **+ Anmeldedaten erstellen** → **OAuth-Client-ID**
3. Anwendungstyp: **Webanwendung**
4. Name: `Route Web Client`
5. **Autorisierte JavaScript-Ursprünge** hinzufügen:
   - `http://localhost:5173`
6. **Autorisierte Weiterleitungs-URIs** hinzufügen:
   - `http://localhost:5173`
7. Klicke **Erstellen**
8. **Client-ID kopieren** — du brauchst sie im nächsten Schritt

---

## 2. OpenRouteService API Key

1. Gehe zu [openrouteservice.org](https://openrouteservice.org/)
2. Klicke auf **Sign Up** und erstelle einen kostenlosen Account
3. Nach der Anmeldung: Gehe zu deinem **Dashboard**
4. Erstelle einen neuen API Key (oder nutze den Standard-Key)
5. **API Key kopieren** — du brauchst ihn im nächsten Schritt

> **Hinweis:** Der kostenlose Plan erlaubt 2.000 Requests pro Tag. Die App cached Ergebnisse automatisch im localStorage, sodass du mit diesem Limit gut auskommst.

---

## 3. App starten

```bash
# Abhängigkeiten installieren
npm install

# Beispiel-Umgebungsvariablen kopieren
cp .env.example .env
```

Öffne die `.env`-Datei und trage deine Keys ein:

```
VITE_GOOGLE_CLIENT_ID=deine-client-id-hier.apps.googleusercontent.com
VITE_ORS_API_KEY=dein-openrouteservice-api-key-hier
```

Dann starte die App:

```bash
npm run dev
```

Die App läuft unter [http://localhost:5173](http://localhost:5173).

---

## Fehlerbehebung

### "Access blocked" beim Google Login
- Stelle sicher, dass deine E-Mail als Testnutzer im OAuth Consent Screen eingetragen ist
- Überprüfe, dass `http://localhost:5173` als autorisierter JavaScript-Ursprung eingetragen ist

### Keine Fahrzeit-Daten
- Prüfe, ob dein ORS API Key korrekt in der `.env`-Datei steht
- Überprüfe dein ORS Dashboard auf verbleibende Requests

### Termine werden nicht geladen
- Stelle sicher, dass die Google Calendar API aktiviert ist
- Prüfe in der Browser-Konsole (F12) auf Fehlermeldungen
