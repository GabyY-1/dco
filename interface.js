const modeButtons = document.querySelectorAll(".mode-card");
const fileInput = document.querySelector("#match-files");
const dropzone = document.querySelector("#dropzone");
const fileArea = document.querySelector("#file-area");
const fileList = document.querySelector("#file-list");
const clearButton = document.querySelector("#clear-files");
const notice = document.querySelector("#import-notice");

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

function addFiles(files) {
  const validFiles = [...files].filter((file) => file.name.toLowerCase().endsWith(".txt"));
  const rejected = files.length - validFiles.length;

  selectedFiles = [...selectedFiles, ...validFiles].filter(
    (file, index, array) => array.findIndex((item) =>
      item.name === file.name && item.size === file.size && item.lastModified === file.lastModified
    ) === index
  );

  renderFiles();

  notice.textContent = rejected
    ? `${rejected} fichier(s) ignoré(s) : seuls les fichiers .txt sont acceptés. Le format des exports Solo reste à valider.`
    : "Fichiers ajoutés. Le format des exports Solo doit être validé avant le calcul.";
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
  notice.textContent = "Aucun fichier sélectionné.";
});
