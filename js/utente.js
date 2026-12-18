// Account: accesso, registrazione, pagina personale e pubblicazione degli articoli.
// Le regole vere (chi puo' fare cosa) sono nel database: qui si guidano solo gli utenti.

const FORM = {};   // gestori dei moduli:  <form data-form="nome">
const AZIONI = {}; // gestori dei pulsanti: <button data-az="nome">

const loggato = () => Api.connesso();
const ruolo = () => S.profilo?.ruolo ?? null;
const vai = (hash) => { if (location.hash === hash) mostra(); else location.hash = hash; };
const campo = (nome, etichetta, attr = "") => `<label class="campo"><span>${etichetta}</span><input name="${nome}" ${attr}></label>`;

// Messaggio che compare per qualche secondo in basso.
function avviso(testo, tipo = "ok") {
  const c = document.getElementById("avvisi");
  if (!c) return;
  const e = document.createElement("div");
  e.className = `avviso-toast ${tipo}`; e.textContent = testo;
  c.append(e);
  setTimeout(() => e.classList.add("esce"), 3800);
  setTimeout(() => e.remove(), 4300);
}

// Aggiorna il link "Accedi / nome" e il numero di articoli nel carrello.
function aggiornaTesta() {
  const a = document.getElementById("lnk-account"), c = document.getElementById("lnk-carrello");
  if (!a || !c) return;
  a.hidden = !S.online;
  a.textContent = !loggato() ? "Accedi" : S.profilo ? S.profilo.nome : "Profilo";
  a.setAttribute("href", loggato() ? "#/account" : "#/accedi");
  const n = S.carrello.reduce((t, r) => t + r.q, 0), badge = c.querySelector(".n");
  c.hidden = !S.online || ruolo() === "venditore";
  badge.hidden = !n; badge.textContent = n;
}

const nonDisponibile = () => `<div class="box pannello"><h1>Funzione non disponibile</h1><p class="muto">Il database non è raggiungibile: l'app mostra solo i dati di esempio. Riprova più tardi.</p><a class="btn" href="#/">Torna alla home</a></div>`;

// ------------------------------------------------------------ accesso
function pagAccedi() {
  if (!S.online) { app.innerHTML = nonDisponibile(); return; }
  app.innerHTML = `<div class="box pannello"><h1>Accedi</h1><p class="muto">Entra per salvare i preferiti, scrivere ai venditori, ordinare o pubblicare articoli.</p>
    <form data-form="accedi">
      ${campo("email", "Email", 'type="email" required autocomplete="email" maxlength="120"')}
      ${campo("password", "Password", 'type="password" required minlength="8" autocomplete="current-password" maxlength="72"')}
      <p class="errore" role="alert" hidden></p>
      <button class="btn" type="submit">Accedi</button>
    </form>
    <p class="muto">Non hai un account? <a href="#/registrati">Registrati</a></p></div>`;
}

FORM.accedi = async (f, d) => {
  await Api.accedi(String(d.get("email")).trim(), String(d.get("password")));
  await dopoAccesso();
};

// Dopo accesso o registrazione: legge il profilo, rilegge i dati (ora anche quelli privati) e va alla pagina giusta.
async function dopoAccesso() {
  S.profilo = await Api.rpc("mio_profilo");
  await ricarica();
  aggiornaTesta();
  const dest = S.profilo ? S.ritorno || "#/account" : "#/registrati";
  S.ritorno = "";
  vai(dest);
}

AZIONI.esci = async () => {
  await Api.esci();
  S.profilo = null; S.ritorno = "";
  await ricarica(); // torna a vedere solo i dati pubblici
  aggiornaTesta();
  avviso("Hai effettuato l'uscita.");
  vai("#/");
};
AZIONI["vai-accedi"] = () => { S.ritorno = location.hash; vai("#/accedi"); };

// ------------------------------------------------------------ registrazione
function pagRegistrati() {
  if (!S.online) { app.innerHTML = nonDisponibile(); return; }
  const completa = loggato(); // account gia' creato, manca solo il profilo
  app.innerHTML = `<div class="box pannello"><h1>${completa ? "Completa il profilo" : "Crea il tuo account"}</h1>
    <p class="muto">${completa ? `Sei collegato come <b>${esc(Api.utente()?.email)}</b>: mancano solo i dati del profilo.` : "Un account ha un solo ruolo: scegli come vuoi usare Solid Xpress."}</p>
    <form data-form="registrati">
      <fieldset class="ruoli"><legend class="muto">Voglio…</legend>
        <label class="ruolo"><input type="radio" name="ruolo" value="acquirente" checked><span><b>Comprare</b><small>Preferiti, messaggi e ordini</small></span></label>
        <label class="ruolo"><input type="radio" name="ruolo" value="venditore"><span><b>Vendere</b><small>Pubblica articoli e rispondi ai messaggi</small></span></label>
      </fieldset>
      ${completa ? "" : campo("email", "Email", 'type="email" required autocomplete="email" maxlength="120"') +
        campo("password", "Password (almeno 8 caratteri)", 'type="password" required minlength="8" maxlength="72" autocomplete="new-password"')}
      <div class="duecol">${campo("nome", "Nome", 'required maxlength="60" autocomplete="given-name"')}${campo("cognome", "Cognome", 'required maxlength="60" autocomplete="family-name"')}</div>
      ${campo("telefono", "Telefono (facoltativo)", 'type="tel" maxlength="15" pattern="[0-9+ ]{6,15}" autocomplete="tel"')}
      <div class="duecol vie">${campo("via", "Via", 'required maxlength="80" autocomplete="address-line1"')}${campo("n_civico", "N. civico", 'required maxlength="10"')}</div>
      <div class="trecol ind">${campo("cap", "CAP", 'required inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code"')}
        ${campo("citta", "Città", 'required maxlength="60" autocomplete="address-level2"')}${campo("provincia", "Prov.", 'required pattern="[A-Za-z]{2}" maxlength="2" autocomplete="address-level1" style="text-transform:uppercase"')}</div>
      <div id="box-piva" hidden>${campo("partita_iva", "Partita IVA (facoltativa, 11 cifre)", 'inputmode="numeric" pattern="[0-9]{11}" maxlength="11"')}</div>
      <p class="muto">Non ti chiediamo il codice fiscale: l'app ne assegna uno dimostrativo. Nome e cognome dei venditori sono pubblici; mail, telefono e indirizzo restano privati.</p>
      <p class="errore" role="alert" hidden></p>
      <button class="btn" type="submit">${completa ? "Salva il profilo" : "Crea account"}</button>
    </form>
    ${completa ? `<p><button class="link" data-az="esci">Esci</button></p>` : `<p class="muto">Hai già un account? <a href="#/accedi">Accedi</a></p>`}</div>`;
}

FORM.registrati = async (f, d) => {
  if (!loggato()) {
    const aperta = await Api.registra(String(d.get("email")).trim(), String(d.get("password")));
    if (!aperta) throw new Error("Account creato, ma Supabase chiede di confermare l'email prima dell'accesso. Conferma dal messaggio ricevuto, poi accedi.");
  }
  const r = d.get("ruolo");
  await Api.rpc("crea_profilo", {
    p_ruolo: r, p_nome: d.get("nome"), p_cognome: d.get("cognome"), p_telefono: d.get("telefono") || null,
    p_via: d.get("via"), p_n_civico: d.get("n_civico"), p_cap: d.get("cap"), p_citta: d.get("citta"), p_provincia: d.get("provincia"),
    p_partita_iva: r === "venditore" ? d.get("partita_iva") || null : null,
  });
  avviso("Profilo creato: benvenuto!");
  await dopoAccesso();
};

// ------------------------------------------------------------ account
function pagAccount() {
  const p = S.profilo, v = p.ruolo === "venditore";
  const ind = `${p.via} ${p.n_civico}, ${p.cap} ${p.citta} (${p.provincia})`;
  app.innerHTML = `<div class="profilo"><div class="avatar">${esc((p.nome[0] + p.cognome[0]).toUpperCase())}</div><div>
      <h1>${esc(p.nome)} ${esc(p.cognome)}</h1><p class="muto"><span class="badge">${v ? "venditore" : "acquirente"}</span> ${esc(p.mail)}</p></div></div>
    <div class="box"><dl><dt>Telefono</dt><dd>${esc(p.telefono || "non indicato")}</dd><dt>Indirizzo</dt><dd>${esc(ind)}</dd>
      ${v ? `<dt>Partita IVA</dt><dd>${esc(p.partita_iva || "non indicata")}</dd>` : ""}
      <dt>Iscritto dal</dt><dd>${dt(p.data_registrazione)}</dd>
      <dt>Codice fiscale</dt><dd>${esc(p.cf)} <span class="muto">(codice dimostrativo, non reale)</span></dd></dl>
      <p class="muto">Questi dati li vedi solo tu${v ? " (di te, il pubblico vede solo nome, cognome e città)" : ""}.</p></div>
    <div class="azioni">${v ? `<a class="btn" href="#/pubblica">Pubblica un articolo</a>` : `<a class="btn" href="#/carrello">Vai al carrello</a>`}
      <a class="btn sec" href="#/ordini">${v ? "Ordini ricevuti" : "I miei ordini"}</a><button class="btn sec" data-az="esci">Esci</button></div>
    ${v ? sezioneVenditore(p) : sezioneAcquirente(p)}`;
  const el = app.querySelector("#lista");
  if (el) lista(el, v ? db.articoli.filter((a) => a.id_venditore === p.id_venditore) : db.salva.filter((s) => s.CF_acquirente === p.cf).map((s) => trova("articoli", "id_articolo", s.id_articolo)).filter(Boolean));
}

function sezioneVenditore(p) {
  const miei = new Set(db.articoli.filter((a) => a.id_venditore === p.id_venditore).map((a) => a.id_articolo));
  const msg = db.messaggi.filter((m) => miei.has(m.id_articolo)).sort((a, b) => !a.testo_risposta - !b.testo_risposta || b.data_ora.localeCompare(a.data_ora));
  const senza = msg.filter((m) => !m.testo_risposta).length;
  return `<h2>Messaggi ricevuti${senza ? ` <span class="badge attivo">${senza} da rispondere</span>` : ""}</h2>
    ${msg.map((m) => boxMessaggio(m, true)).join("") || `<p class="muto">Nessun messaggio.</p>`}
    <h2>I miei articoli</h2><div id="lista"></div>`;
}
const sezioneAcquirente = () => `<h2>I miei preferiti</h2><div id="lista"></div>`;

// ------------------------------------------------------------ pubblicare un articolo
let fotoScelte = []; // [{ blob, url }] foto gia' ridotte, in attesa di essere caricate

function pagPubblica() {
  fotoScelte.forEach((f) => URL.revokeObjectURL(f.url));
  fotoScelte = [];
  app.innerHTML = `<p class="brc"><a href="#/account">Account</a> › Pubblica</p><div class="box pannello largo"><h1>Pubblica un articolo</h1>
    <p class="muto">Le foto vengono ridotte e caricate in modo sicuro. Dopo la pubblicazione l'annuncio è visibile a tutti.</p>
    <form data-form="pubblica">
      ${campo("titolo", "Titolo", 'required minlength="3" maxlength="80"')}
      <div class="duecol"><label class="campo"><span>Categoria</span><select name="categoria" required>${db.categorie.map((c) => `<option>${esc(c.nome)}</option>`).join("")}</select></label>
        <label class="campo"><span>Sottocategoria</span><select name="sottocategoria" required></select></label></div>
      <div class="trecol"><label class="campo"><span>Condizione</span><select name="condizione"><option>nuovo</option><option selected>usato</option><option>ricondizionato</option></select></label>
        ${campo("prezzo", "Prezzo (€)", 'required inputmode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="es. 25,00"')}
        ${campo("quantita", "Quantità", 'type="number" required min="1" max="99" value="1"')}</div>
      <label class="campo"><span>Descrizione (facoltativa)</span><textarea name="descrizione" rows="4" maxlength="1000"></textarea></label>
      <div class="campo"><span>Foto (da 1 a 5)</span>
        <label class="drop"><input class="vh" type="file" accept="image/*" multiple data-foto><b>+ Aggiungi foto</b><small>JPEG, PNG o WebP</small></label>
        <div class="anteprime" id="anteprime"></div><p class="errore" id="err-foto" role="alert" hidden></p></div>
      <p class="errore" role="alert" hidden></p>
      <button class="btn" type="submit">Pubblica</button>
    </form></div>`;
  riempiSottocategorie();
}

function riempiSottocategorie() {
  const c = app.querySelector("[name=categoria]"), s = app.querySelector("[name=sottocategoria]");
  if (c && s) s.innerHTML = filtra("sottocategorie", "categoria", c.value).map((x) => `<option value="${esc(x.id_sottocategoria)}">${esc(x.nome)}</option>`).join("");
}

// Riduce la foto a max 1600 px e la salva come JPEG: pesa poco e rispetta il limite di 3 MB.
async function comprimi(file) {
  if (!file.type.startsWith("image/")) throw new Error("non è un'immagine");
  if (file.size > 30 * 1024 * 1024) throw new Error("file troppo grande");
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch {
    img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("immagine non leggibile")); i.src = URL.createObjectURL(file); });
  }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // le trasparenze del PNG diventano bianche
  g.drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.7, 0.55]) {
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    if (b && b.size <= 2.8 * 1024 * 1024) return b;
  }
  throw new Error("immagine troppo pesante");
}

function disegnaAnteprime() {
  const box = document.getElementById("anteprime");
  if (box) box.innerHTML = fotoScelte.map((f, i) => `<div class="mini"><img src="${f.url}" alt="Anteprima foto ${i + 1}"><button type="button" data-az="togli-foto" data-i="${i}" aria-label="Rimuovi foto ${i + 1}">×</button></div>`).join("");
}
const nascondiErroriFoto = () => document.querySelectorAll("[data-form=pubblica] .errore").forEach((e) => (e.hidden = true));
AZIONI["togli-foto"] = (el) => { const [x] = fotoScelte.splice(+el.dataset.i, 1); if (x) URL.revokeObjectURL(x.url); disegnaAnteprime(); nascondiErroriFoto(); };

document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.matches("input[name=ruolo]")) document.getElementById("box-piva")?.toggleAttribute("hidden", t.value !== "venditore");
  if (t.matches("select[name=categoria]")) riempiSottocategorie();
  if (t.matches("input[data-foto]")) {
    const err = document.getElementById("err-foto");
    nascondiErroriFoto();
    const messaggi = [];
    for (const file of [...t.files]) {
      if (fotoScelte.length >= 5) { messaggi.push("Massimo 5 foto."); break; }
      try { const blob = await comprimi(file); fotoScelte.push({ blob, url: URL.createObjectURL(blob) }); }
      catch (x) { messaggi.push(`${file.name}: ${x.message}.`); }
    }
    t.value = "";
    disegnaAnteprime();
    if (messaggi.length) { err.textContent = messaggi.join(" "); err.hidden = false; }
  }
});

FORM.pubblica = async (f, d) => {
  if (!fotoScelte.length) throw new Error("Aggiungi almeno una foto.");
  const prezzo = parseFloat(String(d.get("prezzo")).replace(",", "."));
  if (!(prezzo >= 0.5)) throw new Error("Il prezzo minimo è 0,50 €.");
  const caricate = [], bottone = f.querySelector("button[type=submit]");
  let id;
  try {
    for (const [i, x] of fotoScelte.entries()) {
      bottone.textContent = `Carico la foto ${i + 1} di ${fotoScelte.length}…`;
      caricate.push(await Api.caricaFoto(x.blob));
    }
    bottone.textContent = "Pubblico…";
    id = await Api.rpc("pubblica_articolo", {
      p_titolo: d.get("titolo"), p_descrizione: d.get("descrizione") || "", p_condizione: d.get("condizione"), p_prezzo: prezzo,
      p_quantita: parseInt(d.get("quantita"), 10), p_id_sottocategoria: d.get("sottocategoria"), p_foto: caricate.map((c) => c.url),
    });
  } catch (e) {
    if (caricate.length) Api.eliminaFoto(caricate.map((c) => c.percorso)).catch(() => {}); // ripulisce le foto gia' caricate
    throw e;
  }
  fotoScelte.forEach((x) => URL.revokeObjectURL(x.url)); fotoScelte = [];
  await ricarica(["articoli", "foto"]);
  avviso("Articolo pubblicato!");
  vai(`#/articolo/${encodeURIComponent(id)}`);
};

// ------------------------------------------------------------ gestione di moduli e pulsanti (una volta sola, per tutta l'app)
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f || !FORM[f.dataset.form]) return;
  e.preventDefault();
  if (f.dataset.occupato) return;           // evita il doppio invio
  f.dataset.occupato = "1";
  const b = f.querySelector("button[type=submit]"), er = f.querySelector(".errore:not(#err-foto)"), testo = b?.textContent;
  if (er) er.hidden = true;
  if (b) { b.disabled = true; b.textContent = "Attendi…"; }
  try { await FORM[f.dataset.form](f, new FormData(f)); }
  catch (x) { if (er) { er.textContent = x.message || "Operazione non riuscita."; er.hidden = false; } else avviso(x.message, "errore"); }
  finally { delete f.dataset.occupato; if (b) { b.disabled = false; b.textContent = testo; } }
});

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-az]");
  if (!el || !AZIONI[el.dataset.az]) return;
  e.preventDefault();
  if (el.dataset.occupato) return;
  el.dataset.occupato = "1";
  try { await AZIONI[el.dataset.az](el); }
  catch (x) { avviso(x.message || "Operazione non riuscita.", "errore"); }
  finally { delete el.dataset.occupato; }
});
