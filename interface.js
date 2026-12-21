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
const tournamentNameInput = document.querySelector("#tournament-name");
const tournamentDateInput = document.querySelector("#tournament-date");

let selectedFiles = [];
let currentSvg = "";
let previewUrl = "";

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.disabled) return;
    modeButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("selected", active);
      item.setAttribute("aria-pressed", String(active));
    });
  });
});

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

function generateLeaderboardSvg(results) {
  const width = 1100;
  const rowHeight = 42;
  const height = results.length ? 153 + (results.length - 1) * rowHeight : 165;
  const tournamentName = escapeXml(tournamentNameInput.value.trim() || "Tournoi sans nom");
  const tournamentDate = tournamentDateInput.value
    ? new Date(tournamentDateInput.value + "T12:00:00").toLocaleDateString("fr-FR")
    : "Date non renseignée";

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
  <text x="22" y="30" class="tournament-name">${tournamentName}</text>
  <text x="22" y="51" class="tournament-date">${tournamentDate}</text>
  ${headerSvg}
  <path d="M0 98H${width}" stroke="#42464c" stroke-width="1"/>
  ${rowsSvg}
</svg>`;
}

function renderLeaderboard(results) {
  lastResults = results;
  const rankedResults = results.filter((player) => player.points_total > 0);
  currentSvg = rankedResults.length ? generateLeaderboardSvg(rankedResults) : "";
  exportSvgButton.disabled = !currentSvg;
  exportPngButton.disabled = !currentSvg;

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = "";
  }

  if (!currentSvg) {
    leaderboardPreview.replaceChildren();
    const message = document.createElement("p");
    message.textContent = "Aucun joueur avec des points à afficher.";
    leaderboardPreview.append(message);
    return;
  }

  const blob = new Blob([currentSvg], { type: "image/svg+xml;charset=utf-8" });
  previewUrl = URL.createObjectURL(blob);

  const image = document.createElement("img");
  image.className = "leaderboard-svg";
  image.alt = "Classement du tournoi au format SVG";
  image.onerror = () => {
    leaderboardPreview.replaceChildren();
    const message = document.createElement("p");
    message.textContent = "Impossible d'afficher le SVG généré.";
    leaderboardPreview.append(message);
  };
  image.src = previewUrl;
  leaderboardPreview.replaceChildren(image);
}

function renderResults(results) {
  renderLeaderboard(results);
}

let lastResults = [];
[tournamentNameInput, tournamentDateInput].forEach((input) => {
  input.addEventListener("input", () => {
    if (currentSvg) renderLeaderboard(lastResults);
  });
});

async function processFiles() {
  if (selectedFiles.length === 0) {
    renderResults([]);
    notice.textContent = "Ajoute au moins un fichier .txt.";
    return;
  }

  try {
    const allMatches = [];

    for (const file of selectedFiles) {
      const content = await file.text();
      allMatches.push(...parseSoloExport(content));
    }

    const results = calculateSoloResults(allMatches);
    renderResults(results);
    notice.textContent = `${selectedFiles.length} fichier(s) analysé(s) · ${allMatches.length} entrées de joueurs traitées.`;
  } catch (error) {
    renderResults([]);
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
  renderFiles();
  renderResults([]);
  notice.textContent = "Aucun fichier sélectionné.";
});

function getExportFilename(extension) {
  const name = tournamentNameInput.value.trim() || "Tournoi sans nom";
  const date = tournamentDateInput.value || "date-non-renseignee";
  const safeName = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "tournoi";
  return "classement-" + safeName + "-" + date + "." + extension;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

exportSvgButton.addEventListener("click", () => {
  if (!currentSvg) return;
  const blob = new Blob([currentSvg], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, getExportFilename("svg"));
});

exportPngButton.addEventListener("click", async () => {
  if (!currentSvg) return;
  const svgBlob = new Blob([currentSvg], { type: "image/svg+xml;charset=utf-8" });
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
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("La conversion PNG a échoué.")), "image/png");
    });
    downloadBlob(pngBlob, getExportFilename("png"));
  } catch (error) {
    notice.textContent = "Erreur d’export PNG : " + error.message;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
});
