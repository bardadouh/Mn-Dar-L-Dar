const STORAGE_KEY = "mndarl_dar_v1";
const CO2_FACTOR_KG_PER_KWH = 0.65;

const state = loadState();

const el = {
  householdForm: document.getElementById("household-form"),
  offerForm: document.getElementById("offer-form"),
  orderForm: document.getElementById("market-order-form"),
  offerSellerSelect: document.getElementById("offer-seller"),
  orderBuyerSelect: document.getElementById("order-buyer"),
  offersBody: document.getElementById("offers-body"),
  transactionsBody: document.getElementById("transactions-body"),
  householdList: document.getElementById("household-list"),
  kpiKwh: document.getElementById("kpi-kwh"),
  kpiRevenue: document.getElementById("kpi-revenue"),
  kpiPrice: document.getElementById("kpi-price"),
  kpiCo2: document.getElementById("kpi-co2"),
  toastTemplate: document.getElementById("toast-template"),
  demoBtn: document.getElementById("demo-btn")
};

bindEvents();
renderAll();

function bindEvents() {
  el.householdForm.addEventListener("submit", onCreateHousehold);
  el.offerForm.addEventListener("submit", onCreateOffer);
  el.orderForm.addEventListener("submit", onCreateOrder);
  el.demoBtn.addEventListener("click", onDemoTransaction);
}

function onCreateHousehold(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);

  const name = String(data.get("name") || "").trim();
  const district = String(data.get("district") || "").trim();
  const production = Number(data.get("production"));
  const consumption = Number(data.get("consumption"));

  if (!name || !district || Number.isNaN(production) || Number.isNaN(consumption)) {
    notify("Veuillez remplir tous les champs du foyer.");
    return;
  }

  state.households.push({
    id: nextId(state.households),
    name,
    district,
    production,
    consumption
  });

  form.reset();
  commit("Foyer ajoute avec succes.");
}

function onCreateOffer(event) {
  event.preventDefault();

  if (state.households.length < 1) {
    notify("Ajoutez d'abord un foyer.");
    return;
  }

  const data = new FormData(event.currentTarget);
  const sellerId = Number(data.get("sellerId"));
  const kwh = round2(Number(data.get("kwh")));
  const price = round2(Number(data.get("price")));

  if (!sellerId || Number.isNaN(kwh) || Number.isNaN(price) || kwh <= 0 || price <= 0) {
    notify("Formulaire offre invalide.");
    return;
  }

  state.offers.push({
    id: nextId(state.offers),
    sellerId,
    kwh,
    price,
    createdAt: new Date().toISOString()
  });

  event.currentTarget.reset();
  commit("Offre publiee.");
}

function onCreateOrder(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const buyerId = Number(data.get("buyerId"));
  const neededKwh = round2(Number(data.get("neededKwh")));
  const maxPrice = round2(Number(data.get("maxPrice")));

  if (!buyerId || Number.isNaN(neededKwh) || Number.isNaN(maxPrice) || neededKwh <= 0 || maxPrice <= 0) {
    notify("Formulaire achat invalide.");
    return;
  }

  const result = executeMarketOrder({ buyerId, neededKwh, maxPrice });

  if (result.fulfilledKwh <= 0) {
    notify("Aucune offre compatible trouvee.");
    return;
  }

  const detail = result.remainingKwh > 0
    ? `Achat partiel: ${result.fulfilledKwh} kWh, reste ${result.remainingKwh} kWh.`
    : `Achat execute: ${result.fulfilledKwh} kWh.`;

  event.currentTarget.reset();
  commit(detail);
}

function onDemoTransaction() {
  if (state.households.length < 2) {
    notify("Ajoutez au moins 2 foyers pour lancer une demo.");
    return;
  }

  const seller = randomItem(state.households);
  let buyer = randomItem(state.households);

  while (buyer.id === seller.id) {
    buyer = randomItem(state.households);
  }

  const kwh = round2(randomBetween(1, 4));
  const price = round2(randomBetween(0.85, 1.7));

  state.offers.push({
    id: nextId(state.offers),
    sellerId: seller.id,
    kwh,
    price,
    createdAt: new Date().toISOString()
  });

  executeMarketOrder({
    buyerId: buyer.id,
    neededKwh: round2(randomBetween(0.8, kwh)),
    maxPrice: round2(price + randomBetween(0.05, 0.4))
  });

  commit("Transaction de demonstration generee.");
}

function executeMarketOrder({ buyerId, neededKwh, maxPrice }) {
  let remaining = neededKwh;
  let fulfilled = 0;

  const offers = state.offers
    .filter((offer) => offer.sellerId !== buyerId && offer.kwh > 0 && offer.price <= maxPrice)
    .sort((a, b) => a.price - b.price || Date.parse(a.createdAt) - Date.parse(b.createdAt));

  for (const offer of offers) {
    if (remaining <= 0) {
      break;
    }

    const tradedKwh = round2(Math.min(remaining, offer.kwh));
    if (tradedKwh <= 0) {
      continue;
    }

    offer.kwh = round2(offer.kwh - tradedKwh);
    remaining = round2(remaining - tradedKwh);
    fulfilled = round2(fulfilled + tradedKwh);

    state.transactions.unshift({
      id: nextId(state.transactions),
      buyerId,
      sellerId: offer.sellerId,
      kwh: tradedKwh,
      price: offer.price,
      total: round2(tradedKwh * offer.price),
      createdAt: new Date().toISOString()
    });
  }

  state.offers = state.offers.filter((offer) => offer.kwh > 0.001);
  return {
    fulfilledKwh: fulfilled,
    remainingKwh: round2(remaining)
  };
}

function renderAll() {
  renderSelects();
  renderHouseholds();
  renderOffers();
  renderTransactions();
  renderKpis();
}

function renderSelects() {
  renderSelect(el.offerSellerSelect, "Choisir un vendeur");
  renderSelect(el.orderBuyerSelect, "Choisir un acheteur");
}

function renderSelect(selectElement, placeholder) {
  selectElement.innerHTML = "";

  const placeholderOption = document.createElement("option");
  placeholderOption.value = "";
  placeholderOption.disabled = true;
  placeholderOption.selected = true;
  placeholderOption.textContent = placeholder;
  selectElement.appendChild(placeholderOption);

  for (const h of state.households) {
    const option = document.createElement("option");
    option.value = String(h.id);
    option.textContent = `${h.name} (${h.district})`;
    selectElement.appendChild(option);
  }

  selectElement.disabled = state.households.length === 0;
}

function renderHouseholds() {
  el.householdList.innerHTML = "";

  if (state.households.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "Aucun foyer pour le moment.";
    el.householdList.appendChild(empty);
    return;
  }

  for (const h of state.households) {
    const surplus = round2(Math.max(0, h.production - h.consumption));
    const deficit = round2(Math.max(0, h.consumption - h.production));

    const item = document.createElement("li");
    item.innerHTML = `
      <strong>${escapeHtml(h.name)}</strong>
      <small>${escapeHtml(h.district)}</small><br />
      <small>Prod: ${h.production} kWh | Conso: ${h.consumption} kWh</small><br />
      <small>Surplus: ${surplus} kWh | Besoin: ${deficit} kWh</small>
    `;
    el.householdList.appendChild(item);
  }
}

function renderOffers() {
  el.offersBody.innerHTML = "";

  if (state.offers.length === 0) {
    el.offersBody.innerHTML = `<tr><td colspan="5">Aucune offre active.</td></tr>`;
    return;
  }

  const sorted = [...state.offers].sort((a, b) => a.price - b.price);

  for (const offer of sorted) {
    const seller = householdById(offer.sellerId);
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHtml(seller?.name || "Inconnu")}</td>
      <td>${escapeHtml(seller?.district || "-")}</td>
      <td>${offer.kwh.toFixed(2)}</td>
      <td>${formatMAD(offer.price)}</td>
      <td>${formatDateTime(offer.createdAt)}</td>
    `;

    el.offersBody.appendChild(row);
  }
}

function renderTransactions() {
  el.transactionsBody.innerHTML = "";

  if (state.transactions.length === 0) {
    el.transactionsBody.innerHTML = `<tr><td colspan="6">Aucune transaction.</td></tr>`;
    return;
  }

  for (const tx of state.transactions.slice(0, 20)) {
    const buyer = householdById(tx.buyerId);
    const seller = householdById(tx.sellerId);
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHtml(buyer?.name || "Inconnu")}</td>
      <td>${escapeHtml(seller?.name || "Inconnu")}</td>
      <td>${tx.kwh.toFixed(2)}</td>
      <td>${formatMAD(tx.price)}</td>
      <td>${formatMAD(tx.total)}</td>
      <td>${formatDateTime(tx.createdAt)}</td>
    `;

    el.transactionsBody.appendChild(row);
  }
}

function renderKpis() {
  const totalKwh = round2(state.transactions.reduce((sum, tx) => sum + tx.kwh, 0));
  const totalRevenue = round2(state.transactions.reduce((sum, tx) => sum + tx.total, 0));
  const avgPrice = totalKwh > 0 ? round2(totalRevenue / totalKwh) : 0;
  const savedCo2 = round2(totalKwh * CO2_FACTOR_KG_PER_KWH);

  el.kpiKwh.textContent = totalKwh.toFixed(2);
  el.kpiRevenue.textContent = formatMAD(totalRevenue);
  el.kpiPrice.textContent = formatMAD(avgPrice);
  el.kpiCo2.textContent = `${savedCo2.toFixed(2)} kg`;
}

function householdById(id) {
  return state.households.find((h) => h.id === id);
}

function commit(message) {
  saveState(state);
  renderAll();
  notify(message);
}

function notify(message) {
  const node = el.toastTemplate.content.firstElementChild.cloneNode(true);
  node.textContent = message;
  document.body.appendChild(node);

  setTimeout(() => {
    node.remove();
  }, 2200);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return seedState();
    }
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.households) || !Array.isArray(parsed.offers) || !Array.isArray(parsed.transactions)) {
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
    households: [
      { id: 1, name: "Famille Amrani", district: "Hay Riad", production: 11.4, consumption: 7.2 },
      { id: 2, name: "Residence Atlas", district: "Agdal", production: 6.2, consumption: 8.9 },
      { id: 3, name: "Maison Zerktouni", district: "Souissi", production: 9.5, consumption: 5.8 }
    ],
    offers: [
      { id: 1, sellerId: 1, kwh: 4.2, price: 1.1, createdAt: new Date(Date.now() - 55 * 60 * 1000).toISOString() },
      { id: 2, sellerId: 3, kwh: 2.7, price: 1.22, createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString() }
    ],
    transactions: []
  };
}

function nextId(collection) {
  return collection.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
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

function formatMAD(value) {
  return `${Number(value).toFixed(2)} MAD`;
}

function formatDateTime(iso) {
  const date = new Date(iso);
  return date.toLocaleString("fr-MA", {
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
