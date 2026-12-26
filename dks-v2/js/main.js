const PHONE = "22890184623";
const $ = (s) => document.querySelector(s);
const fmt = (n) => n.toLocaleString("fr-FR") + " F";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Données (Supabase) ---------- */
let db = null;
try {
  db = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY,
  );
} catch (e) {}
let DISHES = []; // le plat de demain uniquement
const DAYS_FR = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
];
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Togo = UTC
const tomorrow = () => new Date(Date.now() + 864e5);
const closed = () => new Date().getUTCHours() >= 22; // limite : 22 h
const dateKey = () => tomorrow().toISOString().slice(0, 10);
const dateText = () =>
  tomorrow().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/* ---------- Menu mobile, progression, année ---------- */
const burger = $(".burger"),
  menu = $("#menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.addEventListener("click", (e) => {
  if (e.target.tagName === "A") {
    menu.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
});
addEventListener(
  "scroll",
  () => {
    const h = document.documentElement;
    $("#progress").style.width =
      (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
  },
  { passive: true },
);
$("#year").textContent = new Date().getFullYear();

/* ---------- Compteur 1000 ---------- */
(function () {
  const el = $("#count"),
    to = +el.dataset.to;
  if (reduce) return;
  const t0 = performance.now();
  (function tick(t) {
    const p = Math.min((t - t0) / 1300, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
})();

/* ---------- Apparition au défilement ---------- */
const io = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }),
  { threshold: 0.15 },
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- Panier ---------- */
let cart = {};
try {
  // Un panier préparé pour un autre jour de livraison est abandonné
  if (localStorage.getItem("dks-date") === dateKey())
    cart = JSON.parse(localStorage.getItem("dks-cart")) || {};
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem("dks-date", dateKey());
    localStorage.setItem("dks-cart", JSON.stringify(cart));
  } catch (e) {}
};
const dish = (id) => DISHES.find((d) => d.id === id);
const entries = () =>
  Object.entries(cart)
    .map(([k, q]) => {
      const [id, price] = k.split("|");
      return { k, q, d: dish(id), price: +price };
    })
    .filter((x) => x.d);
const total = () => entries().reduce((s, x) => s + x.q * x.price, 0);
const count = () => entries().reduce((s, x) => s + x.q, 0);

let toastT;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 1800);
}

function add(id, price) {
  const k = id + "|" + price;
  cart[k] = (cart[k] || 0) + 1;
  save();
  refresh();
  const portion =
    price === 500 && !dish(id).single
      ? " (Petite)"
      : price === 1000 && !dish(id).single
        ? " (Grande)"
        : "";
  toast("Ajouté : " + dish(id).name + portion);
  const f = $("#cart-bar");
  f.classList.remove("bump");
  void f.offsetWidth;
  f.classList.add("bump"); // Animation de la barre
}
function refresh() {
  const n = count(),
    bar = $("#cart-bar");
  bar.hidden = n === 0;
  if (bar) {
    $("#bar-n").textContent = n;
    $("#bar-t").textContent = fmt(total());
  }
  if ($("#cart").open) renderCart();
}

/* ---------- Grille de plats + filtres ---------- */
let current = DISHES;

function renderGrid() {
  current = DISHES;
  $("#grid").innerHTML = current
    .map((d, i) => {
      // Si c'est le sandwich (pas de choix de portion), on affiche un seul bouton
      const single = d.single;
      const buttons = single
        ? `<button data-id="${d.id}" data-p="500">+ 500 F</button>`
        : `<button data-id="${d.id}" data-p="500">+ Petite</button><button data-id="${d.id}" data-p="1000">+ Grande</button>`;

      const priceLine = single
        ? `<p class="price-line"><b>500 F</b></p>`
        : `<p class="price-line"><b>Petite : 500 F</b> ou <b>Grande : 1000 F</b></p>`;

      return `
    <article class="dish" style="animation-delay:${i * 70}ms">
      <div class="ph"><img src="${esc(d.img)}" alt="${esc(d.name)}" data-i="${i}" loading="lazy"></div>
      <div class="body">
        <h3>${esc(d.name)}</h3>
        ${priceLine}
        <p>${esc(d.desc)}</p>
        <div class="add" style="${single ? "grid-template-columns: 1fr;" : ""}">
          ${buttons}
        </div>
      </div>
    </article>`;
    })
    .join("");
}

$("#grid").addEventListener("click", (e) => {
  const b = e.target.closest(".add button");
  if (b) return add(b.dataset.id, +b.dataset.p);
  const im = e.target.closest("img");
  if (im) openBox(+im.dataset.i);
});
/* ---------- Photo agrandie (flèches, clavier, balayage) ---------- */
const box = $("#lightbox");
let bi = 0;
function showBox() {
  const d = current[bi];
  box.querySelector("img").src = d.img;
  box.querySelector("img").alt = d.name;
  box.querySelector("p").textContent = d.name;
}
function openBox(i) {
  bi = i;
  showBox();
  box.showModal();
}
const go = (s) => {
  bi = (bi + s + current.length) % current.length;
  showBox();
};
box.querySelector(".prev").onclick = () => go(-1);
box.querySelector(".next").onclick = () => go(1);
box.querySelector(".close").onclick = () => box.close();
box.addEventListener("click", (e) => {
  if (e.target === box) box.close();
});
box.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") go(-1);
  if (e.key === "ArrowRight") go(1);
});
let sx = 0;
box.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), {
  passive: true,
});
box.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - sx;
  if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
});

/* ---------- Fenêtre panier ---------- */
const cartBox = $("#cart");
function renderCart() {
  const es = entries();
  $("#lines").innerHTML = es.length
    ? es
        .map((x) => {
          let portionText = "";
          if (!x.d.single) {
            portionText = x.price === 500 ? "Petite portion" : "Grande portion";
            portionText += " · ";
          }
          return `
    <li><span class="nm">${esc(x.d.name)}</span><span class="sub">${portionText}${fmt(x.q * x.price)}</span>
    <span class="stepper"><button data-k="${x.k}" data-s="-1" aria-label="Retirer un">−</button><b>${x.q}</b><button data-k="${x.k}" data-s="1" aria-label="Ajouter un">+</button></span></li>`;
        })
        .join("")
    : '<li class="empty">Votre panier est vide.</li>';
  $("#total").textContent = fmt(total());

  const mode =
    document.querySelector("input[name=mode]:checked")?.value || "emporter";
  const liv = mode === "livraison";
  $("#place-wrap").hidden = !liv;
  const low = liv && total() < 500;
  $("#warn").hidden = !low;
  $("#send").disabled = es.length === 0 || low;
}
$("#bar-open").onclick = () => {
  renderCart();
  cartBox.showModal();
};
cartBox.querySelector(".close").onclick = () => cartBox.close();
cartBox.addEventListener("click", (e) => {
  if (e.target === cartBox) cartBox.close();
});
$("#lines").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  cart[b.dataset.k] = (cart[b.dataset.k] || 0) + Number(b.dataset.s);
  if (cart[b.dataset.k] <= 0) delete cart[b.dataset.k];
  save();
  refresh();
  if (!count()) cartBox.close();
});
document
  .querySelectorAll("input[name=mode]")
  .forEach((r) => r.addEventListener("change", renderCart));
$("#clear").onclick = () => {
  cart = {};
  save();
  refresh();
  cartBox.close();
};

/* ---------- Envoi WhatsApp ---------- */
$("#send").onclick = () => {
  if (closed()) return alert("Les commandes sont fermées depuis 22 h.");
  if (localStorage.getItem("dks-date") !== dateKey()) {
    alert("La journée a changé. La page va se recharger avec le nouveau plat.");
    return location.reload();
  }
  const mode =
    document.querySelector("input[name=mode]:checked")?.value || "emporter";
  const liv = mode === "livraison";
  const name = $("#name").value.trim() || "Client";
  const place = $("#place").value.trim();

  const ref = "DKS-" + Math.floor(1000 + Math.random() * 9000);

  // Mise en forme "Reçu" pour le message WhatsApp
  const lines = entries()
    .map((x) => {
      let portion = "";
      if (!x.d.single) {
        portion = x.price === 500 ? " (Petite)" : " (Grande)";
      }
      return `▪️ ${x.q} × ${x.d.name}${portion}`;
    })
    .join("\n");

  const msg =
    `*NOUVELLE COMMANDE ${ref}* 🍽️\n\n` +
    `📅 *Pour le :* ${dateText()}\n` +
    `👤 *Client :* ${name}\n` +
    `📍 *Mode :* ${liv ? "Livraison sur le campus" : "À emporter / Sur place"}\n` +
    (liv && place ? `🏢 *Lieu :* ${place}\n` : "") +
    `\n📋 *Détail de la commande :*\n${lines}\n\n` +
    `💰 *TOTAL À PAYER : ${fmt(total())}*\n\n` +
    `_Merci_`;

  window.open(
    `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`,
    "_blank",
    "noopener",
  );
};

refresh();

/* ---------- Chargement du menu ---------- */
async function loadMenu() {
  const grid = $("#grid"),
    banner = $("#banner span");
  try {
    const { data, error } = await db
      .from("menu")
      .select("*")
      .eq("disponible", true)
      .order("jour");
    if (error) throw error;
    $(".days").innerHTML = data
      .map(
        (m) =>
          `<article class="day"><img src="${esc(m.image_url || "images/riz.jpg")}" alt="${esc(m.nom)}"><div><p>${DAYS_FR[m.jour]}</p><h3>${esc(m.nom)}</h3></div></article>`,
      )
      .join("");
    const m = closed()
      ? null
      : data.find((x) => x.jour === tomorrow().getUTCDay());
    DISHES = m
      ? [
          {
            id: "j" + m.jour,
            name: m.nom,
            desc: m.description,
            img: m.image_url || "images/riz.jpg",
            single: m.prix_unique,
          },
        ]
      : [];
    banner.textContent = m
      ? `Pour ${dateText()} : ${m.nom}`
      : closed()
        ? "Commandes fermées depuis 22 h"
        : "Pas de commande aujourd’hui";
    renderGrid();
    if (!m)
      grid.innerHTML = `<p class="lead">${banner.textContent}. Commandez la veille du repas, avant 22 h.</p>`;
    refresh();
  } catch (e) {
    console.error(e);
    banner.textContent = "Menu indisponible";
    grid.innerHTML = `<p class="lead">Le menu ne charge pas. <a href="https://wa.me/${PHONE}">Commandez sur WhatsApp</a>.</p>`;
  }
}
loadMenu();
