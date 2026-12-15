-- Solid Xpress: tabelle derivate dallo schema E/R (schema_ER_corretto.pdf).
-- Una tabella per ogni entita'; le relazioni 1:N diventano chiavi esterne
-- nella tabella col lato (1,1); le relazioni N:N (SALVA, CONTIENE) hanno una tabella propria.
-- Nomi in minuscolo e senza accenti (quantita', citta') per evitare problemi in Postgres.
-- Gli attributi composti sono "spianati": nominativo = nome + cognome, indirizzo = via, n_civico, cap, citta, provincia.

create table categoria (
  nome        text primary key,
  descrizione text
);

create table sottocategoria (
  id_sottocategoria text primary key,
  nome              text not null,
  descrizione       text,
  categoria         text not null references categoria(nome)          -- APPARTIENE_A
);

create table venditore (
  id_venditore       text primary key,
  cf                 text not null unique,                             -- seconda chiave candidata
  nome               text not null,
  cognome            text not null,
  mail               text not null,
  telefono           text,
  partita_iva        text,
  data_registrazione date not null,
  valutazione_media  numeric(2,1),                                     -- derivato: media dei voti ricevuti
  via text, n_civico text, cap text, citta text, provincia text
);

create table acquirente (
  cf                 text primary key,
  nome               text not null,
  cognome            text not null,
  mail               text not null,
  telefono           text,
  data_registrazione date not null,
  via text, n_civico text, cap text, citta text, provincia text
);

create table articolo (
  id_articolo        text primary key,
  titolo             text not null,
  descrizione        text,
  condizione         text not null check (condizione in ('nuovo','usato','ricondizionato')),
  prezzo             numeric(10,2) not null check (prezzo >= 0),
  quantita           integer not null default 1 check (quantita >= 0),
  id_sottocategoria  text not null references sottocategoria(id_sottocategoria),  -- RIENTRA_IN
  id_venditore       text not null references venditore(id_venditore),            -- PUBBLICA
  data_pubblicazione date not null,                                               -- attributo di PUBBLICA
  stato_annuncio     text not null check (stato_annuncio in ('attivo','venduto','sospeso'))  -- attributo di PUBBLICA
);

create table foto (
  id_foto     text primary key,
  url         text not null,
  ordine      integer not null default 1,
  didascalia  text,
  id_articolo text not null references articolo(id_articolo)            -- HA_FOTO
);

create table messaggio (
  id_messaggio     text primary key,
  testo            text not null,
  data_ora         timestamp not null,
  letto            boolean not null default false,
  id_articolo      text not null references articolo(id_articolo),      -- CORRELATO
  cf_acquirente    text not null references acquirente(cf),             -- SCRIVE
  id_venditore     text references venditore(id_venditore),             -- RISPONDE (0,1): vuoto se senza risposta
  data_risposta    date,                                                -- attributo di RISPONDE
  testo_risposta   text                                                 -- attributo di RISPONDE
);

create table salva (                                                    -- SALVA (N:N)
  cf_acquirente    text not null references acquirente(cf),
  id_articolo      text not null references articolo(id_articolo),
  data_salvataggio date not null,
  nota             text,
  primary key (cf_acquirente, id_articolo)
);

create table ordine (
  id_ordine      text primary key,
  data_ordine    date not null,
  stato_ordine   text not null check (stato_ordine in ('creato','pagato','spedito','consegnato','annullato')),
  importo_totale numeric(10,2) not null,                                -- derivato: somma righe + spedizione
  note           text,
  cf_acquirente  text not null references acquirente(cf)                -- EFFETTUA_ORDINE
);

create table contiene (                                                 -- CONTIENE (N:N)
  id_ordine       text not null references ordine(id_ordine),
  id_articolo     text not null references articolo(id_articolo),
  quantita        integer not null check (quantita > 0),
  prezzo_unitario numeric(10,2) not null,
  primary key (id_ordine, id_articolo)
);

create table pagamento (
  id_pagamento       text primary key,
  importo            numeric(10,2) not null,
  metodo_pagamento   text not null check (metodo_pagamento in ('carta','PayPal','bonifico')),
  stato              text not null check (stato in ('in attesa','completato','rimborsato')),
  data_pagamento     date,
  codice_transazione text,
  id_ordine          text not null references ordine(id_ordine)         -- SALDA
);

create table spedizione (
  id_spedizione          text primary key,
  corriere               text,
  codice_tracking        text,
  stato_spedizione       text,
  data_spedizione        date,
  costo_spedizione       numeric(10,2),
  data_consegna_prevista date,
  indirizzo_consegna     text not null,
  id_ordine              text not null references ordine(id_ordine),    -- ASSOCIATA
  id_venditore           text not null references venditore(id_venditore) -- SPEDISCE
);

create table recensione (
  id_recensione   text primary key,
  titolo          text,
  voto            integer not null check (voto between 1 and 5),
  contenuto       text,
  data_recensione date not null,
  id_ordine       text not null references ordine(id_ordine),           -- RIFERITA_A
  id_venditore    text not null references venditore(id_venditore)      -- RICEVE
);
