// Acquisti: carrello, preferiti, messaggi e ordini.
// Il carrello vive nel browser; l'ordine vero lo crea il database (funzione crea_ordine), che ricalcola prezzi e disponibilita'.

const CARRELLO = "solidxpress.carrello";
const COSTO_SPEDIZIONE = 4.9; // uguale a quello applicato dal database, per venditore
const euro = (n) => Math.round(n * 100) / 100;
const ICONA_CUORE = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

function leggiCarrello() {
  try {
    const c = JSON.parse(localStorage.getItem(CARRELLO));
    S.carrello = Array.isArray(c) ? c.filter((r) => r && typeof r.id === "string" && Number.isInteger(r.q) && r.q > 0 && r.q < 100) : [];
  } catch { S.carrello = []; }
}
function salvaCarrello() {
  try { localStorage.setItem(CARRELLO, JSON.stringify(S.carrello)); } catch { /* ignora */ }
  aggiornaTesta();
}

// Righe del carrello con i dati aggiornati dell'articolo. disp = pezzi acquistabili adesso.
function righeCarrello() {
  return S.carrello.map((r) => {
    const a = trova("articoli", "id_articolo", r.id);
    if (!a) return null;
    const disp = a.stato_annuncio === "attivo" ? a["quantità"] : 0;
    return { a, q: disp ? Math.min(r.q, disp) : r.q, disp };
  }).filter(Boolean);
}

// ------------------------------------------------------------ pagina articolo: bottoni e messaggi
const mioArticolo = (a) => ruolo() === "venditore" && a.id_venditore === S.profilo.id_venditore;
const inPreferiti = (id) => ruolo() === "acquirente" && db.salva.some((s) => s.id_articolo === id && s.CF_acquirente === S.profilo.cf);

function bottoneCuore(a) {
  if (!S.online || ruolo() === "venditore") return "";
  const on = inPreferiti(a.id_articolo);
  return `<button class="cuore ${on ? "on" : ""}" data-az="cuore" data-id="${esc(a.id_articolo)}" aria-pressed="${on}" aria-label="Preferito" title="Aggiungi o togli dai preferiti">${ICONA_CUORE}</button>`;
}

function azioniArticolo(a) {
  if (!S.online) return "";
  if (mioArticolo(a)) return `<div class="azioni"><span class="badge">Il tuo annuncio</span></div>`;
  if (ruolo() === "venditore") return `<div class="azioni"><span class="muto">Gli account venditore non possono acquistare.</span></div>`;
  const ok = a.stato_annuncio === "attivo" && a["quantità"] > 0;
  return `<div class="azioni"><button class="btn" data-az="aggiungi" data-id="${esc(a.id_articolo)}" ${ok ? "" : "disabled"}>${ok ? "Aggiungi al carrello" : "Non disponibile"}</button>
    ${S.carrello.length ? `<a class="btn sec" href="#/carrello">Vai al carrello</a>` : ""}</div>`;
}

const salvatoDa = (id) => filtra("salva", "id_articolo", id).map((r) =>
  `${esc(persona(trova("acquirenti", "CF", r.CF_acquirente)))} (${dt(r.data_salvataggio)}${r.nota ? ", " + esc(r.nota) : ""})`).join("; ") || "nessuno";

function formRisposta(m) {
  return `<form data-form="risposta" data-id="${esc(m.id_messaggio)}" class="inline"><input name="testo" required maxlength="500" placeholder="Scrivi una risposta" aria-label="Risposta">
    <button class="btn piccolo" type="submit">Rispondi</button><p class="errore" role="alert" hidden></p></form>`;
}

function boxMessaggio(m, conArticolo) {
  const chi = trova("acquirenti", "CF", m.CF_acquirente), a = trova("articoli", "id_articolo", m.id_articolo);
  const risposta = m.testo_risposta
    ? `<p class="risposta">${esc(persona(trova("venditori", "id_venditore", m.id_venditore)))} (${dt(m.data_risposta)}): ${esc(m.testo_risposta)}</p>`
    : a && mioArticolo(a) ? formRisposta(m) : "";
  return `<div class="box"><b>${esc(persona(chi))}</b> <span class="muto">${esc(m.data_ora)}${m.letto ? "" : " · non letto"}${conArticolo && a ? ` · su <a href="#/articolo/${esc(a.id_articolo)}">${esc(a.titolo)}</a>` : ""}</span>
    <p>${esc(m.testo)}</p>${risposta}</div>`;
}

function sezioneMessaggi(a) {
  const elenco = filtra("messaggi", "id_articolo", a.id_articolo).map((m) => boxMessaggio(m, false)).join("") || `<p class="muto">Nessun messaggio.</p>`;
  let form = "";
  if (S.online && ruolo() === "acquirente") {
    form = `<form data-form="messaggio" data-id="${esc(a.id_articolo)}" class="box"><label class="campo"><span>Scrivi al venditore</span>
      <textarea name="testo" rows="3" required maxlength="500" placeholder="Es. È ancora disponibile?"></textarea></label>
      <p class="muto">Il messaggio lo vedete solo tu e il venditore.</p><p class="errore" role="alert" hidden></p><button class="btn" type="submit">Invia messaggio</button></form>`;
  } else if (S.online && !loggato()) {
    form = `<p class="box"><button class="link" data-az="vai-accedi">Accedi</button> come acquirente per scrivere al venditore.</p>`;
  }
  return `<h2>Messaggi</h2>${elenco}${form}`;
}

// ------------------------------------------------------------ azioni
AZIONI.cuore = async (el) => {
  if (!loggato()) { S.ritorno = location.hash; avviso("Accedi per salvare i preferiti."); vai("#/accedi"); return; }
  if (ruolo() !== "acquirente") throw new Error("Solo gli acquirenti hanno i preferiti.");
  const id = el.dataset.id, nuovo = !inPreferiti(id);
  await Api.rpc("imposta_preferito", { p_id_articolo: id, p_salvato: nuovo, p_nota: null });
  await ricarica(["salva"]);
  document.querySelectorAll("[data-az=cuore]").forEach((b) => { if (b.dataset.id === id) { b.classList.toggle("on", nuovo); b.setAttribute("aria-pressed", nuovo); } });
  const dd = document.getElementById("salvatoDa");
  if (dd) dd.innerHTML = salvatoDa(id);
  avviso(nuovo ? "Aggiunto ai preferiti" : "Tolto dai preferiti");
};

AZIONI.aggiungi = (el) => {
  if (ruolo() === "venditore") throw new Error("Gli account venditore non possono acquistare.");
  const a = trova("articoli", "id_articolo", el.dataset.id);
  if (!a || a.stato_annuncio !== "attivo" || a["quantità"] < 1) throw new Error("Articolo non disponibile.");
  const r = S.carrello.find((x) => x.id === a.id_articolo);
  if (r && r.q >= a["quantità"]) throw new Error(`Hai già nel carrello tutti i pezzi disponibili (${a["quantità"]}).`);
  if (r) r.q++; else S.carrello.push({ id: a.id_articolo, q: 1 });
  salvaCarrello();
  avviso("Aggiunto al carrello");
};
const cambia = (el, f) => {
  const r = S.carrello.find((x) => x.id === el.dataset.id);
  if (r) f(r);
  S.carrello = S.carrello.filter((x) => x.q > 0);
  salvaCarrello(); mostra(true);
};
AZIONI.piu = (el) => cambia(el, (r) => { const a = trova("articoli", "id_articolo", r.id); if (a && r.q < a["quantità"]) r.q++; });
AZIONI.meno = (el) => cambia(el, (r) => { if (r.q > 1) r.q--; });
AZIONI.rimuovi = (el) => cambia(el, (r) => { r.q = 0; });

// ------------------------------------------------------------ carrello e ordine
function pagCarrello() {
  if (!S.online) { app.innerHTML = nonDisponibile(); return; }
  const righe = righeCarrello(), valide = righe.filter((r) => r.disp > 0);
  if (!righe.length) {
    app.innerHTML = `<h1>Carrello</h1><div class="box vuoto"><p>Il carrello è vuoto.</p><a class="btn" href="#/cerca">Esplora gli articoli</a></div>`;
    return;
  }
  const sub = euro(valide.reduce((t, r) => t + r.q * r.a.prezzo, 0));
  const nVend = new Set(valide.map((r) => r.a.id_venditore)).size, sped = euro(nVend * COSTO_SPEDIZIONE), tot = euro(sub + sped);
  const riga = (r) => {
    const f = foto(r.a)[0], v = trova("venditori", "id_venditore", r.a.id_venditore);
    return `<div class="box riga-carr ${r.disp ? "" : "esaurito"}">
      <img src="${esc(f?.url)}" alt="" loading="lazy"><div class="info"><a href="#/articolo/${esc(r.a.id_articolo)}"><b>${esc(r.a.titolo)}</b></a>
      <span class="muto">${esc(r.a.condizione)} · ${v ? linkV(v) : ""}</span>
      ${r.disp ? `<span class="prezzo">${eur(r.a.prezzo)}</span>` : `<span class="badge venduto">Non più disponibile</span>`}</div>
      <div class="qta">${r.disp ? `<button data-az="meno" data-id="${esc(r.a.id_articolo)}" ${r.q <= 1 ? "disabled" : ""} aria-label="Diminuisci">−</button><span aria-live="polite">${r.q}</span>
        <button data-az="piu" data-id="${esc(r.a.id_articolo)}" ${r.q >= r.disp ? "disabled" : ""} aria-label="Aumenta">+</button>` : ""}
        <button class="link" data-az="rimuovi" data-id="${esc(r.a.id_articolo)}">Rimuovi</button></div></div>`;
  };
  let cassa;
  if (ruolo() === "venditore") cassa = `<div class="box"><p>Gli account venditore non possono acquistare. Accedi con un account acquirente per ordinare.</p></div>`;
  else if (!valide.length) cassa = `<div class="box"><p>Nessun articolo del carrello è ancora disponibile.</p></div>`;
  else if (!loggato()) cassa = `<div class="box"><p>Per completare l'ordine devi accedere come acquirente.</p><div class="azioni"><button class="btn" data-az="vai-accedi">Accedi</button><a class="btn sec" href="#/registrati">Crea un account</a></div></div>`;
  else if (ruolo() !== "acquirente") cassa = `<div class="box"><p>Completa il profilo per poter ordinare.</p><a class="btn" href="#/registrati">Completa il profilo</a></div>`;
  else {
    const p = S.profilo, ind = `${p.via} ${p.n_civico}, ${p.cap} ${p.citta} (${p.provincia})`;
    cassa = `<form data-form="ordine" class="box"><h2>Consegna e pagamento</h2>
      ${campo("indirizzo", "Indirizzo di consegna", `required minlength="10" maxlength="200" value="${esc(ind)}"`)}
      <fieldset class="ruoli"><legend class="muto">Metodo di pagamento</legend>
        ${["carta", "PayPal", "bonifico"].map((m, i) => `<label class="ruolo"><input type="radio" name="metodo" value="${m}" ${i ? "" : "checked"}><span><b>${m === "carta" ? "Carta" : esc(m[0].toUpperCase() + m.slice(1))}</b></span></label>`).join("")}</fieldset>
      <p class="avviso">Pagamento <b>simulato</b>: non viene richiesto né salvato alcun dato di pagamento e non c'è nessun addebito.</p>
      <p class="errore" role="alert" hidden></p><button class="btn" type="submit">Conferma ordine · ${eur(tot)}</button></form>`;
  }
  app.innerHTML = `<h1>Carrello</h1>${righe.map(riga).join("")}
    <div class="box totali"><dl><dt>Articoli</dt><dd>${eur(sub)}</dd><dt>Spedizione (${eur(COSTO_SPEDIZIONE)} × ${nVend} ${nVend === 1 ? "venditore" : "venditori"})</dt><dd>${eur(sped)}</dd>
      <dt><b>Totale</b></dt><dd class="prezzo">${eur(tot)}</dd></dl></div>${cassa}`;
}

FORM.ordine = async (f, d) => {
  const righe = righeCarrello().filter((r) => r.disp > 0);
  if (!righe.length) throw new Error("Il carrello non contiene articoli disponibili.");
  let id;
  try {
    id = await Api.rpc("crea_ordine", {
      p_righe: righe.map((r) => ({ id_articolo: r.a.id_articolo, quantita: r.q })), p_metodo: d.get("metodo"), p_indirizzo: String(d.get("indirizzo")).trim(),
    });
  } catch (e) {
    // Errori sul modulo (indirizzo, rete, sessione...): restano sotto il pulsante e non si perde quello che si e' scritto.
    if (e.rete || e.stato === 401 || !/^(Non disponibile|Uno o pi|Quantit)/.test(e.message)) throw e;
    // Disponibilita' cambiata (un altro acquirente e' arrivato prima): si rileggono gli articoli e si mostra il carrello aggiornato.
    await ricarica(["articoli"]).catch(() => {});
    mostra(true);
    avviso(e.message, "errore");
    return;
  }
  S.carrello = []; salvaCarrello();
  await ricarica();
  S.flash = `Ordine ${id} confermato. Il pagamento è simulato: nessun addebito reale.`;
  vai("#/ordini");
};

FORM.messaggio = async (f, d) => {
  await Api.rpc("scrivi_messaggio", { p_id_articolo: f.dataset.id, p_testo: d.get("testo") });
  await ricarica(["messaggi"]);
  mostra(true);
  avviso("Messaggio inviato");
};
FORM.risposta = async (f, d) => {
  await Api.rpc("rispondi_messaggio", { p_id_messaggio: f.dataset.id, p_testo: d.get("testo") });
  await ricarica(["messaggi"]);
  mostra(true);
  avviso("Risposta inviata");
};
