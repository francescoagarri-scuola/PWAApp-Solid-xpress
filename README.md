# Solid Xpress

App PWA di rivendita di oggetti usati (tema D), progetto individuale di Informatica, classe 5G, a.s. 2026-2027.

**App online:** https://francescoagarri-scuola.github.io/PWAApp-Solid-xpress/

## Cosa fa
Mostra i dati del database organizzati secondo le entità dell'E/R e permette di **registrarsi, pubblicare articoli con foto, salvare preferiti, scrivere e rispondere ai messaggi e fare ordini**. L'app è installabile su telefono e PC e, senza connessione, mostra i dati di esempio in sola lettura.

| Pagina | Percorso | Contenuto |
|---|---|---|
| Home | `#/` | Presentazione, categorie con numero di articoli, ultimi articoli |
| Categoria | `#/categoria/NOME[/ID_SOTTOCATEGORIA]` | Articoli di una categoria o sottocategoria, con ordinamento |
| Dettaglio | `#/articolo/ID` | Foto, dati, venditore, messaggi, preferito, carrello, chi l'ha salvato, ordini, articoli simili |
| Venditore | `#/venditore/ID` | Profilo pubblico, valutazione media, articoli in vendita, recensioni ricevute |
| Ricerca | `#/cerca` | Testo, categoria, condizione, stato, fascia di prezzo, ordinamento per prezzo o data |
| Ordini | `#/ordini` | Visitatore: ordini di esempio. Acquirente: i suoi ordini. Venditore: ordini ricevuti |
| Accedi / Registrati | `#/accedi`, `#/registrati` | Accesso con email e password; alla registrazione si sceglie il ruolo |
| Account | `#/account` | Dati personali (visibili solo al proprietario), preferiti (acquirente) o messaggi ricevuti e articoli (venditore) |
| Pubblica | `#/pubblica` | Solo venditori: modulo con foto (da 1 a 5), ridotte nel browser e caricate su Supabase Storage |
| Carrello | `#/carrello` | Articoli scelti, totali con spedizione, indirizzo di consegna, conferma dell'ordine |

### Ruoli
Un account ha **un solo ruolo**, scelto alla registrazione: **acquirente** (preferiti, messaggi, ordini) oppure **venditore** (pubblica articoli, risponde ai messaggi, vede gli ordini ricevuti). Per provare l'intero giro servono due account.

## Grafica
Tema scuro o chiaro in automatico secondo il dispositivo, pagina iniziale con presentazione animata, categorie a riquadri, animazioni alla comparsa degli elementi (disattivate se il sistema chiede meno movimento), menu in basso sul telefono. Le foto di esempio in `img/` sono segnaposto generati; le foto degli articoli pubblicati dagli utenti stanno su Supabase Storage.

## Diagramma E/R
Il diagramma aggiornato è in [`docs/schema_ER_v2.pdf`](docs/schema_ER_v2.pdf), insieme alle relazioni, alle cardinalità e alle note sulle scelte di progetto. La versione precedente resta in [`docs/schema_ER_corretto.pdf`](docs/schema_ER_corretto.pdf).

**Unica aggiunta al modello per gli account (versione 2):** l'attributo `user_id` (collegamento all'utente di Supabase Auth) su `VENDITORE` e `ACQUIRENTE`. È opzionale e unico: i dati di esempio non ce l'hanno.

## Struttura
- `index.html`, `css/style.css`: pagina e grafica
- `js/api.js`: collegamento a Supabase (dati, accesso, foto) senza librerie esterne
- `js/utente.js`: accesso, registrazione, account, pubblicazione
- `js/acquisti.js`: carrello, preferiti, messaggi, ordini
- `js/app.js`: lettura dei dati, pagine di consultazione, percorsi
- `js/config.js`: indirizzo del progetto Supabase e chiave pubblica
- `sql/`: script per creare il database su Supabase
- `data/`: ripiego se il database non risponde, un file JSON per ogni entità e per ogni relazione N:N. I dati sono inventati
- `img/`: foto di esempio (SVG segnaposto)
- `manifest.json`, `service-worker.js`, `icons/`: parte PWA

## Installare il database (Supabase)
Nell'**SQL Editor** di Supabase, eseguire gli script in questo ordine, uno alla volta:

1. `sql/01_tabelle.sql` crea le tabelle
2. `sql/03_dati.sql` inserisce i dati di esempio
3. `sql/02_sicurezza.sql` attiva le regole di sicurezza (lettura)
4. `sql/04_accesso_e_scrittura.sql` collega gli account ai profili, rende private le colonne personali, crea le funzioni di scrittura e il contenitore delle foto. Si può rilanciare senza problemi

Poi, in **Authentication → Sign In / Providers → Email**, disattivare **Confirm email**: il servizio di posta incluso in Supabase permette pochissime email all'ora e l'app è pensata per entrare subito dopo la registrazione.

## Sicurezza e privacy
La chiave nel browser (`sb_publishable_…`) è pensata per essere pubblica: **la sicurezza è nel database**, non nell'app. Non mettere mai in questo repository la password del database né la chiave `secret` / `service_role`.

- **Nessuna scrittura diretta sulle tabelle.** Gli utenti possono solo leggere; ogni modifica passa da funzioni del database (`crea_profilo`, `pubblica_articolo`, `imposta_preferito`, `scrivi_messaggio`, `rispondi_messaggio`, `crea_ordine`) che controllano chi è l'utente, validano i dati e applicano i limiti (50 articoli per venditore, 20 messaggi all'ora, 20 ordini al giorno).
- **Colonne private.** Di venditori e acquirenti l'app può leggere solo nome, cognome, data di iscrizione (e per i venditori città, provincia, valutazione). Email, telefono, indirizzo, partita IVA e `user_id` non sono leggibili da nessun altro; il proprietario li vede con `mio_profilo()`.
- **Dati personali veri solo del proprietario.** Un acquirente reale è visibile solo a sé stesso e ai venditori con cui ha scritto o ordinato. Ordini, pagamenti, spedizioni, messaggi e preferiti sono visibili solo a chi è coinvolto (il venditore non vede il pagamento). I dati di esempio restano pubblici.
- **Il database decide i prezzi.** `crea_ordine` rilegge prezzi e disponibilità dal database, blocca le righe contro ordini simultanei, scala le scorte e crea una spedizione per ogni venditore. Quello che invia il browser (prezzi, totali) non conta.
- **Foto.** Contenitore `foto-articoli`: massimo 3 MB, solo JPEG/PNG/WebP, ogni venditore può scrivere solo nella cartella con il proprio id. Il database accetta solo indirizzi di foto che puntano a quella cartella.
- **Testo degli utenti.** Tutto il testo scritto dagli utenti viene mostrato come testo semplice, mai come HTML.

### Scelte da conoscere
- **Codice fiscale dimostrativo.** Chi si registra non inserisce dati fiscali: il database assegna un codice di 16 caratteri che inizia per `DEMO`.
- **Pagamento simulato.** Non viene richiesto né salvato nessun dato di pagamento e non c'è nessun addebito. L'ordine risulta pagato con codice `SIM-<ordine>`.
- **Spedizione** fissa di 4,90 € per venditore; corriere e tracking sono dimostrativi.

## Limiti noti
Non sono previsti: modifica o cancellazione di un annuncio già pubblicato, scrittura di recensioni, aggiornamento dello stato di una spedizione, recupero della password. Si possono togliere articoli o utenti di prova dalla *Table Editor* di Supabase.

## Come il database diventa JSON
Ogni entità è un file con gli attributi dell'E/R, con questi nomi esatti. Le relazioni 1:N sono rappresentate con una chiave esterna nel file dell'entità con cardinalità (1,1), che ha il nome della chiave a cui rimanda: per esempio `id_venditore` in `articoli.json` e `CF_acquirente` in `ordini.json`. Gli attributi composti (`nominativo`, `indirizzo`) sono oggetti annidati. Le relazioni N:N hanno una tabella propria con le due chiavi e gli attributi della relazione.

## Eseguire in locale
Servono un server statico, perché il service worker non funziona aprendo il file direttamente:
```
python3 -m http.server 8000
```
Poi aprire http://localhost:8000. Dopo aver modificato un file dell'app, aumentare `CACHE_VERSION` in `service-worker.js` (e aggiungere alla lista dei file ogni nuovo file).

## Uso dell'IA
Il codice dell'app (PWA, pagine, logica di accesso e acquisti), gli script SQL e i dati di esempio sono stati scritti con l'aiuto di un'IA, come dichiarato nel log settimanale.
