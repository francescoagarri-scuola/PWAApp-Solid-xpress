// Service worker di Solid Xpress.
// Strategia: network first. Si prova sempre la rete (cosi' gli aggiornamenti arrivano subito)
// e si usa la cache solo se si e' offline.
// Quando cambi un file dell'app, aumenta il numero di CACHE_VERSION.

const CACHE_VERSION = "v7";
const CACHE_NAME = `solid-xpress-${CACHE_VERSION}`;

// Percorsi relativi alla posizione di questo file, cosi' funzionano
// anche su GitHub Pages (/PWAApp-Solid-xpress/).
const FILE_DA_SALVARE = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/acquisti.js",
  "./js/api.js",
  "./js/app.js",
  "./js/config.js",
  "./js/utente.js",
  "./manifest.json",
  "./data/acquirenti.json",
  "./data/articoli.json",
  "./data/categorie.json",
  "./data/contiene.json",
  "./data/foto.json",
  "./data/messaggi.json",
  "./data/ordini.json",
  "./data/pagamenti.json",
  "./data/recensioni.json",
  "./data/salva.json",
  "./data/sottocategorie.json",
  "./data/spedizioni.json",
  "./data/venditori.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./img/F1.svg",
  "./img/F2.svg",
  "./img/F3.svg",
  "./img/F4.svg",
  "./img/F5.svg",
  "./img/F6.svg",
  "./img/F7.svg",
  "./img/F8.svg"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILE_DA_SALVARE.map((f) => new Request(f, { cache: "reload" }))))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  // Elimina le cache delle versioni precedenti.
  evento.waitUntil(
    caches.keys().then((nomi) =>
      Promise.all(
        nomi
          .filter((nome) => nome.startsWith("solid-xpress-") && nome !== CACHE_NAME)
          .map((nome) => caches.delete(nome))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== "GET") return;
  if (new URL(richiesta.url).origin !== self.location.origin) return;

  evento.respondWith(
    fetch(richiesta, { cache: "no-cache" })
      .then((risposta) => {
        if (risposta.ok) {
          const copia = risposta.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(richiesta, copia));
        }
        return risposta;
      })
      .catch(() =>
        caches.match(richiesta).then((inCache) => {
          if (inCache) return inCache;
          if (richiesta.mode === "navigate") return caches.match("./index.html");
        })
      )
  );
});
