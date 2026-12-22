import { calculateSoloResults } from "./engine/solo.js";

const STORAGE_KEY = "dsc-solo-manual-v1";
const selectedMode = "solo";
const tournamentNameInput = document.querySelector("#tournament-name");
const tournamentDateInput = document.querySelector("#tournament-date");
const playerForm = document.querySelector("#player-form");
const playerNameInput = document.querySelector("#player-name");
const playersList = document.querySelector("#players-list");
const playerCount = document.querySelector("#player-count");
const addMatchButton = document.querySelector("#add-match");
const matchesList = document.querySelector("#matches-list");
const matchCount = document.querySelector("#match-count");
const leaderboardPreview = document.querySelector("#leaderboard-preview");
const statusMessage = document.querySelector("#status-message");
const exportSvgButton = document.querySelector("#export-svg");
const exportPngButton = document.querySelector("#export-png");
const exportGraphButton = document.querySelector("#export-graph");
const exportAllButton = document.querySelector("#export-all");
const exportAllFormat = document.querySelector("#export-all-format");

let players = [];
let matches = [];
let currentLeaderboardSvg = "";
let currentGraphSvg = "";
let previewUrls = [];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || !Array.isArray(saved.players) || !Array.isArray(saved.matches)) return;
    players = saved.players.filter((name) => typeof name === "string");
    matches = saved.matches.filter((match) => match && typeof match.id === "string" && match.entries && typeof match.entries === "object");
    tournamentNameInput.value = typeof saved.tournamentName === "string" ? saved.tournamentName : "";
    tournamentDateInput.value = typeof saved.tournamentDate === "string" ? saved.tournamentDate : "";
  } catch (error) {
    console.error("Impossible de charger le tournoi :", error);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      players,
      matches,
      tournamentName: tournamentNameInput.value,
      tournamentDate: tournamentDateInput.value,
    }));
    statusMessage.textContent = "Modifications enregistrées automatiquement.";
  } catch (error) {
    statusMessage.textContent = "Impossible d'enregistrer les modifications dans ce navigateur.";
    console.error(error);
  }
}

function createMatch() {
  const entries = {};
  players.forEach((pseudo) => { entries[pseudo] = { participated: true, kills: 0, placement: -1 }; });
  matches.push({ id: crypto.randomUUID(), entries });
  saveState();
  renderMatches();
  updateResults();
}

function addPlayer(pseudo) {
  const normalized = pseudo.toLocaleLowerCase("fr");
  if (players.some((name) => name.toLocaleLowerCase("fr") === normalized)) {
    playerNameInput.setCustomValidity("Ce joueur est déjà dans la liste.");
    playerNameInput.reportValidity();
    return;
  }
  playerNameInput.setCustomValidity("");
  players.push(pseudo);
  matches.forEach((match) => { match.entries[pseudo] = { participated: false, kills: 0, placement: -1 }; });
  playerNameInput.value = "";
  saveState();
  renderPlayers();
  renderMatches();
  updateResults();
  playerNameInput.focus();
}

function renderPlayers() {
  playersList.replaceChildren();
  playerCount.textContent = `${players.length} JOUEUR${players.length > 1 ? "S" : ""}`;
  if (!players.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Ajoute les joueurs qui participent au tournoi.";
    playersList.append(empty);
    return;
  }
  players.forEach((pseudo) => {
    const item = document.createElement("div");
    item.className = "player-item";
    const name = document.createElement("span");
    name.textContent = pseudo;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Retirer";
    remove.setAttribute("aria-label", `Retirer ${pseudo}`);
    remove.addEventListener("click", () => {
      players = players.filter((player) => player !== pseudo);
      matches.forEach((match) => { delete match.entries[pseudo]; });
      saveState();
      renderPlayers();
      renderMatches();
      updateResults();
    });
    item.append(name, remove);
    playersList.append(item);
  });
}

function renderMatches() {
  matchesList.replaceChildren();
  matchCount.textContent = `${matches.length} MANCHE${matches.length > 1 ? "S" : ""}`;
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Ajoute une manche pour commencer la saisie des résultats.";
    matchesList.append(empty);
    return;
  }
  matches.forEach((match, index) => {
    const card = document.createElement("article");
    card.className = "match-card";
    const heading = document.createElement("div");
    heading.className = "match-heading";
    const title = document.createElement("h3");
    title.textContent = `Manche ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Supprimer la manche";
    remove.addEventListener("click", () => {
      matches = matches.filter((item) => item.id !== match.id);
      saveState();
      renderMatches();
      updateResults();
    });
    heading.append(title, remove);
    card.append(heading);

    if (!players.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Ajoute des joueurs avant de saisir les résultats.";
      card.append(empty);
    } else {
      const wrap = document.createElement("div");
      wrap.className = "manual-table-wrap";
      const table = document.createElement("table");
      table.className = "manual-table";
      table.innerHTML = "<thead><tr><th>Joueur</th><th>Présent</th><th>Kills</th><th>Placement</th></tr></thead>";
      const body = document.createElement("tbody");
      players.forEach((pseudo) => {
        const entry = match.entries[pseudo] || { participated: false, kills: 0, placement: -1 };
        const row = document.createElement("tr");
        const name = document.createElement("td");
        name.className = "manual-player-name";
        name.textContent = pseudo;
        const presenceCell = document.createElement("td");
        const presence = document.createElement("input");
        presence.type = "checkbox";
        presence.checked = Boolean(entry.participated);
        presence.setAttribute("aria-label", "Participation de " + pseudo + ", manche " + (index + 1));
        presence.addEventListener("change", () => {
          const current = match.entries[pseudo] || { kills: 0, placement: -1 };
          match.entries[pseudo] = { ...current, participated: presence.checked };
          saveState();
          renderMatches();
          updateResults();
        });
        presenceCell.append(presence);
        const killsCell = document.createElement("td");
        const kills = document.createElement("input");
        kills.type = "number";
        kills.min = "0";
        kills.step = "1";
        kills.inputMode = "numeric";
        kills.value = String(entry.kills ?? 0);
        kills.disabled = !entry.participated;
        kills.setAttribute("aria-label", `Kills de ${pseudo}, manche ${index + 1}`);
        kills.addEventListener("change", () => {
          const value = Number(kills.value);
          if (!Number.isInteger(value) || value < 0) {
            kills.value = String(entry.kills ?? 0);
            return;
          }
          const current = match.entries[pseudo] || { kills: 0, placement: -1 };
          match.entries[pseudo] = { ...current, kills: value };
          saveState();
          updateResults();
        });
        killsCell.append(kills);
        const placementCell = document.createElement("td");
        const placement = document.createElement("input");
        placement.type = "number";
        placement.min = "1";
        placement.max = "39";
        placement.step = "1";
        placement.inputMode = "numeric";
        placement.placeholder = "Non classé";
        placement.value = Number(entry.placement) > 0 ? String(entry.placement) : "";
        placement.disabled = !entry.participated;
        placement.setAttribute("aria-label", `Placement de ${pseudo}, manche ${index + 1}`);
        placement.addEventListener("change", () => {
          const value = placement.value === "" ? -1 : Number(placement.value);
          if (!Number.isInteger(value) || value < -1 || value > 39 || value === 0) {
            placement.value = Number(entry.placement) > 0 ? String(entry.placement) : "";
            return;
          }
          const current = match.entries[pseudo] || { kills: 0, placement: -1 };
          match.entries[pseudo] = { ...current, placement: value };
          saveState();
          updateResults();
        });
        placementCell.append(placement);
        row.append(name, presenceCell, killsCell, placementCell);
        body.append(row);
      });
      table.append(body);
      wrap.append(table);
      card.append(wrap);
    }
    matchesList.append(card);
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

function revokePreviewUrls() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];
}

function appendPreview(svg, alt) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  previewUrls.push(url);
  const image = document.createElement("img");
  image.className = "leaderboard-svg";
  image.alt = alt;
  image.src = url;
  return image;
}

function renderLeaderboard(results, matchesByFile) {
  const rankedResults = results.filter((player) => player.points_total > 0);
  currentLeaderboardSvg = rankedResults.length ? generateLeaderboardSvg(rankedResults) : "";
  currentGraphSvg = matchesByFile.length ? generateKillsGraphSvg(matchesByFile) : "";
  exportSvgButton.disabled = !currentLeaderboardSvg;
  exportPngButton.disabled = !currentLeaderboardSvg;
  exportGraphButton.disabled = !currentGraphSvg;
  exportAllButton.disabled = !currentLeaderboardSvg || !currentGraphSvg;
  revokePreviewUrls();
  leaderboardPreview.replaceChildren();
  if (!currentLeaderboardSvg) {
    const empty = document.createElement("p");
    empty.textContent = "Les résultats apparaîtront ici dès que des points seront enregistrés.";
    leaderboardPreview.append(empty);
    return;
  }
  leaderboardPreview.append(
    appendPreview(currentLeaderboardSvg, "Tableau des résultats du tournoi"),
    appendPreview(currentGraphSvg, "Graphique des kills par manche")
  );
}

function updateResults() {
  const matchesByFile = matches.map((match) => players
    .filter((pseudo) => match.entries[pseudo]?.participated)
    .map((pseudo) => {
      const entry = match.entries[pseudo];
      return { pseudo, playfabID: pseudo, kills: Number(entry.kills) || 0, placement: Number(entry.placement) || -1 };
    }));
  const allEntries = matchesByFile.flat();
  let results = [];
  if (allEntries.length) {
    try {
      results = calculateSoloResults(allEntries);
    } catch (error) {
      statusMessage.textContent = `Erreur de calcul : ${error.message}`;
    }
  }
  renderLeaderboard(results, matchesByFile);
}

function getExportFilename(extension, prefix) {
  const name = tournamentNameInput.value.trim() || "tournoi-sans-nom";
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
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    const scale = 2;
    canvas.width = image.naturalWidth * scale;
    canvas.height = image.naturalHeight * scale;
    const context = canvas.getContext("2d");
    context.scale(scale, scale);
    context.drawImage(image, 0, 0);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("La conversion PNG a échoué.")), "image/png");
    });
    downloadBlob(blob, filename);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

exportSvgButton.addEventListener("click", () => {
  if (currentLeaderboardSvg) downloadBlob(new Blob([currentLeaderboardSvg], { type: "image/svg+xml;charset=utf-8" }), getExportFilename("svg", "classement"));
});
exportPngButton.addEventListener("click", async () => {
  if (!currentLeaderboardSvg) return;
  try { await exportSvgAsPng(currentLeaderboardSvg, getExportFilename("png", "classement")); }
  catch (error) { statusMessage.textContent = "Erreur d’export PNG : " + error.message; }
});
exportGraphButton.addEventListener("click", async () => {
  if (!currentGraphSvg) return;
  try {
    if (exportAllFormat.value === "svg") downloadBlob(new Blob([currentGraphSvg], { type: "image/svg+xml;charset=utf-8" }), getExportFilename("svg", "graphique"));
    else await exportSvgAsPng(currentGraphSvg, getExportFilename("png", "graphique"));
  } catch (error) { statusMessage.textContent = "Erreur d’export du graphique : " + error.message; }
});
exportAllButton.addEventListener("click", async () => {
  if (!currentLeaderboardSvg || !currentGraphSvg) return;
  try {
    const format = exportAllFormat.value;
    if (format === "svg") {
      downloadBlob(new Blob([currentLeaderboardSvg], { type: "image/svg+xml;charset=utf-8" }), getExportFilename("svg", "classement"));
      downloadBlob(new Blob([currentGraphSvg], { type: "image/svg+xml;charset=utf-8" }), getExportFilename("svg", "graphique"));
    } else {
      await exportSvgAsPng(currentLeaderboardSvg, getExportFilename("png", "classement"));
      await exportSvgAsPng(currentGraphSvg, getExportFilename("png", "graphique"));
    }
  } catch (error) { statusMessage.textContent = "Erreur d’export complet : " + error.message; }
});

playerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const pseudo = playerNameInput.value.trim();
  if (pseudo) addPlayer(pseudo);
});
addMatchButton.addEventListener("click", () => {
  if (!players.length) {
    statusMessage.textContent = "Ajoute au moins un joueur avant de créer une manche.";
    return;
  }
  createMatch();
});
[tournamentNameInput, tournamentDateInput].forEach((input) => {
  input.addEventListener("input", () => {
    saveState();
    updateResults();
  });
});

loadState();
renderPlayers();
renderMatches();
updateResults();
