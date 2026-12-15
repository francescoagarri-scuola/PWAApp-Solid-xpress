# Solid Xpress

App PWA di rivendita di oggetti usati (tema D), progetto individuale di Informatica, classe 5G, a.s. 2026-2027.

**App online:** https://francescoagarri-scuola.github.io/PWAApp-Solid-xpress/

## Cosa fa
Mostra i dati del database organizzati secondo le entità dell'E/R. L'app è installabile su telefono e PC e funziona anche offline.

| Pagina | Percorso | Contenuto |
|---|---|---|
| Elenco | `#/` | Tutti gli articoli, con foto, prezzo, categoria e stato |
| Dettaglio | `#/articolo/ID` | Foto, dati, venditore, messaggi con risposte, chi l'ha salvato, ordini |
| Ricerca | `#/cerca` | Ricerca per testo, con filtri per categoria, condizione e stato |
| Ordini | `#/ordini` | Ordini con articoli, pagamenti, spedizioni e recensioni |

## Diagramma E/R
Il diagramma è in [`docs/schema_ER_corretto.pdf`](docs/schema_ER_corretto.pdf), insieme alle relazioni e alle cardinalità.

## Struttura
- `index.html`, `css/style.css`, `js/app.js`: interfaccia e logica (JavaScript puro, nessun framework)
- `data/`: un file JSON per ogni entità (`articoli`, `venditori`, `acquirenti`, `ordini`, ...) e uno per ogni relazione N:N (`salva`, `contiene`). I dati sono inventati
- `img/`: foto di esempio (SVG segnaposto)
- `manifest.json`, `service-worker.js`, `icons/`: parte PWA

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
