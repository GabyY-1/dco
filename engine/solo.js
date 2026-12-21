const PLACEMENT_POINTS = [
  { max: 1, points: 10 },
  { max: 2, points: 7 },
  { max: 3, points: 6 },
  { max: 5, points: 5 },
  { max: 10, points: 4 },
  { max: 20, points: 3 },
  { max: 30, points: 2 },
  { max: 39, points: 1 },
];

export function getPlacementPoints(placement) {
  const value = Number(placement);
  if (!Number.isInteger(value) || value < 1) {
    throw new TypeError("Le placement doit être un entier positif.");
  }

  return PLACEMENT_POINTS.find((tier) => value <= tier.max)?.points ?? 0;
}

export function calculateSoloResults(matches) {
  if (!Array.isArray(matches)) {
    throw new TypeError("Les parties doivent être fournies sous forme de tableau.");
  }

  const players = new Map();

  for (const match of matches) {
    const pseudo = String(match.pseudo ?? "").trim();
    const kills = Number(match.kills);
    const placement = Number(match.placement);

    if (!pseudo) throw new TypeError("Une partie contient un pseudo vide.");
    if (!Number.isInteger(kills) || kills < 0) {
      throw new TypeError(`Nombre de kills invalide pour ${pseudo}.`);
    }

    const placementPoints = getPlacementPoints(placement);
    const key = pseudo.toLocaleLowerCase("fr");

    if (!players.has(key)) {
      players.set(key, {
        pseudo,
        parties_jouees: 0,
        kills_total: 0,
        points_kills: 0,
        points_placement: 0,
        points_total: 0,
      });
    }

    const player = players.get(key);
    player.parties_jouees += 1;
    player.kills_total += kills;
    player.points_kills += kills * 2;
    player.points_placement += placementPoints;
    player.points_total = player.points_kills + player.points_placement;
  }

  return [...players.values()].sort((a, b) =>
    b.points_total - a.points_total ||
    b.points_placement - a.points_placement ||
    b.kills_total - a.kills_total ||
    a.pseudo.localeCompare(b.pseudo, "fr")
  );
}

export { PLACEMENT_POINTS };
