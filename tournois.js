const tournaments = [
  // Ajoute les tournois ici. Exemple :
  // {
  //   id: "dualyse-cup",
  //   title: "Dualypse Cup",
  //   image: "assets/tournois/dualyse-cup.jpg",
  //   game: "Super Animal Royale",
  //   mode: "Squad",
  //   date: "À définir",
  //   matches: "5 manches",
  //   format: "Équipes de 4"
  // }
];

const grid = document.getElementById("tournament-grid");

function createTournamentCard(tournament) {
  const card = document.createElement("article");
  card.className = "tournament-card";

  const image = document.createElement("img");
  image.className = "tournament-card-image";
  image.src = tournament.image || "assets/logo.png";
  image.alt = `Visuel du tournoi ${tournament.title}`;
  image.loading = "lazy";

  const content = document.createElement("div");
  content.className = "tournament-card-content";

  const title = document.createElement("h2");
  title.textContent = tournament.title;

  const details = document.createElement("div");
  details.className = "tournament-details";

  const values = [
    ["Jeu", tournament.game],
    ["Mode", tournament.mode],
    ["Date", tournament.date],
    ["Format", tournament.format],
    ["Manches", tournament.matches]
  ];

  for (const [label, value] of values) {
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

  const actions = document.createElement("div");
  actions.className = "tournament-card-actions";

  const view = document.createElement("a");
  view.className = "tournament-button tournament-button-secondary";
  view.href = `tournoi.html?id=${encodeURIComponent(tournament.id)}`;
  view.textContent = "Voir";

  const join = document.createElement("a");
  join.className = "tournament-button tournament-button-primary";
  join.href = `tournoi.html?id=${encodeURIComponent(tournament.id)}#participer`;
  join.textContent = "Participer";
  join.addEventListener("click", async (event) => {
    event.preventDefault();

    try {
      const response = await fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store"
      });
      const data = await response.json();

      if (!data.authenticated) {
        window.location.href = "/api/auth/discord?mode=login";
        return;
      }

      window.location.href = join.href;
    } catch {
      window.location.href = "/api/auth/discord?mode=login";
    }
  });

  actions.append(view, join);
  content.append(title, details, actions);
  card.append(image, content);
  return card;
}

if (tournaments.length) {
  grid.replaceChildren(...tournaments.map(createTournamentCard));
} else {
  const empty = document.createElement("p");
  empty.className = "tournaments-empty";
  empty.textContent = "Aucun tournoi n’est disponible pour le moment.";
  grid.replaceChildren(empty);
}
