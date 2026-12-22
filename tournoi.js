const tournaments = [
  // Garde les mêmes informations que dans tournois.js.
  // Les tournois seront centralisés dans un fichier partagé lors de la prochaine étape.
];

const container = document.getElementById("tournament-detail");
const tournamentId = new URLSearchParams(window.location.search).get("id");
const tournament = tournaments.find((item) => item.id === tournamentId);

if (!tournament) {
  const message = document.createElement("p");
  message.className = "tournaments-empty";
  message.textContent = "Ce tournoi n’existe pas ou n’est plus disponible.";
  container.replaceChildren(message);
} else {
  const image = document.createElement("img");
  image.className = "tournament-detail-image";
  image.src = tournament.image || "assets/logo.png";
  image.alt = `Visuel du tournoi ${tournament.title}`;

  const title = document.createElement("h1");
  title.textContent = tournament.title;

  const details = document.createElement("div");
  details.className = "tournament-details tournament-detail-list";

  for (const [label, value] of [
    ["Jeu", tournament.game],
    ["Mode", tournament.mode],
    ["Date", tournament.date],
    ["Format", tournament.format],
    ["Manches", tournament.matches]
  ]) {
    if (!value) continue;
    const item = document.createElement("div");
    item.className = "tournament-detail";
    const name = document.createElement("span");
    name.textContent = label;
    const text = document.createElement("strong");
    text.textContent = value;
    item.append(name, text);
    details.appendChild(item);
  }

  const participation = document.createElement("section");
  participation.className = "participation-section";
  participation.id = "participer";
  const heading = document.createElement("h2");
  heading.textContent = "Participer";
  const note = document.createElement("p");
  note.textContent = "Les inscriptions à ce tournoi seront bientôt disponibles.";
  participation.append(heading, note);

  container.replaceChildren(image, title, details, participation);
}
