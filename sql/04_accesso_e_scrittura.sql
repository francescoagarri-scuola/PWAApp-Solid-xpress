-- Solid Xpress, passo 4: accesso degli utenti e scrittura controllata.
-- Eseguire DOPO 01_tabelle.sql, 03_dati.sql e 02_sicurezza.sql, nell'SQL Editor di Supabase.
-- Si puo' rilanciare senza errori.
--
-- Cosa fa:
--  1. collega gli utenti di Supabase Auth ai profili venditore/acquirente (colonna user_id)
--  2. genera in automatico gli identificativi dei nuovi record
--  3. rende private le colonne personali (mail, telefono, indirizzo, ...)
--  4. limita la lettura di ordini, pagamenti, spedizioni, messaggi e preferiti a chi ne e' coinvolto
--  5. crea le funzioni con cui l'app scrive: ogni scrittura passa da qui, controllata
--  6. prepara il contenitore per le foto degli articoli (Storage)
--
-- Modifiche al modello E/R: solo l'attributo user_id su VENDITORE e ACQUIRENTE.
-- I dati di esempio (user_id vuoto) restano visibili a tutti, come prima.

-- ============================================================
-- 0. Schema riservato alle funzioni di supporto (non esposto dall'API)
-- ============================================================
create schema if not exists privato;
grant usage on schema privato to anon, authenticated;

-- ============================================================
-- 1. Collegamento utente -> profilo
-- ============================================================
alter table public.venditore  add column if not exists user_id uuid unique references auth.users(id) on delete set null;
alter table public.acquirente add column if not exists user_id uuid unique references auth.users(id) on delete set null;

-- ============================================================
-- 2. Identificativi automatici (partono da 100 per non toccare i dati di esempio)
-- ============================================================
create sequence if not exists privato.seq_articolo   start 100;
create sequence if not exists privato.seq_foto       start 100;
create sequence if not exists privato.seq_messaggio  start 100;
create sequence if not exists privato.seq_ordine     start 100;
create sequence if not exists privato.seq_pagamento  start 100;
create sequence if not exists privato.seq_spedizione start 100;
create sequence if not exists privato.seq_venditore  start 100;
create sequence if not exists privato.seq_cf         start 1;
create sequence if not exists privato.seq_tracking   start 1;

alter table public.articolo   alter column id_articolo   set default 'A'  || nextval('privato.seq_articolo');
alter table public.foto       alter column id_foto       set default 'F'  || nextval('privato.seq_foto');
alter table public.messaggio  alter column id_messaggio  set default 'M'  || nextval('privato.seq_messaggio');
alter table public.ordine     alter column id_ordine     set default 'O'  || nextval('privato.seq_ordine');
alter table public.pagamento  alter column id_pagamento  set default 'P'  || nextval('privato.seq_pagamento');
alter table public.spedizione alter column id_spedizione set default 'SP' || nextval('privato.seq_spedizione');
alter table public.venditore  alter column id_venditore  set default 'V'  || nextval('privato.seq_venditore');
-- Codice fiscale dimostrativo di 16 caratteri: i nuovi utenti NON inseriscono dati fiscali veri.
alter table public.venditore  alter column cf set default 'DEMO' || lpad(nextval('privato.seq_cf')::text, 12, '0');
alter table public.acquirente alter column cf set default 'DEMO' || lpad(nextval('privato.seq_cf')::text, 12, '0');

-- ============================================================
-- 3. Colonne private
--    Le colonne non elencate qui non si possono leggere dall'app.
-- ============================================================
revoke select on public.venditore  from anon, authenticated;
revoke select on public.acquirente from anon, authenticated;
grant select (id_venditore, nome, cognome, data_registrazione, valutazione_media, citta, provincia)
  on public.venditore  to anon, authenticated;
grant select (cf, nome, cognome, data_registrazione)
  on public.acquirente to anon, authenticated;

-- ============================================================
-- 4. Funzioni di supporto per le regole di lettura (schema privato)
-- ============================================================
create or replace function privato.cf_acquirente() returns text
language sql stable security definer set search_path = public, pg_temp as
$$ select cf from public.acquirente where user_id = auth.uid() $$;

create or replace function privato.id_venditore() returns text
language sql stable security definer set search_path = public, pg_temp as
$$ select id_venditore from public.venditore where user_id = auth.uid() $$;

-- vero se il record e' di esempio (senza proprietario) oppure e' mio
create or replace function privato.acq_visibile(p_cf text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.acquirente a
                  where a.cf = p_cf and (a.user_id is null or a.user_id = auth.uid())) $$;

-- un acquirente reale lo vede solo lui e i venditori con cui ha scritto o ordinato (gli esempi sono pubblici)
create or replace function privato.acq_leggibile(p_cf text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select privato.acq_visibile(p_cf)
       or exists (select 1 from public.messaggio m
                    join public.articolo a on a.id_articolo = m.id_articolo
                    join public.venditore v on v.id_venditore = a.id_venditore
                   where m.cf_acquirente = p_cf and v.user_id = auth.uid())
       or exists (select 1 from public.ordine o
                    join public.spedizione s on s.id_ordine = o.id_ordine
                    join public.venditore v on v.id_venditore = s.id_venditore
                   where o.cf_acquirente = p_cf and v.user_id = auth.uid()) $$;

create or replace function privato.venditore_mio(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.venditore v where v.id_venditore = p_id and v.user_id = auth.uid()) $$;

create or replace function privato.articolo_mio(p_id text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.articolo a join public.venditore v on v.id_venditore = a.id_venditore
                  where a.id_articolo = p_id and v.user_id = auth.uid()) $$;

create or replace function privato.ordine_acq_visibile(p_ordine text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.ordine o join public.acquirente a on a.cf = o.cf_acquirente
                  where o.id_ordine = p_ordine and (a.user_id is null or a.user_id = auth.uid())) $$;

create or replace function privato.ordine_venditore_mio(p_ordine text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.spedizione s join public.venditore v on v.id_venditore = s.id_venditore
                  where s.id_ordine = p_ordine and v.user_id = auth.uid()) $$;

create or replace function privato.sono_venditore() returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.venditore where user_id = auth.uid()) $$;

revoke all on function privato.cf_acquirente(), privato.id_venditore() from public, anon, authenticated;
revoke all on function privato.acq_visibile(text), privato.acq_leggibile(text), privato.venditore_mio(text), privato.articolo_mio(text),
  privato.ordine_acq_visibile(text), privato.ordine_venditore_mio(text), privato.sono_venditore() from public;
grant execute on function privato.acq_visibile(text), privato.acq_leggibile(text), privato.venditore_mio(text), privato.articolo_mio(text),
  privato.ordine_acq_visibile(text), privato.ordine_venditore_mio(text), privato.sono_venditore()
  to anon, authenticated;

-- ============================================================
-- 5. Regole di lettura limitate (sostituiscono "Lettura pubblica" su queste tabelle)
-- ============================================================
drop policy if exists "Lettura pubblica" on public.ordine;
drop policy if exists "Lettura pubblica" on public.contiene;
drop policy if exists "Lettura pubblica" on public.pagamento;
drop policy if exists "Lettura pubblica" on public.spedizione;
drop policy if exists "Lettura pubblica" on public.messaggio;
drop policy if exists "Lettura pubblica" on public.salva;
drop policy if exists "Lettura pubblica" on public.acquirente;
drop policy if exists "Lettura limitata" on public.acquirente;
drop policy if exists "Lettura limitata" on public.ordine;
drop policy if exists "Lettura limitata" on public.contiene;
drop policy if exists "Lettura limitata" on public.pagamento;
drop policy if exists "Lettura limitata" on public.spedizione;
drop policy if exists "Lettura limitata" on public.messaggio;
drop policy if exists "Lettura limitata" on public.salva;

create policy "Lettura limitata" on public.acquirente for select to anon, authenticated
  using (privato.acq_leggibile(cf));
create policy "Lettura limitata" on public.ordine for select to anon, authenticated
  using (privato.ordine_acq_visibile(id_ordine) or privato.ordine_venditore_mio(id_ordine));
create policy "Lettura limitata" on public.contiene for select to anon, authenticated
  using (privato.ordine_acq_visibile(id_ordine) or privato.articolo_mio(id_articolo));
create policy "Lettura limitata" on public.pagamento for select to anon, authenticated
  using (privato.ordine_acq_visibile(id_ordine));
create policy "Lettura limitata" on public.spedizione for select to anon, authenticated
  using (privato.ordine_acq_visibile(id_ordine) or privato.venditore_mio(id_venditore));
create policy "Lettura limitata" on public.messaggio for select to anon, authenticated
  using (privato.acq_visibile(cf_acquirente) or privato.articolo_mio(id_articolo));
create policy "Lettura limitata" on public.salva for select to anon, authenticated
  using (privato.acq_visibile(cf_acquirente));

-- ============================================================
-- 6. Funzioni con cui l'app scrive (tutte controllano chi e' l'utente)
-- ============================================================

-- 6.1 Crea il profilo dell'utente appena registrato (acquirente O venditore)
create or replace function public.crea_profilo(
  p_ruolo text, p_nome text, p_cognome text, p_telefono text,
  p_via text, p_n_civico text, p_cap text, p_citta text, p_provincia text, p_partita_iva text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_mail text := coalesce(auth.jwt() ->> 'email', (select email from auth.users where id = auth.uid()));
begin
  if v_uid is null then raise exception 'Accedi per continuare'; end if;
  if exists (select 1 from acquirente where user_id = v_uid) or exists (select 1 from venditore where user_id = v_uid) then
    raise exception 'Hai gia'' un profilo'; end if;
  if p_ruolo not in ('acquirente','venditore') then raise exception 'Ruolo non valido'; end if;
  p_nome := btrim(coalesce(p_nome,'')); p_cognome := btrim(coalesce(p_cognome,''));
  p_via := btrim(coalesce(p_via,'')); p_n_civico := btrim(coalesce(p_n_civico,'')); p_citta := btrim(coalesce(p_citta,''));
  p_telefono := nullif(btrim(coalesce(p_telefono,'')), ''); p_partita_iva := nullif(btrim(coalesce(p_partita_iva,'')), '');
  if length(p_nome) not between 1 and 60 or length(p_cognome) not between 1 and 60 then raise exception 'Nome e cognome obbligatori (max 60 caratteri)'; end if;
  if length(p_via) not between 1 and 80 or length(p_n_civico) not between 1 and 10 or length(p_citta) not between 1 and 60 then
    raise exception 'Indirizzo incompleto'; end if;
  if p_cap !~ '^[0-9]{5}$' then raise exception 'CAP non valido (5 cifre)'; end if;
  if p_provincia !~ '^[A-Za-z]{2}$' then raise exception 'Provincia non valida (2 lettere)'; end if;
  if p_telefono is not null and p_telefono !~ '^[0-9+ ]{6,15}$' then raise exception 'Telefono non valido'; end if;
  if p_partita_iva is not null and p_partita_iva !~ '^[0-9]{11}$' then raise exception 'Partita IVA non valida (11 cifre)'; end if;
  if v_mail is null then raise exception 'Email non disponibile'; end if;

  if p_ruolo = 'acquirente' then
    insert into acquirente (nome, cognome, mail, telefono, data_registrazione, via, n_civico, cap, citta, provincia, user_id)
    values (p_nome, p_cognome, v_mail, p_telefono, current_date, p_via, p_n_civico, p_cap, p_citta, upper(p_provincia), v_uid);
  else
    insert into venditore (nome, cognome, mail, telefono, partita_iva, data_registrazione, via, n_civico, cap, citta, provincia, user_id)
    values (p_nome, p_cognome, v_mail, p_telefono, p_partita_iva, current_date, p_via, p_n_civico, p_cap, p_citta, upper(p_provincia), v_uid);
  end if;
  return p_ruolo;
end $$;

-- 6.2 Il mio profilo completo (dati privati inclusi), solo per me
create or replace function public.mio_profilo() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if auth.uid() is null then return null; end if;
  select to_jsonb(x) || jsonb_build_object('ruolo','acquirente') into r from
    (select cf, nome, cognome, mail, telefono, data_registrazione, via, n_civico, cap, citta, provincia
       from acquirente where user_id = auth.uid()) x;
  if r is not null then return r; end if;
  select to_jsonb(x) || jsonb_build_object('ruolo','venditore') into r from
    (select id_venditore, cf, nome, cognome, mail, telefono, partita_iva, data_registrazione, valutazione_media, via, n_civico, cap, citta, provincia
       from venditore where user_id = auth.uid()) x;
  return r;
end $$;

-- 6.3 Pubblica un articolo con le sue foto (venditori)
create or replace function public.pubblica_articolo(
  p_titolo text, p_descrizione text, p_condizione text, p_prezzo numeric, p_quantita int,
  p_id_sottocategoria text, p_foto text[])
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ven text := privato.id_venditore();
  v_id text; v_url text; v_i int := 0;
  v_prefisso text := '/storage/v1/object/public/foto-articoli/' || auth.uid()::text || '/';
begin
  if auth.uid() is null then raise exception 'Accedi per continuare'; end if;
  if v_ven is null then raise exception 'Solo i venditori possono pubblicare articoli'; end if;
  p_titolo := btrim(coalesce(p_titolo,'')); p_descrizione := btrim(coalesce(p_descrizione,''));
  if length(p_titolo) not between 3 and 80 then raise exception 'Il titolo deve avere da 3 a 80 caratteri'; end if;
  if length(p_descrizione) > 1000 then raise exception 'Descrizione troppo lunga (max 1000 caratteri)'; end if;
  if p_condizione not in ('nuovo','usato','ricondizionato') then raise exception 'Condizione non valida'; end if;
  if p_prezzo is null or p_prezzo < 0.5 or p_prezzo > 100000 then raise exception 'Prezzo non valido (da 0,50 a 100000)'; end if;
  if p_quantita is null or p_quantita not between 1 and 99 then raise exception 'Quantita'' non valida (da 1 a 99)'; end if;
  if not exists (select 1 from sottocategoria where id_sottocategoria = p_id_sottocategoria) then raise exception 'Sottocategoria non valida'; end if;
  if coalesce(array_length(p_foto,1),0) not between 1 and 5 then raise exception 'Servono da 1 a 5 foto'; end if;
  if (select count(*) from articolo where id_venditore = v_ven) >= 50 then raise exception 'Hai raggiunto il limite di 50 articoli'; end if;
  foreach v_url in array p_foto loop
    if v_url is null or length(v_url) > 400 or v_url not like 'https://%' or position(v_prefisso in v_url) = 0 then
      raise exception 'Foto non valida'; end if;
  end loop;

  insert into articolo (titolo, descrizione, condizione, prezzo, quantita, id_sottocategoria, id_venditore, data_pubblicazione, stato_annuncio)
  values (p_titolo, nullif(p_descrizione,''), p_condizione, round(p_prezzo,2), p_quantita, p_id_sottocategoria, v_ven, current_date, 'attivo')
  returning id_articolo into v_id;
  foreach v_url in array p_foto loop
    v_i := v_i + 1;
    insert into foto (url, ordine, didascalia, id_articolo) values (v_url, v_i, 'Foto ' || v_i, v_id);
  end loop;
  return v_id;
end $$;

-- 6.4 Aggiunge o toglie un articolo dai preferiti (acquirenti)
create or replace function public.imposta_preferito(p_id_articolo text, p_salvato boolean, p_nota text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cf text := privato.cf_acquirente();
begin
  if auth.uid() is null then raise exception 'Accedi per continuare'; end if;
  if v_cf is null then raise exception 'Solo gli acquirenti hanno i preferiti'; end if;
  if not exists (select 1 from articolo where id_articolo = p_id_articolo) then raise exception 'Articolo non trovato'; end if;
  p_nota := nullif(btrim(coalesce(p_nota,'')), '');
  if length(coalesce(p_nota,'')) > 100 then raise exception 'Nota troppo lunga (max 100 caratteri)'; end if;
  if p_salvato then
    insert into salva (cf_acquirente, id_articolo, data_salvataggio, nota) values (v_cf, p_id_articolo, current_date, p_nota)
    on conflict (cf_acquirente, id_articolo) do update set nota = excluded.nota;
  else
    delete from salva where cf_acquirente = v_cf and id_articolo = p_id_articolo;
  end if;
end $$;

-- 6.5 L'acquirente scrive un messaggio su un articolo
create or replace function public.scrivi_messaggio(p_id_articolo text, p_testo text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cf text := privato.cf_acquirente(); v_id text;
begin
  if auth.uid() is null then raise exception 'Accedi per continuare'; end if;
  if v_cf is null then raise exception 'Solo gli acquirenti possono scrivere messaggi'; end if;
  if not exists (select 1 from articolo where id_articolo = p_id_articolo) then raise exception 'Articolo non trovato'; end if;
  p_testo := btrim(coalesce(p_testo,''));
  if length(p_testo) not between 1 and 500 then raise exception 'Il messaggio deve avere da 1 a 500 caratteri'; end if;
  if (select count(*) from messaggio where cf_acquirente = v_cf and data_ora > localtimestamp - interval '1 hour') >= 20 then
    raise exception 'Troppi messaggi in poco tempo, riprova piu'' tardi'; end if;
  insert into messaggio (testo, data_ora, letto, id_articolo, cf_acquirente)
  values (p_testo, localtimestamp, false, p_id_articolo, v_cf) returning id_messaggio into v_id;
  return v_id;
end $$;

-- 6.6 Il venditore risponde (una sola risposta per messaggio, solo sui propri articoli)
create or replace function public.rispondi_messaggio(p_id_messaggio text, p_testo text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_ven text := privato.id_venditore(); v_art text; v_gia text;
begin
  if auth.uid() is null then raise exception 'Accedi per continuare'; end if;
  if v_ven is null then raise exception 'Solo i venditori possono rispondere'; end if;
  select id_articolo, testo_risposta into v_art, v_gia from messaggio where id_messaggio = p_id_messaggio for update;
  if v_art is null then raise exception 'Messaggio non trovato'; end if;
  if not exists (select 1 from articolo where id_articolo = v_art and id_venditore = v_ven) then
    raise exception 'Puoi rispondere solo ai messaggi sui tuoi articoli'; end if;
  if v_gia is not null then raise exception 'Hai gia'' risposto a questo messaggio'; end if;
  p_testo := btrim(coalesce(p_testo,''));
  if length(p_testo) not between 1 and 500 then raise exception 'La risposta deve avere da 1 a 500 caratteri'; end if;
  update messaggio set id_venditore = v_ven, data_risposta = current_date, testo_risposta = p_testo, letto = true
  where id_messaggio = p_id_messaggio;
end $$;

-- 6.7 Crea un ordine (acquirenti). Pagamento SIMULATO: non si raccolgono dati di pagamento.
--     Prezzi, disponibilita' e venditori vengono SEMPRE letti dal database, mai dall'app.
create or replace function public.crea_ordine(p_righe jsonb, p_metodo text, p_indirizzo text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_cf text := privato.cf_acquirente();
  v_ord text; v_tot numeric(10,2) := 0; v_n int := 0; v_attesi int; v_ven int; r record;
  c_spedizione constant numeric(10,2) := 4.90;
begin
  if auth.uid() is null then raise exception 'Accedi per continuare'; end if;
  if v_cf is null then raise exception 'Solo gli acquirenti possono fare ordini'; end if;
  if p_metodo is null or p_metodo not in ('carta','PayPal','bonifico') then raise exception 'Metodo di pagamento non valido'; end if;
  p_indirizzo := btrim(coalesce(p_indirizzo,''));
  if length(p_indirizzo) not between 10 and 200 then raise exception 'Indirizzo di consegna non valido'; end if;
  if jsonb_typeof(p_righe) is distinct from 'array' or jsonb_array_length(p_righe) not between 1 and 20 then
    raise exception 'Carrello vuoto o troppo grande'; end if;
  if (select count(*) from ordine where cf_acquirente = v_cf and data_ordine = current_date) >= 20 then
    raise exception 'Hai raggiunto il limite di ordini giornalieri'; end if;

  select count(distinct x.id_articolo) into v_attesi
    from jsonb_to_recordset(p_righe) as x(id_articolo text, quantita int);

  insert into ordine (data_ordine, stato_ordine, importo_totale, note, cf_acquirente)
  values (current_date, 'pagato', 0, null, v_cf) returning id_ordine into v_ord;

  for r in
    select a.id_articolo, a.prezzo, a.quantita as disp, a.stato_annuncio, a.titolo, s.q
      from (select x.id_articolo, sum(x.quantita)::int as q
              from jsonb_to_recordset(p_righe) as x(id_articolo text, quantita int)
             group by x.id_articolo) s
      join articolo a on a.id_articolo = s.id_articolo
     order by a.id_articolo
       for update of a
  loop
    v_n := v_n + 1;
    if r.q is null or r.q not between 1 and 99 then raise exception 'Quantita'' non valida per %', r.titolo; end if;
    if r.stato_annuncio <> 'attivo' or r.disp < r.q then raise exception 'Non disponibile: % (ne restano %)', r.titolo, r.disp; end if;
    insert into contiene (id_ordine, id_articolo, quantita, prezzo_unitario) values (v_ord, r.id_articolo, r.q, r.prezzo);
    update articolo set quantita = quantita - r.q,
           stato_annuncio = case when quantita - r.q = 0 then 'venduto' else stato_annuncio end
     where id_articolo = r.id_articolo;
    v_tot := v_tot + r.q * r.prezzo;
  end loop;
  if v_n <> v_attesi then raise exception 'Uno o piu'' articoli non esistono'; end if;

  -- una spedizione per ogni venditore coinvolto (relazione ASSOCIATA 1,N)
  insert into spedizione (corriere, codice_tracking, stato_spedizione, data_spedizione, costo_spedizione,
                          data_consegna_prevista, indirizzo_consegna, id_ordine, id_venditore)
  select 'Corriere demo', 'DEMO' || lpad(nextval('privato.seq_tracking')::text, 8, '0'), 'in preparazione', null,
         c_spedizione, current_date + 5, p_indirizzo, v_ord, g.id_venditore
    from (select distinct a.id_venditore from contiene c join articolo a on a.id_articolo = c.id_articolo
           where c.id_ordine = v_ord) g;
  get diagnostics v_ven = row_count;
  v_tot := v_tot + v_ven * c_spedizione;

  update ordine set importo_totale = v_tot where id_ordine = v_ord;
  insert into pagamento (importo, metodo_pagamento, stato, data_pagamento, codice_transazione, id_ordine)
  values (v_tot, p_metodo, 'completato', current_date, 'SIM-' || v_ord, v_ord);
  return v_ord;
end $$;

-- Chi puo' chiamare le funzioni: solo gli utenti con l'accesso, mai i visitatori anonimi
revoke all on function public.crea_profilo(text,text,text,text,text,text,text,text,text,text) from public, anon;
revoke all on function public.mio_profilo() from public, anon;
revoke all on function public.pubblica_articolo(text,text,text,numeric,int,text,text[]) from public, anon;
revoke all on function public.imposta_preferito(text,boolean,text) from public, anon;
revoke all on function public.scrivi_messaggio(text,text) from public, anon;
revoke all on function public.rispondi_messaggio(text,text) from public, anon;
revoke all on function public.crea_ordine(jsonb,text,text) from public, anon;
grant execute on function public.crea_profilo(text,text,text,text,text,text,text,text,text,text) to authenticated;
grant execute on function public.mio_profilo() to authenticated;
grant execute on function public.pubblica_articolo(text,text,text,numeric,int,text,text[]) to authenticated;
grant execute on function public.imposta_preferito(text,boolean,text) to authenticated;
grant execute on function public.scrivi_messaggio(text,text) to authenticated;
grant execute on function public.rispondi_messaggio(text,text) to authenticated;
grant execute on function public.crea_ordine(jsonb,text,text) to authenticated;

-- ============================================================
-- 7. Foto degli articoli (Storage): contenitore pubblico in lettura,
--    ma ogni venditore puo' caricare solo nella propria cartella.
--    Limite 3 MB e solo immagini JPEG, PNG o WebP.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-articoli', 'foto-articoli', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Venditori caricano nella propria cartella" on storage.objects;
drop policy if exists "Venditori eliminano le proprie foto" on storage.objects;
drop policy if exists "Venditori vedono le proprie foto" on storage.objects;
create policy "Venditori caricano nella propria cartella" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-articoli' and (storage.foldername(name))[1] = auth.uid()::text and privato.sono_venditore());
-- Per cancellare un file Storage deve prima poterlo leggere: serve anche questa policy (solo la propria cartella).
create policy "Venditori vedono le proprie foto" on storage.objects for select to authenticated
  using (bucket_id = 'foto-articoli' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Venditori eliminano le proprie foto" on storage.objects for delete to authenticated
  using (bucket_id = 'foto-articoli' and (storage.foldername(name))[1] = auth.uid()::text);

-- Dice all'API di rileggere subito le funzioni e i permessi appena creati.
notify pgrst, 'reload schema';
