import { calculateSoloResults, parseSoloExport } from "./engine/solo.js";

const modeButtons = document.querySelectorAll(".mode-card");
const fileInput = document.querySelector("#match-files");
const dropzone = document.querySelector("#dropzone");
const fileArea = document.querySelector("#file-area");
const fileList = document.querySelector("#file-list");
const clearButton = document.querySelector("#clear-files");
const notice = document.querySelector("#import-notice");
const leaderboardPreview = document.querySelector("#leaderboard-preview");
const exportSvgButton = document.querySelector("#export-svg");
const exportPngButton = document.querySelector("#export-png");
const exportGraphButton = document.querySelector("#export-graph");
const exportAllButton = document.querySelector("#export-all");
const exportAllFormat = document.querySelector("#export-all-format");
const tournamentNameInput = document.querySelector("#tournament-name");
const tournamentDateInput = document.querySelector("#tournament-date");

let selectedFiles = [];
let currentLeaderboardSvg = "";
let currentGraphSvg = "";
let currentCombinedSvg = "";
let previewUrls = [];
let lastResults = [];
let lastMatchesByFile = [];

const teamBuilder = document.querySelector("#team-builder");
const teamForm = document.querySelector("#team-form");
const teamNameInput = document.querySelector("#team-name");
const teamPrimaryInput = document.querySelector("#team-primary");
const teamPlayerInput = document.querySelector("#team-player");
const addTeamPlayerButton = document.querySelector("#add-team-player");
const teamDraftPlayers = document.querySelector("#team-draft-players");
const teamsList = document.querySelector("#teams-list");
const teamCount = document.querySelector("#team-count");
const TEAMS_STORAGE_KEY = "dsc-tournament-teams";
let draftPlayers = [];
let teams = loadTeams();
const MODE_STORAGE_KEY = "dsc-tournament-mode";
let selectedMode = loadSelectedMode();

function loadSelectedMode() {
  try {
    const stored = localStorage.getItem(MODE_STORAGE_KEY);
    return ["solo", "duo", "squad"].includes(stored) ? stored : "solo";
  } catch {
    return "solo";
  }
}

function getTeamSize() {
  return selectedMode === "duo" ? 2 : selectedMode === "squad" ? 4 : 0;
}

function updateModeInterface() {
  const teamMode = selectedMode !== "solo";
  teamBuilder.hidden = !teamMode;
  const size = getTeamSize();
  const title = selectedMode === "duo" ? "Équipes Duo" : "Équipes Squad";
  document.querySelector("#teams-title").textContent = teamMode ? title : "Équipes du tournoi";
  teamBuilder.querySelector(".team-builder-heading p").textContent = teamMode
    ? `Chaque équipe peut contenir jusqu'à ${size} joueurs maximum.`
    : "Crée tes équipes et ajoute les joueurs un par un.";
  refreshTeamPlayerOptions();
  renderDraftPlayers();
  renderTeams();
}

function loadTeams() {
  try {
    const stored = JSON.parse(localStorage.getItem(TEAMS_STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored.filter((team) =>
      team && typeof team.name === "string" && Array.isArray(team.players)
    ) : [];
  } catch {
    return [];
  }
}

function saveTeams() {
  try {
    localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(teams));
  } catch (error) {
    console.error("Impossible d'enregistrer les équipes :", error);
  }
}

function refreshTeamPlayerOptions() {
  const previousValue = teamPlayerInput.value;
  const assigned = new Set([
    ...draftPlayers,
    ...teams.flatMap((team) => team.players),
  ].map((name) => name.trim().toLocaleLowerCase("fr")));
  const availablePlayers = new Map();

  lastMatchesByFile.flat().forEach((entry) => {
    if (Number(entry.placement) === -1) return;
    const pseudo = String(entry.pseudo || "").trim();
    const key = pseudo.toLocaleLowerCase("fr");
    if (pseudo && !assigned.has(key) && !availablePlayers.has(key)) {
      availablePlayers.set(key, pseudo);
    }
  });

  teamPlayerInput.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = availablePlayers.size
    ? "Sélectionner un joueur"
    : "Aucun joueur disponible, importe des parties";
  placeholder.disabled = true;
  placeholder.selected = true;
  teamPlayerInput.append(placeholder);

  availablePlayers.forEach((pseudo, key) => {
    const option = document.createElement("option");
    option.value = pseudo;
    option.textContent = pseudo;
    teamPlayerInput.append(option);
    if (pseudo === previousValue) option.selected = true;
  });

  teamPlayerInput.disabled = availablePlayers.size === 0;
  addTeamPlayerButton.disabled = availablePlayers.size === 0;
}

function renderDraftPlayers() {
  teamDraftPlayers.replaceChildren();
  if (!draftPlayers.length) {
    const empty = document.createElement("span");
    empty.className = "team-empty";
    empty.textContent = "Aucun joueur ajouté.";
    teamDraftPlayers.append(empty);
    return;
  }

  draftPlayers.forEach((player, index) => {
    const chip = document.createElement("span");
    chip.className = "team-player-chip";
    const name = document.createElement("span");
    name.textContent = player;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-player-button";
    remove.setAttribute("aria-label", `Retirer ${player}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      draftPlayers.splice(index, 1);
      renderDraftPlayers();
      refreshTeamPlayerOptions();
    });
    chip.append(name, remove);
    teamDraftPlayers.append(chip);
  });
}

function renderTeams() {
  teamsList.replaceChildren();
  const visibleTeams = teams.filter((team) => !team.mode || team.mode === selectedMode);
  teamCount.textContent = `${visibleTeams.length} équipe${visibleTeams.length > 1 ? "s" : ""} · ${getTeamSize()} joueurs max.`;

  if (!visibleTeams.length) {
    const empty = document.createElement("p");
    empty.className = "teams-empty";
    empty.textContent = "Aucune équipe créée pour le moment.";
    teamsList.append(empty);
    return;
  }

  visibleTeams.forEach((team) => {
    const card = document.createElement("article");
    card.className = "team-card";
    card.style.setProperty("--team-primary", team.primary);

    const heading = document.createElement("div");
    heading.className = "team-card-heading";
    const identity = document.createElement("div");
    identity.className = "team-identity";
    const swatches = document.createElement("span");
    swatches.className = "team-swatches";
    const primary = document.createElement("i");
    primary.style.backgroundColor = team.primary;
    swatches.append(primary);
    const title = document.createElement("strong");
    title.textContent = team.name;
    identity.append(swatches, title);
    const removeTeam = document.createElement("button");
    removeTeam.type = "button";
    removeTeam.className = "remove-team-button";
    removeTeam.textContent = "Supprimer";
    removeTeam.addEventListener("click", () => {
      teams = teams.filter((item) => item.id !== team.id);
      saveTeams();
      refreshTeamPlayerOptions();
      renderTeams();
    });
    heading.append(identity, removeTeam);

    const players = document.createElement("div");
    players.className = "saved-team-players";
    if (team.players.length) {
      team.players.forEach((player) => {
        const item = document.createElement("span");
        item.className = "saved-team-player";
        item.textContent = player;
        players.append(item);
      });
    } else {
      const empty = document.createElement("span");
      empty.className = "team-empty";
      empty.textContent = "Aucun joueur";
      players.append(empty);
    }
    const count = document.createElement("small");
    count.textContent = `${team.players.length} joueur${team.players.length > 1 ? "s" : ""}`;
    card.append(heading, players, count);
    teamsList.append(card);
  });
}

function addDraftPlayer() {
  const player = teamPlayerInput.value.trim();
  if (!player) return;
  if (draftPlayers.length >= getTeamSize()) {
    teamPlayerInput.setCustomValidity(`Une équipe ${selectedMode === "duo" ? "Duo" : "Squad"} contient ${getTeamSize()} joueurs maximum.`);
    teamPlayerInput.reportValidity();
    return;
  }
  const normalizedPlayer = player.toLocaleLowerCase("fr");
  const existsInDraft = draftPlayers.some((name) => name.toLocaleLowerCase("fr") === normalizedPlayer);
  const existsInAnotherTeam = teams.some((team) =>
    team.players.some((name) => name.toLocaleLowerCase("fr") === normalizedPlayer)
  );
  if (existsInDraft || existsInAnotherTeam) {
    teamPlayerInput.setCustomValidity(
      existsInAnotherTeam
        ? "Ce joueur appartient déjà à une équipe de ce mode."
        : "Ce joueur est déjà dans cette équipe."
    );
    teamPlayerInput.reportValidity();
    return;
  }
  teamPlayerInput.setCustomValidity("");
  draftPlayers.push(player);
  teamPlayerInput.value = "";
  renderDraftPlayers();
  refreshTeamPlayerOptions();
  teamPlayerInput.focus();
}

addTeamPlayerButton.addEventListener("click", addDraftPlayer);
teamForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = teamNameInput.value.trim();
  if (!name) return;
  if (draftPlayers.length > getTeamSize()) {
    teamPlayerInput.setCustomValidity(`Une équipe peut contenir ${getTeamSize()} joueurs maximum.`);
    teamPlayerInput.reportValidity();
    return;
  }
  teamPlayerInput.setCustomValidity("");
  if (teams.some((team) =>
    team.mode === selectedMode &&
    team.name.trim().toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr")
  )) {
    teamNameInput.setCustomValidity("Une équipe porte déjà ce nom.");
    teamNameInput.reportValidity();
    return;
  }
  teamNameInput.setCustomValidity("");
  teams.push({
    id: crypto.randomUUID(),
    name,
    primary: teamPrimaryInput.value,
    mode: selectedMode,
    players: [...draftPlayers],
  });
  saveTeams();
  teamForm.reset();
  teamPrimaryInput.value = "#718db5";
  draftPlayers = [];
  renderDraftPlayers();
  refreshTeamPlayerOptions();
  renderTeams();
});

renderDraftPlayers();
renderTeams();
refreshTeamPlayerOptions();

window.addEventListener("storage", (event) => {
  if (event.key !== TEAMS_STORAGE_KEY) return;
  teams = loadTeams();
  refreshTeamPlayerOptions();
  renderTeams();
  if (currentLeaderboardSvg) renderLeaderboard(lastResults, lastMatchesByFile);
});

modeButtons.forEach((button) => {
  button.disabled = false;
  button.querySelector(".mode-state").textContent = button.dataset.mode === "solo" ? "Individuel" : "Équipes";
  button.addEventListener("click", () => {
    selectedMode = button.dataset.mode;
    try {
      localStorage.setItem(MODE_STORAGE_KEY, selectedMode);
    } catch (error) {
      console.error("Impossible d'enregistrer le mode :", error);
    }
    modeButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("selected", active);
      item.setAttribute("aria-pressed", String(active));
    });
    draftPlayers = [];
    teamPlayerInput.value = "";
    teamPlayerInput.setCustomValidity("");
    teamForm.reset();
    teamPrimaryInput.value = "#718db5";
    updateModeInterface();
    processFiles();
  });
});

modeButtons.forEach((button) => {
  const active = button.dataset.mode === selectedMode;
  button.classList.toggle("selected", active);
  button.setAttribute("aria-pressed", String(active));
});

updateModeInterface();

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} o`;
  return `${(bytes / 1024).toFixed(1)} Ko`;
}

function renderFiles() {
  fileList.replaceChildren();
  fileArea.hidden = selectedFiles.length === 0;

  selectedFiles.forEach((file) => {
    const item = document.createElement("li");
    const symbol = document.createElement("span");
    const name = document.createElement("strong");
    const size = document.createElement("span");

    symbol.className = "file-symbol";
    symbol.textContent = "TXT";
    name.textContent = file.name;
    size.textContent = formatSize(file.size);

    item.append(symbol, name, size);
    fileList.append(item);
  });
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function getTournamentInfo() {
  return {
    name: escapeXml(tournamentNameInput.value.trim() || "Tournoi sans nom"),
    date: tournamentDateInput.value
      ? new Date(tournamentDateInput.value + "T12:00:00").toLocaleDateString("fr-FR")
      : "Date non renseignée",
  };
}

function generateLeaderboardSvg(results) {
  const width = 1100;
  const rowHeight = 42;
  const height = results.length ? 153 + (results.length - 1) * rowHeight : 165;
  const tournament = getTournamentInfo();

  const headers = [
    { label: "Rang", x: 22, anchor: "start" },
    { label: "Joueur", x: 86, anchor: "start" },
    { label: "Parties", x: 530, anchor: "middle" },
    { label: "Kills total", x: 650, anchor: "middle" },
    { label: "Points kills", x: 770, anchor: "middle" },
    { label: "Place pts", x: 890, anchor: "middle" },
    { label: "Total pts", x: 1015, anchor: "middle" },
  ];

  const headerSvg = headers.map(({ label, x, anchor }) =>
    `<text x="${x}" y="80" text-anchor="${anchor}" class="header">${label}</text>`
  ).join("");

  const rowsSvg = results.map((player, index) => {
    const y = 126 + index * rowHeight;
    const rank = index + 1;
    const rankColor = rank === 1 ? "#e0e3e7" : rank === 2 ? "#bfc5cc" : rank === 3 ? "#9299a1" : "#858c95";
    const nameColor = rank <= 3 ? "#e1e4e8" : "#c6cbd1";
    const totalColor = rank <= 3 ? "#e1e4e8" : "#c6cbd1";

    return `
      <text x="22" y="${y}" class="rank" fill="${rankColor}">${rank}</text>
      <text x="86" y="${y}" class="player" fill="${nameColor}">${escapeXml(player.pseudo)}</text>
      <text x="530" y="${y}" text-anchor="middle" class="value">${player.parties_jouees}</text>
      <text x="650" y="${y}" text-anchor="middle" class="value">${player.kills_total}</text>
      <text x="770" y="${y}" text-anchor="middle" class="value">${player.points_kills}</text>
      <text x="890" y="${y}" text-anchor="middle" class="value">${player.points_placement}</text>
      <text x="1015" y="${y}" text-anchor="middle" class="total" fill="${totalColor}">${player.points_total}</text>
      <path d="M0 ${y + 15}H${width}" class="separator"/>
    `;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>
    text{font-family:Arial,Helvetica,sans-serif}
    .tournament-name{font-size:21px;font-weight:700;fill:#e1e4e8}
    .tournament-date{font-size:12px;fill:#9299a1}
    .header{font-size:12px;font-weight:600;letter-spacing:.25px;fill:#9299a1}
    .rank{font-size:15px;font-weight:700}
    .player{font-size:16px;font-weight:600}
    .value{font-size:15px;fill:#c6cbd1}
    .total{font-size:16px;font-weight:700}
    .separator{stroke:#30343a;stroke-width:1}
  </style>
  <rect width="${width}" height="${height}" fill="#17191c"/>
  <text x="22" y="30" class="tournament-name">${tournament.name}</text>
  <text x="22" y="51" class="tournament-date">${tournament.date}</text>
  ${headerSvg}
  <path d="M0 98H${width}" stroke="#42464c" stroke-width="1"/>
  ${rowsSvg}
</svg>`;
}


function generateTeamLeaderboardSvg(results) {
  const width = 1100;
  const tournament = getTournamentInfo();
  const resultByPseudo = new Map(
    results.map((player) => [player.pseudo.trim().toLocaleLowerCase("fr"), player])
  );
  const assignedPlayers = new Set();
  const visibleTeams = teams
    .filter((team) => team.mode === selectedMode)
    .map((team) => {
      const members = team.players
        .map((pseudo) => {
          const key = pseudo.trim().toLocaleLowerCase("fr");
          const player = resultByPseudo.get(key);
          if (!player || player.points_total <= 0 || assignedPlayers.has(key)) return null;
          assignedPlayers.add(key);
          return player;
        })
        .filter(Boolean)
        .sort((a, b) =>
          b.points_total - a.points_total ||
          b.points_placement - a.points_placement ||
          b.kills_total - a.kills_total ||
          a.pseudo.localeCompare(b.pseudo, "fr")
        );

      return {
        ...team,
        members,
        total: members.reduce((sum, player) => sum + player.points_total, 0),
        kills: members.reduce((sum, player) => sum + player.kills_total, 0),
      };
    })
    .filter((team) => team.members.length > 0)
    .sort((a, b) =>
      b.total - a.total ||
      b.kills - a.kills ||
      a.name.localeCompare(b.name, "fr")
    );

  const unassignedPlayers = results
    .filter((player) =>
      player.points_total > 0 &&
      !assignedPlayers.has(player.pseudo.trim().toLocaleLowerCase("fr"))
    )
    .sort((a, b) =>
      b.points_total - a.points_total ||
      b.points_placement - a.points_placement ||
      b.kills_total - a.kills_total ||
      a.pseudo.localeCompare(b.pseudo, "fr")
    );

  const headers = [
    { label: "Rang", x: 22, anchor: "start" },
    { label: "Joueur", x: 86, anchor: "start" },
    { label: "Parties", x: 530, anchor: "middle" },
    { label: "Kills total", x: 650, anchor: "middle" },
    { label: "Points kills", x: 770, anchor: "middle" },
    { label: "Place pts", x: 890, anchor: "middle" },
    { label: "Total pts", x: 1015, anchor: "middle" },
  ];

  const headerSvg = headers.map(({ label, x, anchor }) =>
    `<text x="${x}" y="80" text-anchor="${anchor}" class="header">${label}</text>`
  ).join("");

  const rowSvg = [];
  const labelSvg = [];
  const teamLines = [];
  let rank = 0;
  let cursorY = 126;
  let contentBottom = 105;

  function appendPlayerRow(player, y) {
    rank += 1;
    contentBottom = Math.max(contentBottom, y + 15);
    const rankColor = rank === 1 ? "#e0e3e7" : rank === 2 ? "#bfc5cc" : rank === 3 ? "#9299a1" : "#858c95";
    const nameColor = rank <= 3 ? "#e1e4e8" : "#c6cbd1";
    const totalColor = rank <= 3 ? "#e1e4e8" : "#c6cbd1";

    rowSvg.push(`
      <text x="22" y="${y}" class="rank" fill="${rankColor}">${rank}</text>
      <text x="86" y="${y}" class="player" fill="${nameColor}">${escapeXml(player.pseudo)}</text>
      <text x="530" y="${y}" text-anchor="middle" class="value">${player.parties_jouees}</text>
      <text x="650" y="${y}" text-anchor="middle" class="value">${player.kills_total}</text>
      <text x="770" y="${y}" text-anchor="middle" class="value">${player.points_kills}</text>
      <text x="890" y="${y}" text-anchor="middle" class="value">${player.points_placement}</text>
      <text x="1015" y="${y}" text-anchor="middle" class="total" fill="${totalColor}">${player.points_total}</text>
      <path d="M0 ${y + 15}H${width}" class="separator"/>
    `);
  }

  visibleTeams.forEach((team) => {
    const labelY = cursorY;
    const firstRowY = labelY + 27;
    const safeColor = /^#[0-9a-f]{6}$/i.test(team.primary) ? team.primary : "#718db5";

    labelSvg.push(
      `<text x="22" y="${labelY}" class="team-label" fill="${safeColor}">${escapeXml(team.name)}</text>`
    );

    team.members.forEach((player, index) => {
      appendPlayerRow(player, firstRowY + index * 42);
    });

    const lastRowY = firstRowY + (team.members.length - 1) * 42;
    teamLines.push(
      `<path d="M9 ${labelY + 5}V${lastRowY + 15}" stroke="${safeColor}"/>`
    );
    cursorY = lastRowY + 42;
  });

  unassignedPlayers.forEach((player) => {
    const y = cursorY + (visibleTeams.length ? 27 : 0);
    appendPlayerRow(player, y);
    cursorY = y + 42;
  });

  const height = Math.max(165, contentBottom + 15);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>
    text{font-family:Arial,Helvetica,sans-serif}
    .tournament-name{font-size:21px;font-weight:700;fill:#e1e4e8}
    .tournament-date{font-size:12px;fill:#9299a1}
    .header{font-size:12px;font-weight:600;letter-spacing:.25px;fill:#9299a1}
    .rank{font-size:15px;font-weight:700}
    .player{font-size:16px;font-weight:600}
    .value{font-size:15px;fill:#c6cbd1}
    .total{font-size:16px;font-weight:700}
    .separator{stroke:#30343a;stroke-width:1}
    .team-label{font-size:11px;font-weight:700}
  </style>
  <rect width="${width}" height="${height}" fill="#17191c"/>
  <text x="22" y="30" class="tournament-name">${tournament.name}</text>
  <text x="22" y="51" class="tournament-date">${tournament.date}</text>
  ${headerSvg}
  <path d="M0 98H${width}" stroke="#42464c" stroke-width="1"/>
  ${rowSvg.join("")}
  <g fill="none" stroke-width="3" stroke-linecap="butt">${teamLines.join("")}</g>
  ${labelSvg.join("")}
</svg>`;
}

function collectGraphPlayers(matchesByFile) {
  const players = new Map();

  matchesByFile.forEach((match, matchIndex) => {
    const seenInMatch = new Map();

    match.forEach((entry) => {
      if (Number(entry.placement) === -1) return;

      const key = String(entry.playfabID || entry.pseudo).trim().toLocaleLowerCase("fr");
      if (!key) return;

      if (seenInMatch.has(key)) {
        seenInMatch.get(key).kills += Number(entry.kills) || 0;
      } else {
        seenInMatch.set(key, {
          pseudo: String(entry.pseudo).trim(),
          kills: Number(entry.kills) || 0,
        });
      }
    });

    seenInMatch.forEach((entry, key) => {
      if (!players.has(key)) {
        players.set(key, {
          pseudo: entry.pseudo,
          killsByMatch: Array(matchesByFile.length).fill(0),
          matchesPlayed: 0,
        });
      }

      const player = players.get(key);
      player.killsByMatch[matchIndex] = entry.kills;
      player.matchesPlayed += 1;
    });
  });

  return [...players.values()]
    .map((player) => ({
      ...player,
      totalKills: player.killsByMatch.reduce((sum, kills) => sum + kills, 0),
    }))
    .filter((player) => player.matchesPlayed >= 2 && player.totalKills > 0)
    .sort((a, b) => b.totalKills - a.totalKills || a.pseudo.localeCompare(b.pseudo, "fr"));
}

function generateKillsGraphSvg(matchesByFile) {
  const players = collectGraphPlayers(matchesByFile);
  const tournament = getTournamentInfo();
  const barWidth = 48;
  const step = 75;
  const firstX = 110;
  const baseline = 430;
  const chartHeight = 288;
  const width = Math.max(1400, firstX + Math.max(0, players.length - 1) * step + barWidth + 80);
  const maxKills = Math.max(1, ...players.map((player) => player.totalKills));
  const maxAxis = Math.max(3, Math.ceil(maxKills / 3) * 3);
  const tickStep = maxAxis / 3;
  const scale = chartHeight / maxAxis;

  function shadeColor(hex, amount) {
    const safe = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#858c95";
    const value = safe.slice(1);
    const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
    return "#" + channels.map((channel) => {
      const target = amount >= 0 ? 255 : 0;
      const result = Math.round(channel + (target - channel) * Math.abs(amount));
      return result.toString(16).padStart(2, "0");
    }).join("");
  }

  const resultByPseudo = new Map(
    players.map((player) => [player.pseudo.trim().toLocaleLowerCase("fr"), player])
  );
  const assigned = new Set();
  const groups = [];

  if (selectedMode === "solo") {
    groups.push({ color: "#858c95", members: players });
    players.forEach((player) => assigned.add(player.pseudo.trim().toLocaleLowerCase("fr")));
  } else {
    teams
      .filter((team) => team.mode === selectedMode)
      .forEach((team) => {
        const maxMembers = selectedMode === "squad" ? 4 : 2;
        const members = team.players
          .slice(0, maxMembers)
          .map((pseudo) => {
            const key = pseudo.trim().toLocaleLowerCase("fr");
            const player = resultByPseudo.get(key);
            if (!player || assigned.has(key)) return null;
            assigned.add(key);
            return player;
          })
          .filter(Boolean)
          .sort((a, b) => b.totalKills - a.totalKills || a.pseudo.localeCompare(b.pseudo, "fr"));

        if (members.length) groups.push({ color: team.primary, members });
      });

    const unassigned = players
      .filter((player) => !assigned.has(player.pseudo.trim().toLocaleLowerCase("fr")))
      .sort((a, b) => b.totalKills - a.totalKills || a.pseudo.localeCompare(b.pseudo, "fr"));

    if (unassigned.length) groups.push({ color: "#858c95", members: unassigned });
  }

  const orderedPlayers = groups.flatMap((group) =>
    group.members.map((player) => ({ player, teamColor: group.color }))
  );

  const gridLines = [142, 238, 334, baseline];
  const grid = gridLines.map((y, index) => {
    const value = maxAxis - index * tickStep;
    return '<line x1="85" y1="' + y + '" x2="' + (width - 55) + '" y2="' + y + '" class="' + (index === 3 ? "baseline" : "grid") + '"/>' +
      '<text x="68" y="' + (y + 4) + '" text-anchor="end" class="axis">' + value + '</text>';
  }).join("");

  const bars = orderedPlayers.map(({ player, teamColor }, index) => {
    const x = firstX + index * step;
    const center = x + barWidth / 2;
    let stackedKills = 0;

    const segments = player.killsByMatch.map((kills, matchIndex) => {
      if (!kills) return "";
      const progress = matchesByFile.length <= 1
        ? 0.5
        : matchIndex / (matchesByFile.length - 1);
      const fill = selectedMode === "solo"
        ? ["#555b63", "#858c95", "#c2c7ce"][Math.min(matchIndex, 2)]
        : shadeColor(teamColor, -0.32 + progress * 0.57);
      const segmentHeight = kills * scale;
      const y = baseline - (stackedKills + kills) * scale;
      stackedKills += kills;

      return '<rect x="' + x + '" y="' + y.toFixed(2) + '" width="' + barWidth + '" height="' + segmentHeight.toFixed(2) + '" fill="' + fill + '"/>';
    }).join("");

    const top = baseline - player.totalKills * scale;
    return segments +
      '<text x="' + center + '" y="' + Math.max(128, top - 10).toFixed(2) + '" text-anchor="middle" class="total">' + player.totalKills + '</text>' +
      '<text x="' + center + '" y="475" transform="rotate(-45 ' + center + ' 475)" text-anchor="end" class="player">' + escapeXml(player.pseudo) + '</text>';
  }).join("");

  const emptyMessage = players.length
    ? ""
    : '<text x="700" y="280" text-anchor="middle" class="empty">Il faut au moins 2 parties avec des kills pour afficher le graphique.</text>';

  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="570" viewBox="0 0 ' + width + ' 570">' +
  '<style>' +
    'text{font-family:Arial,Helvetica,sans-serif}' +
    '.tournament-name{font-size:22px;font-weight:600;fill:#e4e6e9}' +
    '.tournament-date{font-size:12px;fill:#9299a1}' +
    '.axis{font-size:12px;fill:#858c95}' +
    '.player{font-size:11px;fill:#bfc3c9}' +
    '.total{font-size:13px;font-weight:700;fill:#e4e6e9}' +
    '.grid{stroke:#34383e;stroke-width:1}' +
    '.baseline{stroke:#555b63;stroke-width:1.2}' +
    '.empty{font-size:14px;fill:#858c95}' +
  '</style>' +
  '<rect width="' + width + '" height="570" rx="12" fill="#17191c"/>' +
  '<text x="55" y="52" class="tournament-name">' + tournament.name + '</text>' +
  '<text x="55" y="75" class="tournament-date">' + tournament.date + '</text>' +
  grid +
  bars +
  emptyMessage +
  '</svg>';
}

function extractSvg(svg) {
  const match = svg.match(/^<svg[^>]*>([\s\S]*)<\/svg>$/);
  const width = Number(svg.match(/\bwidth="(\d+)"/)?.[1]);
  const height = Number(svg.match(/\bheight="(\d+)"/)?.[1]);
  if (!match || !width || !height) throw new Error("Impossible de préparer l'export complet.");
  return { content: match[1], width, height };
}

function generateCombinedSvg(leaderboardSvg, graphSvg) {
  const leaderboard = extractSvg(leaderboardSvg);
  const graph = extractSvg(graphSvg);
  const width = Math.max(leaderboard.width, graph.width);
  const leaderboardHeight = Math.round(leaderboard.height * (width / leaderboard.width));
  const height = leaderboardHeight + graph.height;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#17191c"/>
  <svg x="0" y="0" width="${width}" height="${leaderboardHeight}" viewBox="0 0 ${leaderboard.width} ${leaderboard.height}">${leaderboard.content}</svg>
  <svg x="0" y="${leaderboardHeight}" width="${graph.width}" height="${graph.height}" viewBox="0 0 ${graph.width} ${graph.height}">${graph.content}</svg>
</svg>`;
}

function revokePreviewUrls() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];
}

function appendPreview(svg, alt) {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  previewUrls.push(url);

  const image = document.createElement("img");
  image.className = "leaderboard-svg";
  image.alt = alt;
  image.src = url;
  return image;
}

function renderLeaderboard(results, matchesByFile = lastMatchesByFile) {
  lastResults = results;
  lastMatchesByFile = matchesByFile;

  const rankedResults = results.filter((player) => player.points_total > 0);
  currentLeaderboardSvg = rankedResults.length
    ? selectedMode === "solo"
      ? generateLeaderboardSvg(rankedResults)
      : generateTeamLeaderboardSvg(rankedResults)
    : "";
  currentGraphSvg = matchesByFile.length ? generateKillsGraphSvg(matchesByFile) : "";
  currentCombinedSvg = currentLeaderboardSvg && currentGraphSvg
    ? generateCombinedSvg(currentLeaderboardSvg, currentGraphSvg)
    : "";

  const hasLeaderboard = Boolean(currentLeaderboardSvg);
  exportSvgButton.disabled = !hasLeaderboard;
  exportPngButton.disabled = !hasLeaderboard;
  exportGraphButton.disabled = !currentGraphSvg;
  exportAllButton.disabled = !currentLeaderboardSvg || !currentGraphSvg;

  revokePreviewUrls();
  leaderboardPreview.replaceChildren();

  if (!hasLeaderboard) {
    const message = document.createElement("p");
    message.textContent = "Aucun joueur avec des points à afficher.";
    leaderboardPreview.append(message);
    return;
  }

  leaderboardPreview.append(
    appendPreview(currentLeaderboardSvg, "Classement du tournoi au format SVG"),
    appendPreview(currentGraphSvg, "Graphique des kills par manche")
  );
}

function renderResults(results, matchesByFile = lastMatchesByFile) {
  renderLeaderboard(results, matchesByFile);
}

[tournamentNameInput, tournamentDateInput].forEach((input) => {
  input.addEventListener("input", () => {
    if (currentLeaderboardSvg) renderLeaderboard(lastResults, lastMatchesByFile);
  });
});

async function processFiles() {
  if (selectedFiles.length === 0) {
    lastMatchesByFile = [];
    refreshTeamPlayerOptions();
    renderResults([], []);
    notice.textContent = "Ajoute au moins un fichier .txt.";
    return;
  }

  try {
    const allMatches = [];
    const matchesByFile = [];

    for (const file of selectedFiles) {
      const content = await file.text();
      const parsedMatches = parseSoloExport(content);
      allMatches.push(...parsedMatches);
      matchesByFile.push(parsedMatches);
    }

    const results = calculateSoloResults(allMatches);
    renderResults(results, matchesByFile);
    refreshTeamPlayerOptions();
    notice.textContent = `${selectedFiles.length} fichier(s) analysé(s) · ${allMatches.length} entrées de joueurs traitées.`;
  } catch (error) {
    lastMatchesByFile = [];
    refreshTeamPlayerOptions();
    renderResults([], []);
    notice.textContent = `Erreur d'import : ${error.message}`;
  }
}

function addFiles(files) {
  const validFiles = [...files].filter((file) => file.name.toLowerCase().endsWith(".txt"));
  const rejected = files.length - validFiles.length;

  selectedFiles = [...selectedFiles, ...validFiles].filter(
    (file, index, array) => array.findIndex((item) =>
      item.name === file.name && item.size === file.size && item.lastModified === file.lastModified
    ) === index
  );

  renderFiles();

  if (rejected) {
    notice.textContent = `${rejected} fichier(s) ignoré(s) : seuls les fichiers .txt sont acceptés.`;
  }
  processFiles();
}

fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  fileInput.value = "";
});

["dragenter", "dragover"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
  });
});

dropzone.addEventListener("drop", (event) => addFiles(event.dataTransfer.files));

clearButton.addEventListener("click", () => {
  selectedFiles = [];
  lastMatchesByFile = [];
  renderFiles();
  renderResults([], []);
  notice.textContent = "Aucun fichier sélectionné.";
});

function getExportFilename(extension, prefix = "resultats") {
  const name = tournamentNameInput.value.trim() || "Tournoi sans nom";
  const date = tournamentDateInput.value || "date-non-renseignee";
  const safeName = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "tournoi";
  return `${prefix}-${safeName}-${date}.${extension}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportSvgAsPng(svg, filename) {
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  const image = new Image();

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = svgUrl;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth * scale;
    canvas.height = image.naturalHeight * scale;
    const context = canvas.getContext("2d");
    context.scale(scale, scale);
    context.drawImage(image, 0, 0);

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error("La conversion PNG a échoué.")),
        "image/png"
      );
    });

    downloadBlob(pngBlob, filename);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

exportSvgButton.addEventListener("click", () => {
  if (!currentLeaderboardSvg) return;
  const blob = new Blob([currentLeaderboardSvg], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, getExportFilename("svg", "classement"));
});

exportPngButton.addEventListener("click", async () => {
  if (!currentLeaderboardSvg) return;
  try {
    await exportSvgAsPng(currentLeaderboardSvg, getExportFilename("png", "classement"));
  } catch (error) {
    notice.textContent = "Erreur d’export PNG : " + error.message;
  }
});

exportGraphButton.addEventListener("click", async () => {
  if (!currentGraphSvg) return;

  const format = exportAllFormat.value;
  try {
    if (format === "svg") {
      const blob = new Blob([currentGraphSvg], { type: "image/svg+xml;charset=utf-8" });
      downloadBlob(blob, getExportFilename("svg", "graphique"));
    } else {
      await exportSvgAsPng(currentGraphSvg, getExportFilename("png", "graphique"));
    }
  } catch (error) {
    notice.textContent = "Erreur d’export du graphique : " + error.message;
  }
});

exportAllButton.addEventListener("click", async () => {
  if (!currentLeaderboardSvg || !currentGraphSvg) return;

  const format = exportAllFormat.value;
  try {
    if (format === "svg") {
      const leaderboardBlob = new Blob([currentLeaderboardSvg], { type: "image/svg+xml;charset=utf-8" });
      const graphBlob = new Blob([currentGraphSvg], { type: "image/svg+xml;charset=utf-8" });
      downloadBlob(leaderboardBlob, getExportFilename("svg", "classement"));
      downloadBlob(graphBlob, getExportFilename("svg", "graphique"));
    } else {
      await exportSvgAsPng(currentLeaderboardSvg, getExportFilename("png", "classement"));
      await exportSvgAsPng(currentGraphSvg, getExportFilename("png", "graphique"));
    }
  } catch (error) {
    notice.textContent = "Erreur d’export complet : " + error.message;
  }
});
