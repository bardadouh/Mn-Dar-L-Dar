const STORAGE_KEY = "weld_lblad_v1";

const state = loadState();

const el = {
  residentForm: document.getElementById("resident-form"),
  eventForm: document.getElementById("event-form"),
  alertForm: document.getElementById("alert-form"),
  rsvpForm: document.getElementById("rsvp-form"),
  initiativeForm: document.getElementById("initiative-form"),
  voteForm: document.getElementById("vote-form"),
  eventHost: document.getElementById("event-host"),
  alertAuthor: document.getElementById("alert-author"),
  initiativeAuthor: document.getElementById("initiative-author"),
  rsvpResident: document.getElementById("rsvp-resident"),
  voteResident: document.getElementById("vote-resident"),
  rsvpEvent: document.getElementById("rsvp-event"),
  voteInitiative: document.getElementById("vote-initiative"),
  eventsBody: document.getElementById("events-body"),
  initiativesBody: document.getElementById("initiatives-body"),
  alertsBoard: document.getElementById("alerts-board"),
  residentsList: document.getElementById("residents-list"),
  activityList: document.getElementById("activity-list"),
  kpiResidents: document.getElementById("kpi-residents"),
  kpiEvents: document.getElementById("kpi-events"),
  kpiAlerts: document.getElementById("kpi-alerts"),
  kpiVotes: document.getElementById("kpi-votes"),
  demoBtn: document.getElementById("demo-btn"),
  toastTemplate: document.getElementById("toast-template")
};

bindEvents();
renderAll();

function bindEvents() {
  el.residentForm.addEventListener("submit", onAddResident);
  el.eventForm.addEventListener("submit", onAddEvent);
  el.alertForm.addEventListener("submit", onAddAlert);
  el.rsvpForm.addEventListener("submit", onRsvpEvent);
  el.initiativeForm.addEventListener("submit", onAddInitiative);
  el.voteForm.addEventListener("submit", onVote);
  el.demoBtn.addEventListener("click", onDemo);
  el.alertsBoard.addEventListener("click", onAlertsBoardClick);
}

function onAddResident(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const name = String(data.get("name") || "").trim();
  const zone = String(data.get("zone") || "").trim();

  if (!name || !zone) {
    notify("Formulaire resident invalide.");
    return;
  }

  state.residents.push({
    id: nextId(state.residents),
    name,
    zone,
    joinedAt: new Date().toISOString()
  });

  addActivity(`Nouveau resident: ${name} (${zone}).`);
  event.currentTarget.reset();
  commit("Resident ajoute.");
}

function onAddEvent(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const hostId = Number(data.get("hostId"));
  const title = String(data.get("title") || "").trim();
  const location = String(data.get("location") || "").trim();
  const startsAtRaw = String(data.get("startsAt") || "").trim();
  const capacity = Number(data.get("capacity"));

  const startsAt = startsAtRaw ? new Date(startsAtRaw).toISOString() : "";

  if (!hostId || !title || !location || !startsAt || Number.isNaN(capacity) || capacity < 2) {
    notify("Formulaire evenement invalide.");
    return;
  }

  state.events.push({
    id: nextId(state.events),
    hostId,
    title,
    location,
    startsAt,
    capacity,
    attendeeIds: [],
    createdAt: new Date().toISOString()
  });

  const host = residentById(hostId);
  addActivity(`Evenement cree: ${title} par ${host?.name || "inconnu"}.`);
  event.currentTarget.reset();
  commit("Evenement publie.");
}

function onAddAlert(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const authorId = Number(data.get("authorId"));
  const category = String(data.get("category") || "").trim();
  const severity = String(data.get("severity") || "").trim();
  const message = String(data.get("message") || "").trim();

  if (!authorId || !category || !severity || !message) {
    notify("Formulaire alerte invalide.");
    return;
  }

  state.alerts.unshift({
    id: nextId(state.alerts),
    authorId,
    category,
    severity,
    message,
    status: "active",
    createdAt: new Date().toISOString(),
    resolvedAt: null
  });

  const author = residentById(authorId);
  addActivity(`Alerte ${category.toLowerCase()} publiee par ${author?.name || "inconnu"}.`);
  event.currentTarget.reset();
  commit("Alerte publiee.");
}

function onRsvpEvent(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const residentId = Number(data.get("residentId"));
  const eventId = Number(data.get("eventId"));

  const resident = residentById(residentId);
  const ev = eventById(eventId);

  if (!resident || !ev) {
    notify("Selection RSVP invalide.");
    return;
  }

  if (ev.attendeeIds.includes(residentId)) {
    notify("Ce resident participe deja a cet evenement.");
    return;
  }

  if (ev.attendeeIds.length >= ev.capacity) {
    notify("Capacite maximale atteinte.");
    return;
  }

  ev.attendeeIds.push(residentId);
  addActivity(`${resident.name} participe a ${ev.title}.`);
  event.currentTarget.reset();
  commit("Participation enregistree.");
}

function onAddInitiative(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const authorId = Number(data.get("authorId"));
  const title = String(data.get("title") || "").trim();
  const description = String(data.get("description") || "").trim();

  if (!authorId || !title || !description) {
    notify("Formulaire initiative invalide.");
    return;
  }

  state.initiatives.unshift({
    id: nextId(state.initiatives),
    authorId,
    title,
    description,
    votes: [],
    createdAt: new Date().toISOString()
  });

  const author = residentById(authorId);
  addActivity(`Initiative proposee: ${title} par ${author?.name || "inconnu"}.`);
  event.currentTarget.reset();
  commit("Initiative creee.");
}

function onVote(event) {
  event.preventDefault();

  const data = new FormData(event.currentTarget);
  const residentId = Number(data.get("residentId"));
  const initiativeId = Number(data.get("initiativeId"));
  const choice = String(data.get("choice") || "");

  const resident = residentById(residentId);
  const initiative = initiativeById(initiativeId);

  if (!resident || !initiative || (choice !== "yes" && choice !== "no")) {
    notify("Vote invalide.");
    return;
  }

  const existing = initiative.votes.find((v) => v.residentId === residentId);
  if (existing) {
    existing.choice = choice;
    existing.createdAt = new Date().toISOString();
  } else {
    initiative.votes.push({
      residentId,
      choice,
      createdAt: new Date().toISOString()
    });
  }

  addActivity(`${resident.name} a vote ${choice === "yes" ? "OUI" : "NON"} pour ${initiative.title}.`);
  event.currentTarget.reset();
  commit("Vote enregistre.");
}

function onAlertsBoardClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const alertId = Number(target.dataset.alertResolve || 0);
  if (!alertId) {
    return;
  }

  const alert = alertById(alertId);
  if (!alert || alert.status === "resolved") {
    return;
  }

  alert.status = "resolved";
  alert.resolvedAt = new Date().toISOString();
  addActivity(`Alerte ${alert.category.toLowerCase()} marquee resolue.`);
  commit("Alerte resolue.");
}

function onDemo() {
  if (state.residents.length < 2) {
    notify("Ajoute au moins 2 residents pour lancer la demo.");
    return;
  }

  const host = randomItem(state.residents);
  const resident = randomItem(state.residents);

  const title = randomItem([
    "Iftar de quartier",
    "Tournoi foot local",
    "Atelier securite",
    "Nettoyage rue principale"
  ]);

  const eventId = nextId(state.events);
  state.events.push({
    id: eventId,
    hostId: host.id,
    title,
    location: randomItem(["Place centrale", "Ecole du quartier", "Jardin public"]),
    startsAt: new Date(Date.now() + randomBetween(4, 36) * 60 * 60 * 1000).toISOString(),
    capacity: Math.floor(randomBetween(8, 30)),
    attendeeIds: [resident.id],
    createdAt: new Date().toISOString()
  });

  const cat = randomItem(["Trafic", "Panne courant", "Panne eau", "Securite"]);
  state.alerts.unshift({
    id: nextId(state.alerts),
    authorId: resident.id,
    category: cat,
    severity: randomItem(["low", "medium", "high"]),
    message: randomItem([
      "Intervention en cours sur avenue principale.",
      "Embouteillage temporaire zone nord.",
      "Coupure signalee sur bloc C."
    ]),
    status: "active",
    createdAt: new Date().toISOString(),
    resolvedAt: null
  });

  const initId = nextId(state.initiatives);
  state.initiatives.unshift({
    id: initId,
    authorId: host.id,
    title: randomItem(["Reparer lampadaire Rue 5", "Installer banc public", "Peinture passage pieton"]),
    description: "Proposition soumise au vote de la communaute.",
    votes: [
      { residentId: host.id, choice: "yes", createdAt: new Date().toISOString() },
      { residentId: resident.id, choice: randomItem(["yes", "no"]), createdAt: new Date().toISOString() }
    ],
    createdAt: new Date().toISOString()
  });

  addActivity("Demo complete: evenement, alerte et initiative ajoutes.");
  commit("Scenario demo genere.");
}

function renderAll() {
  renderSelects();
  renderResidents();
  renderEvents();
  renderAlerts();
  renderInitiatives();
  renderActivity();
  renderKpis();
}

function renderSelects() {
  fillResidentSelect(el.eventHost, "Choisir un organisateur");
  fillResidentSelect(el.alertAuthor, "Choisir un auteur");
  fillResidentSelect(el.initiativeAuthor, "Choisir un auteur");
  fillResidentSelect(el.rsvpResident, "Choisir un resident");
  fillResidentSelect(el.voteResident, "Choisir un votant");

  fillEventSelect(el.rsvpEvent, "Choisir un evenement");
  fillInitiativeSelect(el.voteInitiative, "Choisir une initiative");
}

function fillResidentSelect(select, placeholder) {
  select.innerHTML = "";

  const place = document.createElement("option");
  place.value = "";
  place.textContent = placeholder;
  place.disabled = true;
  place.selected = true;
  select.appendChild(place);

  for (const resident of state.residents) {
    const option = document.createElement("option");
    option.value = String(resident.id);
    option.textContent = `${resident.name} (${resident.zone})`;
    select.appendChild(option);
  }

  select.disabled = state.residents.length === 0;
}

function fillEventSelect(select, placeholder) {
  select.innerHTML = "";

  const place = document.createElement("option");
  place.value = "";
  place.textContent = placeholder;
  place.disabled = true;
  place.selected = true;
  select.appendChild(place);

  const now = Date.now();
  const items = state.events
    .filter((ev) => Date.parse(ev.startsAt) >= now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  for (const ev of items) {
    const option = document.createElement("option");
    option.value = String(ev.id);
    option.textContent = `${ev.title} - ${formatDateTime(ev.startsAt)}`;
    select.appendChild(option);
  }

  select.disabled = items.length === 0;
}

function fillInitiativeSelect(select, placeholder) {
  select.innerHTML = "";

  const place = document.createElement("option");
  place.value = "";
  place.textContent = placeholder;
  place.disabled = true;
  place.selected = true;
  select.appendChild(place);

  for (const initiative of state.initiatives) {
    const option = document.createElement("option");
    option.value = String(initiative.id);
    option.textContent = initiative.title;
    select.appendChild(option);
  }

  select.disabled = state.initiatives.length === 0;
}

function renderResidents() {
  el.residentsList.innerHTML = "";

  if (state.residents.length === 0) {
    el.residentsList.innerHTML = "<li>Aucun resident inscrit.</li>";
    return;
  }

  for (const resident of state.residents) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${escapeHtml(resident.name)}</strong><small>${escapeHtml(resident.zone)}</small>`;
    el.residentsList.appendChild(li);
  }
}

function renderEvents() {
  el.eventsBody.innerHTML = "";

  if (state.events.length === 0) {
    el.eventsBody.innerHTML = '<tr><td colspan="5">Aucun evenement.</td></tr>';
    return;
  }

  const sorted = [...state.events].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  for (const ev of sorted) {
    const host = residentById(ev.hostId);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(ev.title)}</td>
      <td>${escapeHtml(ev.location)}</td>
      <td>${formatDateTime(ev.startsAt)}</td>
      <td>${escapeHtml(host?.name || "Inconnu")}</td>
      <td>${ev.attendeeIds.length}/${ev.capacity}</td>
    `;
    el.eventsBody.appendChild(tr);
  }
}

function renderAlerts() {
  el.alertsBoard.innerHTML = "";

  if (state.alerts.length === 0) {
    el.alertsBoard.innerHTML = "<p class=\"muted\">Aucune alerte active.</p>";
    return;
  }

  const sorted = [...state.alerts].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "active" ? -1 : 1;
    }
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  for (const alert of sorted.slice(0, 12)) {
    const author = residentById(alert.authorId);
    const card = document.createElement("article");
    card.className = "alert-card";
    card.dataset.severity = alert.severity;
    card.dataset.status = alert.status;

    const action = alert.status === "active"
      ? `<button type="button" data-alert-resolve="${alert.id}">Marquer resolue</button>`
      : "<span class=\"muted\">Resolue</span>";

    card.innerHTML = `
      <strong>${escapeHtml(alert.category)} - ${escapeHtml(alert.message)}</strong>
      <div class="meta">
        <small>${escapeHtml(author?.name || "inconnu")} | ${formatDateTime(alert.createdAt)}</small>
        <span class="sev ${alert.severity}">${severityLabel(alert.severity)}</span>
      </div>
      <div class="meta">${action}</div>
    `;

    el.alertsBoard.appendChild(card);
  }
}

function renderInitiatives() {
  el.initiativesBody.innerHTML = "";

  if (state.initiatives.length === 0) {
    el.initiativesBody.innerHTML = '<tr><td colspan="4">Aucune initiative.</td></tr>';
    return;
  }

  for (const initiative of state.initiatives.slice(0, 12)) {
    const tally = initiativeTally(initiative);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td title="${escapeHtml(initiative.description)}">${escapeHtml(initiative.title)}</td>
      <td>${tally.yes}</td>
      <td>${tally.no}</td>
      <td>${tally.total}</td>
    `;
    el.initiativesBody.appendChild(tr);
  }
}

function renderActivity() {
  el.activityList.innerHTML = "";

  if (state.activity.length === 0) {
    el.activityList.innerHTML = "<li>Aucune activite pour le moment.</li>";
    return;
  }

  for (const item of state.activity.slice(0, 10)) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${escapeHtml(item.message)}</strong><br /><small>${formatDateTime(item.createdAt)}</small>`;
    el.activityList.appendChild(li);
  }
}

function renderKpis() {
  const now = Date.now();
  const upcomingEvents = state.events.filter((ev) => Date.parse(ev.startsAt) >= now).length;
  const activeAlerts = state.alerts.filter((alert) => alert.status === "active").length;
  const totalVotes = state.initiatives.reduce((sum, initiative) => sum + initiative.votes.length, 0);

  el.kpiResidents.textContent = String(state.residents.length);
  el.kpiEvents.textContent = String(upcomingEvents);
  el.kpiAlerts.textContent = String(activeAlerts);
  el.kpiVotes.textContent = String(totalVotes);
}

function residentById(id) {
  return state.residents.find((resident) => resident.id === id);
}

function eventById(id) {
  return state.events.find((ev) => ev.id === id);
}

function alertById(id) {
  return state.alerts.find((alert) => alert.id === id);
}

function initiativeById(id) {
  return state.initiatives.find((initiative) => initiative.id === id);
}

function initiativeTally(initiative) {
  let yes = 0;
  let no = 0;
  for (const vote of initiative.votes) {
    if (vote.choice === "yes") {
      yes += 1;
    } else if (vote.choice === "no") {
      no += 1;
    }
  }
  return {
    yes,
    no,
    total: yes + no
  };
}

function addActivity(message) {
  state.activity.unshift({
    id: nextId(state.activity),
    message,
    createdAt: new Date().toISOString()
  });

  if (state.activity.length > 60) {
    state.activity.length = 60;
  }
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
  setTimeout(() => node.remove(), 2200);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return seedState();
    }

    const parsed = JSON.parse(raw);
    if (
      !Array.isArray(parsed.residents) ||
      !Array.isArray(parsed.events) ||
      !Array.isArray(parsed.alerts) ||
      !Array.isArray(parsed.initiatives) ||
      !Array.isArray(parsed.activity)
    ) {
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
  const now = Date.now();
  return {
    residents: [
      { id: 1, name: "Salma Rahali", zone: "Bloc A", joinedAt: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString() },
      { id: 2, name: "Yassine Chafik", zone: "Bloc C", joinedAt: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString() },
      { id: 3, name: "Hajar Lahlou", zone: "Bloc B", joinedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString() }
    ],
    events: [
      {
        id: 1,
        hostId: 1,
        title: "Iftar de quartier",
        location: "Place centrale",
        startsAt: new Date(now + 8 * 60 * 60 * 1000).toISOString(),
        capacity: 25,
        attendeeIds: [2],
        createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString()
      }
    ],
    alerts: [
      {
        id: 1,
        authorId: 2,
        category: "Trafic",
        severity: "medium",
        message: "Travaux sur Rue 4, deviation conseillee.",
        status: "active",
        createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
        resolvedAt: null
      }
    ],
    initiatives: [
      {
        id: 1,
        authorId: 3,
        title: "Reparer lampadaire Rue 5",
        description: "Zone sombre la nuit, priorite securite.",
        votes: [
          { residentId: 1, choice: "yes", createdAt: new Date(now - 18 * 60 * 1000).toISOString() },
          { residentId: 2, choice: "yes", createdAt: new Date(now - 11 * 60 * 1000).toISOString() }
        ],
        createdAt: new Date(now - 30 * 60 * 1000).toISOString()
      }
    ],
    activity: [
      { id: 1, message: "Initiative en cours: Reparer lampadaire Rue 5.", createdAt: new Date(now - 28 * 60 * 1000).toISOString() },
      { id: 2, message: "Alerte trafic publiee Rue 4.", createdAt: new Date(now - 25 * 60 * 1000).toISOString() }
    ]
  };
}

function nextId(items) {
  return items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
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

function severityLabel(severity) {
  if (severity === "high") {
    return "Haute";
  }
  if (severity === "medium") {
    return "Moyenne";
  }
  return "Basse";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
