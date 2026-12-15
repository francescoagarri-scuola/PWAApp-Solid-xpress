-- Dati di esempio (inventati), gli stessi dei file JSON dell'app.

insert into categoria (nome, descrizione) values
  ('Abbigliamento', 'Vestiti e accessori usati'),
  ('Elettronica', 'Dispositivi e accessori'),
  ('Casa', 'Oggetti per la casa');

insert into sottocategoria (id_sottocategoria, nome, descrizione, categoria) values
  ('S1', 'Giacche', 'Giacche e cappotti', 'Abbigliamento'),
  ('S2', 'Scarpe', 'Scarpe e sneakers', 'Abbigliamento'),
  ('S3', 'Audio', 'Cuffie e casse', 'Elettronica'),
  ('S4', 'Smartphone', 'Telefoni e tablet', 'Elettronica'),
  ('S5', 'Illuminazione', 'Lampade', 'Casa'),
  ('S6', 'Accessori', 'Zaini e borse', 'Abbigliamento');

insert into venditore (id_venditore, cf, nome, cognome, mail, telefono, partita_iva, data_registrazione, valutazione_media, via, n_civico, cap, citta, provincia) values
  ('V1', 'TSTVND85C03H223D', 'Giulia', 'Bianchi', 'giulia.bianchi@example.com', '3330000011', '01234567890', '2026-08-10', 5.0, 'Via Dante', '3', '42122', 'Reggio nell''Emilia', 'RE'),
  ('V2', 'TSTVND88D04H223E', 'Luca', 'Gialli', 'luca.gialli@example.com', '3330000012', '09876543210', '2026-08-20', 4.0, 'Via Verdi', '21', '43121', 'Parma', 'PR');

insert into acquirente (cf, nome, cognome, mail, telefono, data_registrazione, via, n_civico, cap, citta, provincia) values
  ('TSTACQ90A01H223B', 'Marco', 'Verdi', 'marco.verdi@example.com', '3330000001', '2026-09-01', 'Via Roma', '10', '42121', 'Reggio nell''Emilia', 'RE'),
  ('TSTACQ91B02H223C', 'Sara', 'Neri', 'sara.neri@example.com', '3330000002', '2026-09-15', 'Via Emilia', '5', '41121', 'Modena', 'MO');

insert into articolo (id_articolo, titolo, descrizione, condizione, prezzo, quantita, id_sottocategoria, id_venditore, data_pubblicazione, stato_annuncio) values
  ('A1', 'Giacca di jeans M', 'Giacca in denim, taglia M, poco usata.', 'usato', 25, 1, 'S1', 'V1', '2026-11-02', 'attivo'),
  ('A2', 'Sneakers bianche 42', 'Sneakers bianche numero 42.', 'usato', 40, 1, 'S2', 'V1', '2026-10-20', 'venduto'),
  ('A3', 'Cuffie wireless', 'Cuffie bluetooth con custodia.', 'ricondizionato', 55, 1, 'S3', 'V2', '2026-10-25', 'venduto'),
  ('A4', 'Smartphone 128 GB', 'Smartphone ricondizionato, batteria nuova.', 'ricondizionato', 180, 1, 'S4', 'V2', '2026-10-28', 'venduto'),
  ('A5', 'Lampada da tavolo', 'Lampada in metallo, luce regolabile.', 'usato', 12, 2, 'S5', 'V1', '2026-11-10', 'attivo'),
  ('A6', 'Zaino da scuola', 'Zaino mai usato, con cartellino.', 'nuovo', 18, 3, 'S6', 'V2', '2026-11-12', 'attivo');

insert into foto (id_foto, url, ordine, didascalia, id_articolo) values
  ('F1', 'img/F1.svg', 1, 'Davanti', 'A1'),
  ('F2', 'img/F2.svg', 2, 'Dettaglio', 'A1'),
  ('F3', 'img/F3.svg', 1, 'Paio', 'A2'),
  ('F4', 'img/F4.svg', 1, 'Fronte', 'A3'),
  ('F5', 'img/F5.svg', 1, 'Fronte', 'A4'),
  ('F6', 'img/F6.svg', 2, 'Retro', 'A4'),
  ('F7', 'img/F7.svg', 1, 'Acceso', 'A5'),
  ('F8', 'img/F8.svg', 1, 'Fronte', 'A6');

insert into messaggio (id_messaggio, testo, data_ora, letto, id_articolo, cf_acquirente, id_venditore, data_risposta, testo_risposta) values
  ('M1', 'È ancora disponibile?', '2026-11-03 10:15', true, 'A1', 'TSTACQ90A01H223B', 'V1', '2026-11-03', 'Sì, è disponibile.'),
  ('M2', 'Puoi fare uno sconto?', '2026-11-04 18:40', false, 'A1', 'TSTACQ91B02H223C', null, null, null),
  ('M3', 'Quanto è lunga la lampada?', '2026-11-11 09:05', true, 'A5', 'TSTACQ90A01H223B', 'V1', '2026-11-11', 'Circa 45 cm.');

insert into salva (cf_acquirente, id_articolo, data_salvataggio, nota) values
  ('TSTACQ90A01H223B', 'A1', '2026-11-02', 'Da provare'),
  ('TSTACQ90A01H223B', 'A5', '2026-11-10', ''),
  ('TSTACQ91B02H223C', 'A1', '2026-11-04', 'Taglia giusta');

insert into ordine (id_ordine, data_ordine, stato_ordine, importo_totale, note, cf_acquirente) values
  ('O1', '2026-10-22', 'consegnato', 44.9, '', 'TSTACQ90A01H223B'),
  ('O2', '2026-10-30', 'consegnato', 241.5, 'Citofonare', 'TSTACQ91B02H223C');

insert into contiene (id_ordine, id_articolo, quantita, prezzo_unitario) values
  ('O1', 'A2', 1, 40),
  ('O2', 'A3', 1, 55),
  ('O2', 'A4', 1, 180);

insert into pagamento (id_pagamento, importo, metodo_pagamento, stato, data_pagamento, codice_transazione, id_ordine) values
  ('P1', 44.9, 'carta', 'completato', '2026-10-22', 'TX-0001', 'O1'),
  ('P2', 241.5, 'PayPal', 'completato', '2026-10-30', 'TX-0002', 'O2');

insert into spedizione (id_spedizione, corriere, codice_tracking, stato_spedizione, data_spedizione, costo_spedizione, data_consegna_prevista, indirizzo_consegna, id_ordine, id_venditore) values
  ('SP1', 'BRT', 'BRT0001', 'consegnata', '2026-10-23', 4.9, '2026-10-26', 'Via Roma 10, 42121 Reggio nell''Emilia', 'O1', 'V1'),
  ('SP2', 'GLS', 'GLS0002', 'consegnata', '2026-10-31', 6.5, '2026-11-04', 'Via Emilia 5, 41121 Modena', 'O2', 'V2');

insert into recensione (id_recensione, titolo, voto, contenuto, data_recensione, id_ordine, id_venditore) values
  ('R1', 'Tutto perfetto', 5, 'Scarpe come da foto, spedizione veloce.', '2026-10-30', 'O1', 'V1'),
  ('R2', 'Ottimo venditore', 4, 'Prodotti funzionanti, imballo un po'' scarso.', '2026-11-12', 'O2', 'V2');
