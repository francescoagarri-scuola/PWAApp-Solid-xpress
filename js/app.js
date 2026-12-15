// Solid Xpress: legge i JSON in data/ (uno per entita' dell'E/R) e li mostra.
const NOMI = ["categorie","sottocategorie","foto","articoli","acquirenti","venditori","messaggi","recensioni","ordini","pagamenti","spedizioni","salva","contiene"];
const db = {};
const app = document.getElementById("app");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const eur = (n) => Number(n).toLocaleString("it-IT", { style:"currency", currency:"EUR" });
const dt = (d) => d ? new Date(d.replace(" ", "T")).toLocaleDateString("it-IT") : "";
const trova = (tab, chiave, v) => db[tab].find((r) => r[chiave] === v);
const filtra = (tab, chiave, v) => db[tab].filter((r) => r[chiave] === v);
const persona = (p) => p ? `${p.nominativo.nome} ${p.nominativo.cognome}` : "";
const indirizzo = (i) => `${i.via} ${i.n_civico}, ${i.CAP} ${i.città} (${i.provincia})`;
const foto = (a) => filtra("foto", "id_articolo", a.id_articolo).sort((x, y) => x.ordine - y.ordine);
const sotto = (a) => trova("sottocategorie", "id_sottocategoria", a.id_sottocategoria);
const stato = (a) => `<span class="badge ${esc(a.stato_annuncio)}">${esc(a.stato_annuncio)}</span>`;

function card(a) {
  const f = foto(a)[0], s = sotto(a);
  return `<a class="card" href="#/articolo/${esc(a.id_articolo)}">
    ${f ? `<img src="${esc(f.url)}" alt="${esc(f.didascalia)}">` : ""}
    <div><b>${esc(a.titolo)}</b><span class="prezzo">${eur(a.prezzo)}</span><br>
    <span class="muto">${esc(s.categoria)} › ${esc(s.nome)} · ${esc(a.condizione)}</span><br>${stato(a)}</div></a>`;
}

function elenco() {
  return `<h1>Articoli</h1><div class="griglia">${db.articoli.map(card).join("")}</div>`;
}

function dettaglio(id) {
  const a = trova("articoli", "id_articolo", id);
  if (!a) return `<h1>Articolo non trovato</h1><a href="#/">Torna all'elenco</a>`;
  const s = sotto(a), v = trova("venditori", "id_venditore", a.id_venditore);
  const msg = filtra("messaggi", "id_articolo", id).map((m) => {
    const chi = trova("acquirenti", "CF", m.CF_acquirente);
    return `<div class="box"><b>${esc(persona(chi))}</b> <span class="muto">${esc(m.data_ora)}${m.letto ? "" : " · non letto"}</span>
      <p>${esc(m.testo)}</p>${m.testo_risposta ? `<p class="muto">Risposta di ${esc(persona(trova("venditori","id_venditore",m.id_venditore)))} (${dt(m.data_risposta)}): ${esc(m.testo_risposta)}</p>` : ""}</div>`;
  }).join("") || `<p class="muto">Nessun messaggio.</p>`;
  const salvato = filtra("salva", "id_articolo", id).map((r) => `${esc(persona(trova("acquirenti","CF",r.CF_acquirente)))} (${dt(r.data_salvataggio)}${r.nota ? ", " + esc(r.nota) : ""})`).join("; ");
  const ordini = filtra("contiene", "id_articolo", id).map((c) => `<a href="#/ordini">${esc(c.id_ordine)}</a>`).join(", ");
  return `<p><a href="#/">← Articoli</a></p><h1>${esc(a.titolo)} ${stato(a)}</h1>
    <div class="foto">${foto(a).map((f) => `<img src="${esc(f.url)}" alt="${esc(f.didascalia)}" title="${esc(f.didascalia)}">`).join("")}</div>
    <div class="box"><p>${esc(a.descrizione)}</p><dl>
      <dt>Prezzo</dt><dd class="prezzo">${eur(a.prezzo)}</dd><dt>Quantità</dt><dd>${esc(a["quantità"])}</dd>
      <dt>Condizione</dt><dd>${esc(a.condizione)}</dd><dt>Categoria</dt><dd>${esc(s.categoria)} › ${esc(s.nome)}</dd>
      <dt>Venditore</dt><dd>${esc(persona(v))} · voto medio ${esc(v.valutazione_media)} · ${esc(v.indirizzo.città)}</dd>
      <dt>Pubblicato il</dt><dd>${dt(a.data_pubblicazione)}</dd>
      <dt>Salvato da</dt><dd>${salvato || "nessuno"}</dd><dt>Negli ordini</dt><dd>${ordini || "nessuno"}</dd></dl></div>
    <h2>Messaggi</h2>${msg}`;
}

function ricerca() {
  const opz = (l) => l.map((x) => `<option>${esc(x)}</option>`).join("");
  app.innerHTML = `<h1>Cerca</h1><div class="filtri">
    <input id="q" type="search" placeholder="Cerca per titolo o descrizione">
    <select id="cat"><option value="">Tutte le categorie</option>${opz(db.categorie.map((c) => c.nome))}</select>
    <select id="cond"><option value="">Ogni condizione</option>${opz(["nuovo","usato","ricondizionato"])}</select>
    <select id="st"><option value="">Ogni stato</option>${opz(["attivo","venduto","sospeso"])}</select></div>
    <p class="muto" id="n"></p><div class="griglia" id="ris"></div>`;
  const aggiorna = () => {
    const q = app.querySelector("#q").value.toLowerCase(), cat = app.querySelector("#cat").value;
    const cond = app.querySelector("#cond").value, st = app.querySelector("#st").value;
    const r = db.articoli.filter((a) => (`${a.titolo} ${a.descrizione}`).toLowerCase().includes(q)
      && (!cat || sotto(a).categoria === cat) && (!cond || a.condizione === cond) && (!st || a.stato_annuncio === st));
    app.querySelector("#n").textContent = `${r.length} risultati`;
    app.querySelector("#ris").innerHTML = r.map(card).join("");
  };
  app.querySelectorAll(".filtri input, .filtri select").forEach((e) => e.addEventListener("input", aggiorna));
  aggiorna();
}

function ordini() {
  return `<h1>Ordini</h1>` + db.ordini.map((o) => {
    const righe = filtra("contiene", "id_ordine", o.id_ordine).map((c) => {
      const a = trova("articoli", "id_articolo", c.id_articolo);
      return `<li><a href="#/articolo/${esc(a.id_articolo)}">${esc(a.titolo)}</a> × ${esc(c["quantità"])} a ${eur(c.prezzo_unitario)}</li>`;
    }).join("");
    const pag = filtra("pagamenti", "id_ordine", o.id_ordine).map((p) => `${eur(p.importo)} con ${esc(p.metodo_pagamento)} (${esc(p.stato)}, ${dt(p.data_pagamento)})`).join("; ");
    const sped = filtra("spedizioni", "id_ordine", o.id_ordine).map((s) => `${esc(s.corriere)} ${esc(s.codice_tracking)}, ${esc(s.stato_spedizione)}, da ${esc(persona(trova("venditori","id_venditore",s.id_venditore)))} a ${esc(s.indirizzo_consegna)}`).join("<br>");
    const rec = filtra("recensioni", "id_ordine", o.id_ordine).map((r) => `${"★".repeat(r.voto)} <b>${esc(r.titolo)}</b>: ${esc(r.contenuto)}`).join("<br>");
    return `<div class="box"><b>Ordine ${esc(o.id_ordine)}</b> ${dt(o.data_ordine)} <span class="badge">${esc(o.stato_ordine)}</span>
      <p class="muto">Acquirente: ${esc(persona(trova("acquirenti","CF",o.CF_acquirente)))}${o.note ? " · Note: " + esc(o.note) : ""}</p>
      <ul>${righe}</ul><dl><dt>Totale</dt><dd class="prezzo">${eur(o.importo_totale)}</dd>
      <dt>Pagamento</dt><dd>${pag}</dd><dt>Spedizione</dt><dd>${sped}</dd><dt>Recensione</dt><dd>${rec || "nessuna"}</dd></dl></div>`;
  }).join("");
}

function mostra() {
  const [, vista, id] = location.hash.split("/");
  document.querySelectorAll("nav a").forEach((l) => l.classList.toggle("attivo", l.dataset.v === (vista || "")));
  if (vista === "cerca") ricerca();
  else app.innerHTML = vista === "articolo" ? dettaglio(decodeURIComponent(id || "")) : vista === "ordini" ? ordini() : elenco();
  window.scrollTo(0, 0);
}

// Nome della tabella su Supabase per ogni file JSON dell'app.
const TABELLE = { categorie:"categoria", sottocategorie:"sottocategoria", foto:"foto", articoli:"articolo", acquirenti:"acquirente",
  venditori:"venditore", messaggi:"messaggio", recensioni:"recensione", ordini:"ordine", pagamenti:"pagamento",
  spedizioni:"spedizione", salva:"salva", contiene:"contiene" };

// Riporta le righe del database (minuscole, colonne piatte) alla forma usata dall'app.
function daSupabase(nome, righe) {
  return righe.map((r) => {
    const o = { ...r };
    if ("cf" in o) { o.CF = o.cf; delete o.cf; }
    if ("cf_acquirente" in o) { o.CF_acquirente = o.cf_acquirente; delete o.cf_acquirente; }
    if ("quantita" in o) { o["quantità"] = o.quantita; delete o.quantita; }
    if (nome === "venditori" || nome === "acquirenti") {
      o.nominativo = { nome: o.nome, cognome: o.cognome };
      o.indirizzo = { via: o.via, n_civico: o.n_civico, CAP: o.cap, città: o.citta, provincia: o.provincia };
      ["nome", "cognome", "via", "n_civico", "cap", "citta", "provincia"].forEach((k) => delete o[k]);
    }
    if (o.data_ora) o.data_ora = o.data_ora.replace("T", " ").slice(0, 16);
    return o;
  });
}

async function daDatabase() {
  const r = await Promise.all(NOMI.map((n) =>
    fetch(`${SUPABASE_URL}/rest/v1/${TABELLE[n]}?select=*`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(8000) })
      .then((x) => { if (!x.ok) throw new Error(`${TABELLE[n]}: errore ${x.status}`); return x.json(); })));
  NOMI.forEach((n, i) => (db[n] = daSupabase(n, r[i])));
}

async function daJson() {
  const r = await Promise.all(NOMI.map((n) => fetch(`data/${n}.json`).then((x) => x.json())));
  NOMI.forEach((n, i) => (db[n] = r[i]));
}

async function avvia() {
  let fonte = "database Supabase";
  try {
    await daDatabase();
  } catch (e) {
    console.warn("Supabase non disponibile, uso i file JSON:", e.message);
    fonte = "file JSON locali (database non raggiungibile)";
    try { await daJson(); } catch (e2) { app.textContent = "Impossibile caricare i dati: " + e2.message; return; }
  }
  document.getElementById("fonte").textContent = "Dati: " + fonte;
  window.addEventListener("hashchange", mostra);
  mostra();
}
avvia();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
}
