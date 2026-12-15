-- Sola lettura pubblica su tutte le tabelle: nessuno puo' inserire, modificare o cancellare dall'app.
-- Eseguire UNA volta sola (se lo rilanci, le regole esistono gia' e Postgres da' errore).
do $$
declare t text;
begin
  foreach t in array array['categoria','sottocategoria','venditore','acquirente','articolo','foto',
                           'messaggio','salva','ordine','contiene','pagamento','spedizione','recensione']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to anon, authenticated', t);
    execute format('create policy "Lettura pubblica" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
