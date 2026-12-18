// Solid Xpress: legge i dati (Supabase, oppure i JSON in data/) e li mostra.
const NOMI = ["categorie","sottocategorie","foto","articoli","acquirenti","venditori","messaggi","recensioni","ordini","pagamenti","spedizioni","salva","contiene"];
const db = {};
const app = document.getElementById("app");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const eur = (n) => Number(n).toLocaleString("it-IT", { style:"currency", currency:"EUR" });
const dt = (d) => d ? new Date(d.replace(" ", "T")).toLocaleDateString("it-IT") : "";
const trova = (tab, chiave, v) => db[tab].find((r) => r[chiave] === v);
const filtra = (tab, chiave, v) => db[tab].filter((r) => r[chiave] === v);
const persona = (p) => p ? `${p.nominativo.nome} ${p.nominativo.cognome}` : "";
const foto = (a) => filtra("foto", "id_articolo", a.id_articolo).sort((x, y) => x.ordine - y.ordine);
const sotto = (a) => trova("sottocategorie", "id_sottocategoria", a.id_sottocategoria);
const stato = (a) => `<span class="badge ${esc(a.stato_annuncio)}">${esc(a.stato_annuncio)}</span>`;
const stelle = (n) => "★".repeat(Math.round(n || 0)) + "☆".repeat(5 - Math.round(n || 0));
const conta = (f) => db.articoli.filter(f).length;
const nonTrovato = () => `<h1>Pagina non trovata</h1><a href="#/">Torna alla home</a>`;
const linkV = (v) => `<a href="#/venditore/${esc(v.id_venditore)}">${esc(persona(v))}</a>`;

const ORDINA = {
  recenti: ["Più recenti", (a, b) => b.data_pubblicazione.localeCompare(a.data_pubblicazione)],
  prezzo_asc: ["Prezzo crescente", (a, b) => a.prezzo - b.prezzo],
  prezzo_desc: ["Prezzo decrescente", (a, b) => b.prezzo - a.prezzo],
};
const opzOrdina = Object.entries(ORDINA).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join("");
const opzioni = (l) => l.map((x) => `<option>${esc(x)}</option>`).join("");

function card(a) {
  const f = foto(a)[0], s = sotto(a);
  return `<a class="card ${a.stato_annuncio === "venduto" ? "venduto" : ""}" href="#/articolo/${esc(a.id_articolo)}">
    <div class="ph">${f ? `<img src="${esc(f.url)}" alt="${esc(f.didascalia)}" loading="lazy">` : ""}</div>
    <div><span class="muto">${esc(s.nome)} · ${esc(a.condizione)}</span><b>${esc(a.titolo)}</b>
    <span class="prezzo">${eur(a.prezzo)}</span> ${stato(a)}</div></a>`;
}

// Griglia di articoli con menu per ordinare.
function lista(el, articoli) {
  el.innerHTML = `<div class="barra"><span class="muto" id="conta"></span><select id="ord" aria-label="Ordina">${opzOrdina}</select></div><div class="griglia" id="gr"></div>`;
  const agg = () => {
    const r = [...articoli].sort(ORDINA[el.querySelector("#ord").value][1]);
    el.querySelector("#conta").textContent = `${r.length} articol${r.length === 1 ? "o" : "i"}`;
    el.querySelector("#gr").innerHTML = r.map(card).join("") || `<p class="muto">Nessun articolo.</p>`;
    if (el.dataset.pronto) anima(el.querySelector("#gr")); el.dataset.pronto = "1";
  };
  el.querySelector("#ord").addEventListener("input", agg);
  agg();
}

function home() {
  const ultimi = [...db.articoli].sort(ORDINA.recenti[1]).slice(0, 6);
  const cats = db.categorie.map((c, i) => `<a class="cat" style="--h:${(i * 75 + 215) % 360}" href="#/categoria/${encodeURIComponent(c.nome)}"><b>${esc(c.nome)}</b>
    <span class="muto">${esc(c.descrizione)}</span><span class="badge">${conta((a) => sotto(a).categoria === c.nome)} ${conta((a) => sotto(a).categoria === c.nome) === 1 ? "articolo" : "articoli"}</span></a>`).join("");
  return `<section class="hero"><div class="blob b1"></div><div class="blob b2"></div>
    <span class="eyebrow">Il marketplace dell'usato</span><h1>Dai una <em>seconda vita</em> alle cose</h1>
    <p>Trova affari tra oggetti usati e ricondizionati, venduti da persone reali.</p>
    <div class="azioni"><a class="btn" href="#/cerca">Esplora gli articoli</a><a class="btn sec" href="#/ordini">Vedi gli ordini</a></div>
    <div class="stats"><div><b data-n="${db.articoli.length}">0</b><span>articoli</span></div><div><b data-n="${db.venditori.length}">0</b><span>venditori</span></div><div><b data-n="${db.recensioni.length}">0</b><span>recensioni</span></div></div></section>
    <h2>Categorie</h2><div class="bento">${cats}</div>
    <h2>Ultimi arrivi</h2><div class="griglia">${ultimi.map(card).join("")}</div>`;
}

function categoria(nome, sub) {
  const c = trova("categorie", "nome", nome);
  if (!c) { app.innerHTML = nonTrovato(); return; }
  const base = `#/categoria/${encodeURIComponent(nome)}`;
  const chip = (href, t, att) => `<a class="chip ${att ? "attivo" : ""}" href="${href}">${t}</a>`;
  const chips = chip(base, "Tutte", !sub) + filtra("sottocategorie", "categoria", nome).map((s) =>
    chip(`${base}/${esc(s.id_sottocategoria)}`, `${esc(s.nome)} (${conta((a) => a.id_sottocategoria === s.id_sottocategoria)})`, s.id_sottocategoria === sub)).join("");
  app.innerHTML = `<p class="brc"><a href="#/">Home</a> › ${esc(nome)}</p><h1>${esc(nome)}</h1><p class="muto">${esc(c.descrizione)}</p>
    <div class="chips">${chips}</div><div id="lista"></div>`;
  lista(app.querySelector("#lista"), db.articoli.filter((a) => sub ? a.id_sottocategoria === sub : sotto(a).categoria === nome));
}

function dettaglio(id) {
  const a = trova("articoli", "id_articolo", id);
  if (!a) return nonTrovato();
  const s = sotto(a), v = trova("venditori", "id_venditore", a.id_venditore);
  const msg = filtra("messaggi", "id_articolo", id).map((m) => {
    const chi = trova("acquirenti", "CF", m.CF_acquirente);
    return `<div class="box"><b>${esc(persona(chi))}</b> <span class="muto">${esc(m.data_ora)}${m.letto ? "" : " · non letto"}</span>
      <p>${esc(m.testo)}</p>${m.testo_risposta ? `<p class="risposta">${esc(persona(trova("venditori", "id_venditore", m.id_venditore)))} (${dt(m.data_risposta)}): ${esc(m.testo_risposta)}</p>` : ""}</div>`;
  }).join("") || `<p class="muto">Nessun messaggio.</p>`;
  const salvato = filtra("salva", "id_articolo", id).map((r) => `${esc(persona(trova("acquirenti", "CF", r.CF_acquirente)))} (${dt(r.data_salvataggio)}${r.nota ? ", " + esc(r.nota) : ""})`).join("; ");
  const ordini = filtra("contiene", "id_articolo", id).map((c) => `<a href="#/ordini">${esc(c.id_ordine)}</a>`).join(", ");
  const simili = db.articoli.filter((x) => x.id_sottocategoria === a.id_sottocategoria && x.id_articolo !== id);
  return `<p class="brc"><a href="#/">Home</a> › <a href="#/categoria/${encodeURIComponent(s.categoria)}">${esc(s.categoria)}</a> › <a href="#/categoria/${encodeURIComponent(s.categoria)}/${esc(s.id_sottocategoria)}">${esc(s.nome)}</a></p>
    <h1>${esc(a.titolo)} ${stato(a)}</h1>
    <div class="foto">${foto(a).map((f) => `<img src="${esc(f.url)}" alt="${esc(f.didascalia)}" title="${esc(f.didascalia)}">`).join("")}</div>
    <div class="box"><p class="prezzo grande">${eur(a.prezzo)}</p><p>${esc(a.descrizione)}</p><dl>
      <dt>Condizione</dt><dd>${esc(a.condizione)}</dd><dt>Disponibili</dt><dd>${esc(a["quantità"])}</dd>
      <dt>Venditore</dt><dd>${linkV(v)} · <span class="stelle">${stelle(v.valutazione_media)}</span> ${esc(v.valutazione_media ?? "n.d.")}</dd>
      <dt>Pubblicato il</dt><dd>${dt(a.data_pubblicazione)}</dd>
      <dt>Salvato da</dt><dd>${salvato || "nessuno"}</dd><dt>Negli ordini</dt><dd>${ordini || "nessuno"}</dd></dl></div>
    <h2>Messaggi</h2>${msg}
    ${simili.length ? `<h2>Articoli simili</h2><div class="griglia">${simili.map(card).join("")}</div>` : ""}`;
}

function venditore(id) {
  const v = trova("venditori", "id_venditore", id);
  if (!v) { app.innerHTML = nonTrovato(); return; }
  const rec = filtra("recensioni", "id_venditore", id).sort((a, b) => b.data_recensione.localeCompare(a.data_recensione));
  const recHtml = rec.map((r) => {
    const chi = trova("acquirenti", "CF", trova("ordini", "id_ordine", r.id_ordine).CF_acquirente);
    return `<div class="box"><span class="stelle">${stelle(r.voto)}</span> <b>${esc(r.titolo)}</b><p>${esc(r.contenuto)}</p>
      <span class="muto">${esc(persona(chi))} · ${dt(r.data_recensione)}</span></div>`;
  }).join("") || `<p class="muto">Nessuna recensione.</p>`;
  const art = filtra("articoli", "id_venditore", id);
  app.innerHTML = `<p class="brc"><a href="#/">Home</a> › Venditore</p>
    <div class="profilo"><div class="avatar">${esc(v.nominativo.nome[0] + v.nominativo.cognome[0])}</div><div><h1>${esc(persona(v))}</h1>
    <p class="muto">${esc(v.indirizzo.città)} (${esc(v.indirizzo.provincia)}) · iscritto dal ${dt(v.data_registrazione)}</p>
    <p><span class="stelle">${stelle(v.valutazione_media)}</span> ${esc(v.valutazione_media ?? "n.d.")} su 5 · ${rec.length} recension${rec.length === 1 ? "e" : "i"}</p></div></div>
    <h2>Articoli in vendita (${art.length})</h2><div id="lista"></div><h2>Recensioni ricevute</h2>${recHtml}`;
  lista(app.querySelector("#lista"), art);
}

function ricerca() {
  app.innerHTML = `<h1>Cerca</h1><div class="filtri">
    <input id="q" type="search" placeholder="Cerca per titolo o descrizione">
    <select id="cat"><option value="">Tutte le categorie</option>${opzioni(db.categorie.map((c) => c.nome))}</select>
    <select id="cond"><option value="">Ogni condizione</option>${opzioni(["nuovo", "usato", "ricondizionato"])}</select>
    <select id="st"><option value="">Ogni stato</option>${opzioni(["attivo", "venduto", "sospeso"])}</select>
    <input id="pmin" type="number" min="0" placeholder="Prezzo min €"><input id="pmax" type="number" min="0" placeholder="Prezzo max €">
    <select id="ord" aria-label="Ordina">${opzOrdina}</select></div>
    <p class="muto" id="n"></p><div class="griglia" id="ris"></div>`;
  let primo = true; // la prima volta le animazioni le avvia mostra()
  const val = (i) => app.querySelector(i).value;
  const agg = () => {
    const q = val("#q").toLowerCase(), pmin = val("#pmin") === "" ? -Infinity : +val("#pmin"), pmax = val("#pmax") === "" ? Infinity : +val("#pmax");
    const r = db.articoli.filter((a) => (`${a.titolo} ${a.descrizione}`).toLowerCase().includes(q)
      && (!val("#cat") || sotto(a).categoria === val("#cat")) && (!val("#cond") || a.condizione === val("#cond"))
      && (!val("#st") || a.stato_annuncio === val("#st")) && a.prezzo >= pmin && a.prezzo <= pmax).sort(ORDINA[val("#ord")][1]);
    app.querySelector("#n").textContent = `${r.length} risultati`;
    app.querySelector("#ris").innerHTML = r.map(card).join("") || `<p class="muto">Nessun articolo con questi filtri.</p>`;
    if (!primo) anima(app.querySelector("#ris")); primo = false;
  };
  app.querySelectorAll(".filtri input, .filtri select").forEach((e) => e.addEventListener("input", agg));
  agg();
}

function ordini() {
  return `<h1>Ordini</h1>` + db.ordini.map((o) => {
    const righe = filtra("contiene", "id_ordine", o.id_ordine).map((c) => {
      const a = trova("articoli", "id_articolo", c.id_articolo);
      return `<li><a href="#/articolo/${esc(a.id_articolo)}">${esc(a.titolo)}</a> × ${esc(c["quantità"])} a ${eur(c.prezzo_unitario)}</li>`;
    }).join("");
    const pag = filtra("pagamenti", "id_ordine", o.id_ordine).map((p) => `${eur(p.importo)} con ${esc(p.metodo_pagamento)} (${esc(p.stato)}, ${dt(p.data_pagamento)})`).join("; ");
    const sped = filtra("spedizioni", "id_ordine", o.id_ordine).map((s) => `${esc(s.corriere)} ${esc(s.codice_tracking)}, ${esc(s.stato_spedizione)}, da ${linkV(trova("venditori", "id_venditore", s.id_venditore))} a ${esc(s.indirizzo_consegna)}`).join("<br>");
    const rec = filtra("recensioni", "id_ordine", o.id_ordine).map((r) => `<span class="stelle">${stelle(r.voto)}</span> <b>${esc(r.titolo)}</b>: ${esc(r.contenuto)}`).join("<br>");
    return `<div class="box"><b>Ordine ${esc(o.id_ordine)}</b> ${dt(o.data_ordine)} <span class="badge">${esc(o.stato_ordine)}</span>
      <p class="muto">Acquirente: ${esc(persona(trova("acquirenti", "CF", o.CF_acquirente)))}${o.note ? " · Note: " + esc(o.note) : ""}</p>
      <ul>${righe}</ul><dl><dt>Totale</dt><dd class="prezzo">${eur(o.importo_totale)}</dd>
      <dt>Pagamento</dt><dd>${pag}</dd><dt>Spedizione</dt><dd>${sped}</dd><dt>Recensione</dt><dd>${rec || "nessuna"}</dd></dl></div>`;
  }).join("");
}

// Animazioni: comparsa allo scorrimento e numeri che salgono. Disattivate se l'utente lo chiede.
function anima(radice = app) {
  const nums = radice.querySelectorAll("[data-n]");
  const ridotto = matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window);
  nums.forEach((e) => {
    const fine = +e.dataset.n;
    if (ridotto) { e.textContent = fine; return; }
    let t0;
    const passo = (t) => { t0 ??= t; const p = Math.min((t - t0) / 1000, 1); e.textContent = Math.round(fine * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  });
  if (ridotto) return;
  const io = new IntersectionObserver((voci) => voci.forEach((v) => {
    if (!v.isIntersecting) return;
    v.target.classList.add("in"); io.unobserve(v.target);
    setTimeout(() => (v.target.style.transitionDelay = ""), 900);
  }), { threshold: 0.08 });
  radice.querySelectorAll(".card, .cat, .box, .profilo, .hero, h2").forEach((e, i) => {
    e.classList.add("reveal"); e.style.transitionDelay = `${(i % 6) * 70}ms`; io.observe(e);
  });
}

function mostra() {
  const [, vista, id, sub] = location.hash.split("/");
  const sez = vista === "cerca" || vista === "ordini" ? vista : "";
  document.querySelectorAll("nav a").forEach((l) => l.classList.toggle("attivo", l.dataset.v === sez));
  const x = decodeURIComponent(id || "");
  if (vista === "cerca") ricerca();
  else if (vista === "categoria") categoria(x, sub);
  else if (vista === "venditore") venditore(x);
  else app.innerHTML = vista === "articolo" ? dettaglio(x) : vista === "ordini" ? ordini() : home();
  window.scrollTo(0, 0);
  anima();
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

window.addEventListener("scroll", () => document.querySelector("header").classList.toggle("scroll", scrollY > 8), { passive: true });
