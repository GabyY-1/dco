import { calculateSoloResults, parseSoloExport } from "./engine/solo.js";

const modeButtons = document.querySelectorAll(".mode-card");
const fileInput = document.querySelector("#match-files");
const dropzone = document.querySelector("#dropzone");
const fileArea = document.querySelector("#file-area");
const fileList = document.querySelector("#file-list");
const clearButton = document.querySelector("#clear-files");
const notice = document.querySelector("#import-notice");
const resultsBody = document.querySelector("#results-body");
const playerCount = document.querySelector("#player-count");

let selectedFiles = [];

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

function renderResults(results) {
  resultsBody.replaceChildren();

  if (results.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = "Aucun résultat pour le moment";
    row.append(cell);
    resultsBody.append(row);
  } else {
    results.forEach((player) => {
      const row = document.createElement("tr");
      const values = [
        player.pseudo,
        player.parties_jouees,
        player.kills_total,
        player.points_kills,
        player.points_placement,
        player.points_total,
      ];

      values.forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.append(cell);
      });
      resultsBody.append(row);
    });
  }

  playerCount.textContent = `${results.length} joueur${results.length > 1 ? "s" : ""}`;
}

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
