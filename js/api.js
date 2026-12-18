// Collegamento a Supabase senza librerie: dati (REST), accesso (Auth) e foto (Storage).
// Qui nel browser c'e' SOLO la chiave "publishable". Le regole vere stanno nel database (script sql/04).

// Stato condiviso dell'app.
const S = {
  online: true,      // false se il database non e' raggiungibile (si usano i file JSON, sola lettura)
  profilo: null,     // risposta di mio_profilo() oppure null (visitatore o profilo ancora da completare)
  carrello: [],      // [{ id: "A1", q: 1 }], salvato nel browser
  ritorno: "",       // pagina a cui tornare dopo l'accesso
  flash: "",         // messaggio da mostrare nella pagina successiva
};

const Api = (() => {
  const CHIAVE = "solidxpress.sessione";
  let sess = null; // { access_token, refresh_token, expires_at, user: { id, email } }
  try { sess = JSON.parse(localStorage.getItem(CHIAVE)); } catch { sess = null; }
  if (!sess || !sess.access_token || !sess.refresh_token || !sess.user?.id) sess = null;

  // Il browser puo' rifiutare localStorage (navigazione privata): in quel caso la sessione dura finche' la pagina e' aperta.
  const memorizza = (s) => {
    sess = s;
    try { s ? localStorage.setItem(CHIAVE, JSON.stringify(s)) : localStorage.removeItem(CHIAVE); } catch { /* ignora */ }
  };
  const intest = (extra = {}) => ({ apikey: SUPABASE_PUBLISHABLE_KEY, ...extra });
  const adesso = () => Math.floor(Date.now() / 1000);

  const sessioneDa = (j) => ({
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: j.expires_at || adesso() + (j.expires_in || 3600),
    user: { id: j.user?.id || decodifica(j.access_token).sub, email: j.user?.email || decodifica(j.access_token).email },
  });
  function decodifica(jwt) {
    try { return JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return {}; }
  }

  // ---- messaggi d'errore in italiano (mai il testo inglese del server) ----
  const ERR_AUTH = {
    invalid_credentials: "Email o password non corrette.",
    user_already_exists: "Esiste già un account con questa email: prova ad accedere.",
    email_exists: "Esiste già un account con questa email: prova ad accedere.",
    weak_password: "Password troppo debole: usa almeno 8 caratteri.",
    over_request_rate_limit: "Troppi tentativi: riprova tra qualche minuto.",
    over_email_send_rate_limit: "Troppe email inviate: riprova più tardi.",
    email_not_confirmed: "Devi prima confermare l'email (controlla la posta).",
    signup_disabled: "Le registrazioni sono disattivate.",
    email_address_invalid: "Indirizzo email non valido.",
    validation_failed: "Dati non validi: controlla email e password.",
  };
  function testoErrore(tipo, stato, j) {
    if (tipo === "auth") return ERR_AUTH[j?.error_code] || ERR_AUTH[j?.code] || `Accesso non riuscito (errore ${stato}).`;
    if (tipo === "storage") {
      const m = String(j?.message || "").toLowerCase();
      if (stato === 413 || m.includes("too large") || m.includes("exceeded")) return "La foto è troppo pesante (massimo 3 MB).";
      if (m.includes("mime") || stato === 415) return "Formato foto non ammesso (solo JPEG, PNG o WebP).";
      if (stato === 401 || stato === 403 || m.includes("row-level security")) return "Non puoi caricare foto: serve un account venditore.";
      return `Caricamento foto non riuscito (errore ${stato}).`;
    }
    // REST / funzioni del database
    if (j?.code === "P0001" && j.message) return j.message;                 // regole scritte da noi (RAISE EXCEPTION)
    if (j?.code === "PGRST202" || j?.code === "42883") return "Il database non è aggiornato: esegui lo script 04_accesso_e_scrittura.sql in Supabase.";
    if (stato === 401 || j?.code === "PGRST301") return "Sessione scaduta: accedi di nuovo.";
    if (j?.code === "42501") return "Operazione non consentita.";
    return `Operazione non riuscita (errore ${stato}).`;
  }

  async function chiama(tipo, url, opz, ms = 30000) {
    let r;
    try { r = await fetch(url, { ...opz, signal: AbortSignal.timeout(ms) }); }
    catch { throw Object.assign(new Error(navigator.onLine ? "Il server non risponde: riprova." : "Sei offline: collegati a internet."), { rete: true }); }
    const testo = await r.text();
    let j = null;
    try { j = testo ? JSON.parse(testo) : null; } catch { j = r.ok ? testo : null; } // risposta riuscita ma non JSON (es. un id senza virgolette): si usa il testo
    if (!r.ok) {
      const e = new Error(testoErrore(tipo, r.status, j));
      e.stato = r.status; e.codice = j?.code || j?.error_code;
      throw e;
    }
    return j;
  }

  // ---- sessione ----
  let inRinnovo = null; // un solo rinnovo alla volta (il refresh token si puo' usare una volta)
  function rinnova() {
    if (!sess) return Promise.reject(new Error("Non hai effettuato l'accesso."));
    inRinnovo ??= chiama("auth", `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: intest({ "Content-Type": "application/json" }), body: JSON.stringify({ refresh_token: sess.refresh_token }),
    }).then((j) => memorizza(sessioneDa(j)))
      .catch((e) => { if (!e.rete) memorizza(null); throw e; }) // token non piu' valido: si esce. Se manca solo la rete, si resta collegati.
      .finally(() => (inRinnovo = null));
    return inRinnovo;
  }
  async function token() {
    if (!sess) return null;
    if (sess.expires_at - adesso() < 60) await rinnova();
    return sess?.access_token ?? null;
  }

  // ---- REST ----
  async function rest(percorso, { metodo = "GET", corpo, anonimo = false, timeout } = {}) {
    for (let tentativo = 0; ; tentativo++) {
      const t = anonimo ? null : await token();
      try {
        return await chiama("rest", `${SUPABASE_URL}/rest/v1/${percorso}`, {
          method: metodo,
          headers: intest({ ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}) }),
          body: corpo === undefined ? undefined : JSON.stringify(corpo),
        }, timeout);
      } catch (e) {
        if (e.stato === 401 && sess && tentativo === 0) { await rinnova(); continue; } // token scaduto: un nuovo tentativo
        throw e;
      }
    }
  }

  return {
    connesso: () => !!sess,
    utente: () => sess?.user ?? null,
    rest,
    rpc: (nome, argomenti = {}) => rest(`rpc/${nome}`, { metodo: "POST", corpo: argomenti }),

    async registra(email, password) {
      const j = await chiama("auth", `${SUPABASE_URL}/auth/v1/signup`, {
        method: "POST", headers: intest({ "Content-Type": "application/json" }), body: JSON.stringify({ email, password }),
      });
      if (j?.access_token) { memorizza(sessioneDa(j)); return true; }
      return false; // il progetto richiede la conferma via email: nessuna sessione finche' non conferma
    },
    async accedi(email, password) {
      const j = await chiama("auth", `${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST", headers: intest({ "Content-Type": "application/json" }), body: JSON.stringify({ email, password }),
      });
      memorizza(sessioneDa(j));
    },
    async esci() {
      const t = sess?.access_token;
      memorizza(null);
      if (t) { try { await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: intest({ Authorization: `Bearer ${t}` }) }); } catch { /* gia' uscito in locale */ } }
    },
    // Se si arriva dal link di conferma email (#access_token=...), apre la sessione.
    daLink(hash) {
      if (!hash.startsWith("#access_token=")) return false;
      const p = new URLSearchParams(hash.slice(1));
      const at = p.get("access_token"), rt = p.get("refresh_token");
      if (!at || !rt) return false;
      const c = decodifica(at);
      if (!c.sub) return false;
      memorizza({ access_token: at, refresh_token: rt, expires_at: +p.get("expires_at") || c.exp || adesso() + 3600, user: { id: c.sub, email: c.email } });
      return true;
    },

    // ---- foto (Storage): ogni venditore scrive solo nella cartella col proprio id ----
    async caricaFoto(blob) {
      const uid = sess?.user?.id;
      if (!uid) throw new Error("Accedi per caricare le foto.");
      const nome = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const t = await token();
      await chiama("storage", `${SUPABASE_URL}/storage/v1/object/foto-articoli/${uid}/${nome}`, {
        method: "POST",
        headers: intest({ Authorization: `Bearer ${t}`, "Content-Type": "image/jpeg", "cache-control": "31536000", "x-upsert": "false" }),
        body: blob,
      });
      return { percorso: `${uid}/${nome}`, url: `${SUPABASE_URL}/storage/v1/object/public/foto-articoli/${uid}/${nome}` };
    },
    async eliminaFoto(percorsi) { // serve solo a ripulire se la pubblicazione fallisce
      const t = await token();
      await chiama("storage", `${SUPABASE_URL}/storage/v1/object/foto-articoli`, {
        method: "DELETE", headers: intest({ Authorization: `Bearer ${t}`, "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: percorsi }),
      });
    },
  };
})();
