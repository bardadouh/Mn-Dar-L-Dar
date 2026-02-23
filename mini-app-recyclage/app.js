const STORAGE_KEY = "nqii_l_houma_v1";
const ECO_POINTS_PER_KG = 2;

const state = loadState();

const el = {
  memberForm: document.getElementById("member-form"),
  lotForm: document.getElementById("lot-form"),
  orderForm: document.getElementById("order-form"),
  lotSeller: document.getElementById("lot-seller"),
  orderBuyer: document.getElementById("order-buyer"),
  lotsBody: document.getElementById("lots-body"),
  txBody: document.getElementById("tx-body"),
  membersList: document.getElementById("members-list"),
  kpiKg: document.getElementById("kpi-kg"),
  kpiValue: document.getElementById("kpi-value"),
  kpiPoints: document.getElementById("kpi-points"),
  kpiLots: document.getElementById("kpi-lots"),
  demoBtn: document.getElementById("demo-btn"),
  toastTemplate: document.getElementById("toast-template")
};

bindEvents();
renderAll();

function bindEvents() {
  el.memberForm.addEventListener("submit", onAddMember);
  el.lotForm.addEventListener("submit", onPublishLot);
  el.orderForm.addEventListener("submit", onReserveOrder);
  el.demoBtn.addEventListener("click", onDemo);
}

function onAddMember(event) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);

  const name = String(data.get("name") || "").trim();
  const district = String(data.get("district") || "").trim();
  const role = String(data.get("role") || "").trim();

  if (!name || !district || !role) {
    notify("Formulaire participant invalide.");
    return;
  }

  state.members.push({
    id: nextId(state.members),
    name,
    district,
    role
  });

  event.currentTarget.reset();
  commit("Participant ajoute.");
}

function onPublishLot(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const sellerId = Number(data.get("sellerId"));
  const material = String(data.get("material") || "").trim();
  const kg = round2(Number(data.get("kg")));
  const price = round2(Number(data.get("price")));

  if (!sellerId || !material || Number.isNaN(kg) || Number.isNaN(price) || kg <= 0 || price <= 0) {
    notify("Formulaire lot invalide.");
    return;
  }

  state.lots.push({
    id: nextId(state.lots),
    sellerId,
    material,
    kg,
    price,
    createdAt: new Date().toISOString()
  });

  event.currentTarget.reset();
  commit("Lot publie.");
}

function onReserveOrder(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const buyerId = Number(data.get("buyerId"));
  const material = String(data.get("material") || "ALL").trim();
  const neededKg = round2(Number(data.get("neededKg")));
  const maxPrice = round2(Number(data.get("maxPrice")));

  if (!buyerId || Number.isNaN(neededKg) || Number.isNaN(maxPrice) || neededKg <= 0 || maxPrice <= 0) {
    notify("Formulaire collecte invalide.");
    return;
  }

  const result = executeMatching({ buyerId, material, neededKg, maxPrice });

  if (result.matchedKg <= 0) {
    notify("Aucun lot compatible trouve.");
    return;
  }

  const msg = result.remainingKg > 0
    ? `Matching partiel: ${result.matchedKg} kg, reste ${result.remainingKg} kg.`
    : `Matching termine: ${result.matchedKg} kg.`;

  event.currentTarget.reset();
  commit(msg);
}

function executeMatching({ buyerId, material, neededKg, maxPrice }) {
  let remaining = neededKg;
  let matched = 0;

  const lots = state.lots
    .filter((lot) => {
      const materialOk = material === "ALL" || lot.material === material;
      return materialOk && lot.sellerId !== buyerId && lot.kg > 0 && lot.price <= maxPrice;
    })
    .sort((a, b) => a.price - b.price || Date.parse(a.createdAt) - Date.parse(b.createdAt));

  for (const lot of lots) {
    if (remaining <= 0) {
      break;
    }

    const tradedKg = round2(Math.min(remaining, lot.kg));
    if (tradedKg <= 0) {
      continue;
    }

    lot.kg = round2(lot.kg - tradedKg);
    remaining = round2(remaining - tradedKg);
    matched = round2(matched + tradedKg);

    state.transactions.unshift({
      id: nextId(state.transactions),
      buyerId,
      sellerId: lot.sellerId,
      material: lot.material,
      kg: tradedKg,
      price: lot.price,
      total: round2(tradedKg * lot.price),
      createdAt: new Date().toISOString()
    });
  }

  state.lots = state.lots.filter((lot) => lot.kg > 0.001);

  return {
    matchedKg: matched,
    remainingKg: round2(remaining)
  };
}

function onDemo() {
  if (state.members.length < 2) {
    notify("Ajoute au moins 2 participants pour la demo.");
    return;
  }

  const seller = randomItem(state.members);
  let buyer = randomItem(state.members);
  while (buyer.id === seller.id) {
    buyer = randomItem(state.members);
  }

  const mats = ["Plastique", "Papier", "Verre", "Metal"];
  const material = randomItem(mats);
  const kg = round2(randomBetween(1, 8));
  const price = round2(randomBetween(0.6, 2.2));

  state.lots.push({
    id: nextId(state.lots),
    sellerId: seller.id,
    material,
    kg,
    price,
    createdAt: new Date().toISOString()
  });

  executeMatching({
    buyerId: buyer.id,
    material,
    neededKg: round2(randomBetween(0.8, kg)),
    maxPrice: round2(price + randomBetween(0.05, 0.5))
  });

  commit("Demo transaction generee.");
}

function renderAll() {
  renderSelects();
  renderMembers();
  renderLots();
  renderTransactions();
  renderKpis();
}

function renderSelects() {
  fillSelect(el.lotSeller, "Choisir un vendeur");
  fillSelect(el.orderBuyer, "Choisir un acheteur");
}

function fillSelect(select, placeholder) {
  select.innerHTML = "";
  const p = document.createElement("option");
  p.value = "";
  p.textContent = placeholder;
  p.disabled = true;
  p.selected = true;
  select.appendChild(p);

  for (const m of state.members) {
    const o = document.createElement("option");
    o.value = String(m.id);
    o.textContent = `${m.name} (${m.role})`;
    select.appendChild(o);
  }

  select.disabled = state.members.length === 0;
}

function renderMembers() {
  el.membersList.innerHTML = "";

  if (state.members.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Aucun participant.";
    el.membersList.appendChild(li);
    return;
  }

  for (const m of state.members) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.role)} - ${escapeHtml(m.district)}</small>`;
    el.membersList.appendChild(li);
  }
}

function renderLots() {
  el.lotsBody.innerHTML = "";

  if (state.lots.length === 0) {
    el.lotsBody.innerHTML = `<tr><td colspan="5">Aucun lot actif.</td></tr>`;
    return;
  }

  const sorted = [...state.lots].sort((a, b) => a.price - b.price);

  for (const lot of sorted) {
    const seller = memberById(lot.sellerId);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(seller?.name || "Inconnu")}</td>
      <td>${escapeHtml(lot.material)}</td>
      <td>${lot.kg.toFixed(2)}</td>
      <td>${formatMad(lot.price)}</td>
      <td>${formatDate(lot.createdAt)}</td>
    `;
    el.lotsBody.appendChild(tr);
  }
}

function renderTransactions() {
  el.txBody.innerHTML = "";

  if (state.transactions.length === 0) {
    el.txBody.innerHTML = `<tr><td colspan="6">Aucune transaction.</td></tr>`;
    return;
  }

  for (const tx of state.transactions.slice(0, 20)) {
    const buyer = memberById(tx.buyerId);
    const seller = memberById(tx.sellerId);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(buyer?.name || "Inconnu")}</td>
      <td>${escapeHtml(seller?.name || "Inconnu")}</td>
      <td>${escapeHtml(tx.material)}</td>
      <td>${tx.kg.toFixed(2)}</td>
      <td>${formatMad(tx.total)}</td>
      <td>${formatDate(tx.createdAt)}</td>
    `;
    el.txBody.appendChild(tr);
  }
}

function renderKpis() {
  const totalKg = round2(state.transactions.reduce((sum, tx) => sum + tx.kg, 0));
  const totalValue = round2(state.transactions.reduce((sum, tx) => sum + tx.total, 0));
  const points = round2(totalKg * ECO_POINTS_PER_KG);

  el.kpiKg.textContent = totalKg.toFixed(2);
  el.kpiValue.textContent = formatMad(totalValue);
  el.kpiPoints.textContent = points.toFixed(0);
  el.kpiLots.textContent = String(state.lots.length);
}

function memberById(id) {
  return state.members.find((m) => m.id === id);
}

function commit(message) {
  saveState(state);
  renderAll();
  notify(message);
}

function notify(message) {
  const toast = el.toastTemplate.content.firstElementChild.cloneNode(true);
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2200);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return seedState();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.members) || !Array.isArray(parsed.lots) || !Array.isArray(parsed.transactions)) {
      return seedState();
    }
    return parsed;
  } catch {
    return seedState();
  }
}

function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

function seedState() {
  return {
    members: [
      { id: 1, name: "Salma El Fassi", district: "Maarif", role: "Foyer" },
      { id: 2, name: "Green Collect", district: "Anfa", role: "Collecteur" },
      { id: 3, name: "Asso Tadamon", district: "Sidi Belyout", role: "Association" }
    ],
    lots: [
      { id: 1, sellerId: 1, material: "Plastique", kg: 5.2, price: 1.3, createdAt: new Date(Date.now() - 70 * 60 * 1000).toISOString() },
      { id: 2, sellerId: 3, material: "Papier", kg: 3.4, price: 0.9, createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString() }
    ],
    transactions: []
  };
}

function nextId(items) {
  return items.reduce((max, i) => Math.max(max, Number(i.id) || 0), 0) + 1;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function round2(value) {
  return Number(value.toFixed(2));
}

function formatMad(value) {
  return `${Number(value).toFixed(2)} MAD`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString("fr-MA", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
