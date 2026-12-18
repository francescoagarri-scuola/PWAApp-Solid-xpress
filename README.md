# Solid Xpress

App PWA di rivendita di oggetti usati (tema D), progetto individuale di Informatica, classe 5G, a.s. 2026-2027.

**App online:** https://francescoagarri-scuola.github.io/PWAApp-Solid-xpress/

## Cosa fa
Mostra i dati del database organizzati secondo le entità dell'E/R. L'app è installabile su telefono e PC e funziona anche offline.

| Pagina | Percorso | Contenuto |
|---|---|---|
| Home | `#/` | Presentazione, categorie con numero di articoli, ultimi articoli |
| Categoria | `#/categoria/NOME[/ID_SOTTOCATEGORIA]` | Articoli di una categoria o sottocategoria, con ordinamento |
| Dettaglio | `#/articolo/ID` | Foto, dati, venditore, messaggi con risposte, chi l'ha salvato, ordini, articoli simili |
| Venditore | `#/venditore/ID` | Profilo, valutazione media, articoli in vendita, recensioni ricevute |
| Ricerca | `#/cerca` | Testo, categoria, condizione, stato, fascia di prezzo, ordinamento per prezzo o data |
| Ordini | `#/ordini` | Ordini con articoli, pagamenti, spedizioni e recensioni |

## Grafica
Tema scuro o chiaro in automatico secondo il dispositivo, pagina iniziale con presentazione animata, categorie a riquadri, animazioni alla comparsa degli elementi (disattivate se il sistema chiede meno movimento), menu in basso sul telefono. Le foto in `img/` sono segnaposto generati: per usare foto vere si sostituiscono i file e si aggiorna la colonna `url` della tabella `foto` (e il file `data/foto.json`).

## Diagramma E/R
Il diagramma è in [`docs/schema_ER_corretto.pdf`](docs/schema_ER_corretto.pdf), insieme alle relazioni e alle cardinalità.

## Struttura
- `index.html`, `css/style.css`, `js/app.js`: interfaccia e logica (JavaScript puro, nessun framework)
- `sql/`: script per creare il database su Supabase (tabelle, sola lettura, dati di esempio)
- `js/config.js`: indirizzo del progetto Supabase e chiave pubblica
- `data/`: ripiego se il database non risponde, un file JSON per ogni entità (`articoli`, `venditori`, `acquirenti`, `ordini`, ...) e uno per ogni relazione N:N (`salva`, `contiene`). I dati sono inventati
- `img/`: foto di esempio (SVG segnaposto)
- `manifest.json`, `service-worker.js`, `icons/`: parte PWA

## Database
L'app legge i dati da un database Postgres su Supabase tramite l'API REST (solo lettura). Se il database non è raggiungibile, usa i file JSON in `data/`; in fondo alla pagina è indicata la fonte dei dati. Le tabelle sono create con gli script in `sql/`, da eseguire nell'ordine 01, 03, 02 nell'SQL Editor di Supabase.

## Come il database diventa JSON
Ogni entità è un file con gli attributi dell'E/R, con questi nomi esatti. Le relazioni 1:N sono rappresentate con una chiave esterna nel file dell'entità con cardinalità (1,1), che ha il nome della chiave a cui rimanda: per esempio `id_venditore` in `articoli.json` e `CF_acquirente` in `ordini.json`. Gli attributi composti (`nominativo`, `indirizzo`) sono oggetti annidati. Le relazioni N:N hanno una tabella propria con le due chiavi e gli attributi della relazione.

## Eseguire in locale
Servono un server statico, perché il service worker non funziona aprendo il file direttamente:
```
python3 -m http.server 8000
```
Poi aprire http://localhost:8000. Dopo aver modificato un file dell'app, aumentare `CACHE_VERSION` in `service-worker.js`.

## Uso dell'IA
Il codice dell'app (PWA, pagine, dati di esempio) è stato scritto con l'aiuto di un'IA, come dichiarato nel log settimanale.
