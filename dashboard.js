const KEYS = {
  energy: "mndarl_dar_v1",
  recycle: "nqii_l_houma_v1",
  community: "weld_lblad_v1"
};

const el = {
  refreshBtn: document.getElementById("refresh-btn"),
  updatedAt: document.getElementById("updated-at"),
  emptyState: document.getElementById("empty-state"),
  kpiApps: document.getElementById("kpi-apps"),
  kpiTransactions: document.getElementById("kpi-transactions"),
  kpiKwh: document.getElementById("kpi-kwh"),
  kpiKg: document.getElementById("kpi-kg"),
  kpiAlerts: document.getElementById("kpi-alerts"),
  kpiVotes: document.getElementById("kpi-votes"),
  mHouseholds: document.getElementById("m-households"),
  mOffers: document.getElementById("m-offers"),
  mTransactions: document.getElementById("m-transactions"),
  mValue: document.getElementById("m-value"),
  nMembers: document.getElementById("n-members"),
  nLots: document.getElementById("n-lots"),
  nTransactions: document.getElementById("n-transactions"),
  nValue: document.getElementById("n-value"),
  wResidents: document.getElementById("w-residents"),
  wEvents: document.getElementById("w-events"),
  wAlerts: document.getElementById("w-alerts"),
  wVotes: document.getElementById("w-votes")
};

el.refreshBtn.addEventListener("click", renderDashboard);
renderDashboard();

function renderDashboard() {
  const energy = loadJson(KEYS.energy, {
    households: [],
    offers: [],
    transactions: []
  });
  const recycle = loadJson(KEYS.recycle, {
    members: [],
    lots: [],
    transactions: []
  });
  const community = loadJson(KEYS.community, {
    residents: [],
    events: [],
    alerts: [],
    initiatives: []
  });

  const energyTxCount = energy.transactions.length;
  const recycleTxCount = recycle.transactions.length;
  const totalVotes = sumVotes(community.initiatives);
  const activeAlerts = community.alerts.filter((a) => a.status === "active").length;
  const energyKwh = round2(sumBy(energy.transactions, "kwh"));
  const recycleKg = round2(sumBy(recycle.transactions, "kg"));
  const energyValue = round2(sumBy(energy.transactions, "total"));
  const recycleValue = round2(sumBy(recycle.transactions, "total"));

  let activeApps = 0;
  if (hasData(energy)) {
    activeApps += 1;
  }
  if (hasData(recycle)) {
    activeApps += 1;
  }
  if (hasData(community)) {
    activeApps += 1;
  }

  el.kpiApps.textContent = String(activeApps);
  el.kpiTransactions.textContent = String(energyTxCount + recycleTxCount);
  el.kpiKwh.textContent = energyKwh.toFixed(2);
  el.kpiKg.textContent = recycleKg.toFixed(2);
  el.kpiAlerts.textContent = String(activeAlerts);
  el.kpiVotes.textContent = String(totalVotes);

  el.mHouseholds.textContent = String(energy.households.length);
  el.mOffers.textContent = String(energy.offers.length);
  el.mTransactions.textContent = String(energyTxCount);
  el.mValue.textContent = formatMad(energyValue);

  el.nMembers.textContent = String(recycle.members.length);
  el.nLots.textContent = String(recycle.lots.length);
  el.nTransactions.textContent = String(recycleTxCount);
  el.nValue.textContent = formatMad(recycleValue);

  el.wResidents.textContent = String(community.residents.length);
  el.wEvents.textContent = String(countUpcomingEvents(community.events));
  el.wAlerts.textContent = String(activeAlerts);
  el.wVotes.textContent = String(totalVotes);

  const allEmpty = activeApps === 0;
  el.emptyState.classList.toggle("hidden", !allEmpty);
  el.updatedAt.textContent = `Derniere actualisation: ${formatDateTime(new Date().toISOString())}`;
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return fallback;
    }

    return parsed;
  } catch {
    return fallback;
  }
}

function hasData(dataset) {
  return Object.values(dataset).some((value) => Array.isArray(value) && value.length > 0);
}

function sumBy(items, field) {
  return items.reduce((sum, item) => sum + Number(item[field] || 0), 0);
}

function sumVotes(initiatives) {
  return initiatives.reduce((sum, item) => sum + (Array.isArray(item.votes) ? item.votes.length : 0), 0);
}

function countUpcomingEvents(events) {
  const now = Date.now();
  return events.filter((ev) => Date.parse(ev.startsAt) >= now).length;
}

function round2(value) {
  return Number(value.toFixed(2));
}

function formatMad(value) {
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
