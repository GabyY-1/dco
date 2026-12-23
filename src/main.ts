import { createClient, type Session } from "@supabase/supabase-js";

interface LucideApi {
  createIcons: () => void;
}

declare global {
  interface Window {
    lucide?: LucideApi;
  }
}

interface Tournament {
  id: string;
  name: string;
  description: string | null;
  game: string;
  status: "draft" | "published" | "closed";
  starts_at: string | null;
  ends_at: string | null;
}

type TournamentState = "ongoing" | "upcoming" | "finished";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const isEnglish = document.documentElement.lang === "en";
const isTournamentsPage = document.body.dataset.page === "tournaments";

document.querySelectorAll<HTMLElement>(".current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const authStatus = document.querySelector<HTMLElement>(".auth-status");
const headerActions = document.querySelector<HTMLElement>(".header-actions");
const authButtons = document.querySelectorAll<HTMLButtonElement>("[data-auth-action]");
const tournamentsRoot = document.querySelector<HTMLElement>("[data-tournaments-root]");

if (!supabaseUrl || !supabasePublishableKey) {
  if (authStatus) {
    authStatus.textContent = isEnglish
      ? "Sign-in is temporarily unavailable. Supabase configuration is missing."
      : "La connexion est momentanément indisponible. La configuration Supabase est manquante.";
  }
  authButtons.forEach((button) => {
    button.disabled = true;
  });
  if (tournamentsRoot) {
    tournamentsRoot.textContent = isEnglish
      ? "The tournament page is temporarily unavailable."
      : "La page des tournois est momentanément indisponible.";
  }
} else {
  const supabase = createClient(supabaseUrl, supabasePublishableKey);

  const showStatus = (message: string) => {
    if (!authStatus) return;
    authStatus.textContent = message;
    authStatus.hidden = false;
  };

  const signOutButton = document.createElement("button");
  signOutButton.type = "button";
  signOutButton.className = "auth-button auth-button-secondary";
  signOutButton.textContent = isEnglish ? "Log out" : "Déconnexion";
  signOutButton.hidden = true;
  headerActions?.insertBefore(signOutButton, headerActions.querySelector(".language-switch") ?? null);

  const tournamentsLink = document.createElement("a");
  tournamentsLink.className = "tournaments-nav-link";
  tournamentsLink.href = isEnglish ? "/en/tournaments.html" : "/tournaments.html";
  tournamentsLink.textContent = isEnglish ? "Tournaments" : "Tournois";
  tournamentsLink.hidden = true;
  if (isTournamentsPage) tournamentsLink.setAttribute("aria-current", "page");
  headerActions?.insertBefore(tournamentsLink, headerActions.querySelector(".language-switch") ?? null);

  const joinedUsers = new Set<string>();

  const joinDcoServer = async (session: Session) => {
    if (!session.provider_token || joinedUsers.has(session.user.id)) return;
    joinedUsers.add(session.user.id);

    try {
      const response = await fetch("/api/discord/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ providerToken: session.provider_token }),
      });
      const result = await response.json() as { joined?: boolean; alreadyMember?: boolean; error?: string };

      if (!response.ok) {
        joinedUsers.delete(session.user.id);
        showStatus(
          isEnglish
            ? `Discord server join failed: ${result.error ?? "please try again later"}`
            : `Impossible de rejoindre le serveur Discord : ${result.error ?? "réessaie plus tard"}`,
        );
        return;
      }

      if (result.joined) {
        showStatus(isEnglish
          ? "Your Discord account has joined the DCO server."
          : "Ton compte Discord a rejoint le serveur DCO.");
      } else if (result.alreadyMember) {
        showStatus(isEnglish
          ? "You are already a member of the DCO server."
          : "Tu fais déjà partie du serveur DCO.");
      }
    } catch {
      joinedUsers.delete(session.user.id);
      showStatus(isEnglish
        ? "Unable to contact the DCO server. Please try again later."
        : "Impossible de contacter le serveur DCO. Réessaie plus tard.");
    }
  };

  const stateOf = (tournament: Tournament, now: number): TournamentState => {
    const start = tournament.starts_at ? new Date(tournament.starts_at).getTime() : null;
    const end = tournament.ends_at ? new Date(tournament.ends_at).getTime() : null;

    if (end !== null && end < now) return "finished";
    if (start !== null && start <= now) return "ongoing";
    return "upcoming";
  };

  const formatDate = (value: string | null) => {
    if (!value) return isEnglish ? "Date to be announced" : "Date à annoncer";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return isEnglish ? "Date to be announced" : "Date à annoncer";
    return new Intl.DateTimeFormat(isEnglish ? "en-GB" : "fr-FR", {
      dateStyle: "long",
      timeStyle: "short",
    }).format(date);
  };

  const createTournamentCard = (tournament: Tournament, state: TournamentState) => {
    const card = document.createElement("article");
    card.className = "tournament-card";

    const top = document.createElement("div");
    top.className = "tournament-card-top";

    const game = document.createElement("span");
    game.className = "tournament-game";
    game.textContent = tournament.game;

    const status = document.createElement("span");
    status.className = `tournament-status is-${state}`;
    status.textContent = state === "ongoing"
      ? (isEnglish ? "In progress" : "En cours")
      : state === "upcoming"
        ? (isEnglish ? "Upcoming" : "À venir")
        : (isEnglish ? "Finished" : "Terminé");

    top.append(game, status);

    const title = document.createElement("h3");
    title.className = "tournament-card-title";
    title.textContent = tournament.name;

    const description = document.createElement("p");
    description.className = "tournament-card-description";
    description.textContent = tournament.description?.trim()
      || (isEnglish ? "More information will be available soon." : "Plus d'informations seront disponibles prochainement.");

    const dates = document.createElement("div");
    dates.className = "tournament-dates";

    const start = document.createElement("p");
    start.innerHTML = `<span>${isEnglish ? "Start" : "Début"}</span>`;
    start.append(document.createTextNode(formatDate(tournament.starts_at)));

    const end = document.createElement("p");
    end.innerHTML = `<span>${isEnglish ? "End" : "Fin"}</span>`;
    end.append(document.createTextNode(formatDate(tournament.ends_at)));

    dates.append(start, end);
    card.append(top, title, description, dates);
    return card;
  };

  const loadTournaments = async () => {
    if (!tournamentsRoot) return;

    tournamentsRoot.innerHTML = "";
    const loading = document.createElement("p");
    loading.className = "tournaments-message";
    loading.textContent = isEnglish ? "Loading tournaments…" : "Chargement des tournois…";
    tournamentsRoot.append(loading);

    const { data, error } = await supabase
      .from("tournaments")
      .select("id, name, description, game, status, starts_at, ends_at")
      .eq("status", "published");

    if (error) {
      tournamentsRoot.innerHTML = "";
      const message = document.createElement("p");
      message.className = "tournaments-message";
      message.textContent = isEnglish
        ? "Unable to load tournaments. Please try again later."
        : "Impossible de charger les tournois. Réessaie plus tard.";
      tournamentsRoot.append(message);
      return;
    }

    const tournaments = (data ?? []) as Tournament[];
    const searchInput = document.querySelector<HTMLInputElement>("#tournament-search");
    const gameFilter = document.querySelector<HTMLSelectElement>("#tournament-game-filter");
    const statusFilter = document.querySelector<HTMLSelectElement>("#tournament-status-filter");

    const games = [...new Set(tournaments.map((item) => item.game).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, isEnglish ? "en" : "fr"));
    games.forEach((gameName) => {
      const option = document.createElement("option");
      option.value = gameName;
      option.textContent = gameName;
      gameFilter?.append(option);
    });

    const render = () => {
      const now = Date.now();
      const query = searchInput?.value.trim().toLocaleLowerCase(isEnglish ? "en" : "fr") ?? "";
      const selectedGame = gameFilter?.value ?? "";
      const selectedState = statusFilter?.value ?? "";

      const filtered = tournaments
        .map((tournament) => ({ tournament, state: stateOf(tournament, now) }))
        .filter(({ tournament, state }) => {
          const matchesQuery = !query
            || tournament.name.toLocaleLowerCase(isEnglish ? "en" : "fr").includes(query)
            || tournament.game.toLocaleLowerCase(isEnglish ? "en" : "fr").includes(query)
            || (tournament.description ?? "").toLocaleLowerCase(isEnglish ? "en" : "fr").includes(query);
          return matchesQuery
            && (!selectedGame || tournament.game === selectedGame)
            && (!selectedState || state === selectedState);
        })
        .sort((a, b) => {
          const priority: Record<TournamentState, number> = { ongoing: 0, upcoming: 1, finished: 2 };
          const difference = priority[a.state] - priority[b.state];
          if (difference !== 0) return difference;

          const aStart = a.tournament.starts_at ? new Date(a.tournament.starts_at).getTime() : Number.MAX_SAFE_INTEGER;
          const bStart = b.tournament.starts_at ? new Date(b.tournament.starts_at).getTime() : Number.MAX_SAFE_INTEGER;
          if (a.state === "upcoming") return aStart - bStart;
          if (a.state === "finished") {
            const aEnd = a.tournament.ends_at ? new Date(a.tournament.ends_at).getTime() : aStart;
            const bEnd = b.tournament.ends_at ? new Date(b.tournament.ends_at).getTime() : bStart;
            return bEnd - aEnd;
          }
          return aStart - bStart;
        });

      tournamentsRoot.innerHTML = "";
      if (filtered.length === 0) {
        const empty = document.createElement("p");
        empty.className = "tournaments-message";
        empty.textContent = isEnglish
          ? "No tournaments match your search."
          : "Aucun tournoi ne correspond à ta recherche.";
        tournamentsRoot.append(empty);
        return;
      }

      const groups: { state: TournamentState; label: string }[] = [
        { state: "ongoing", label: isEnglish ? "In progress" : "En cours" },
        { state: "upcoming", label: isEnglish ? "Upcoming" : "À venir" },
        { state: "finished", label: isEnglish ? "Finished" : "Terminés" },
      ];

      groups.forEach(({ state, label }) => {
        const items = filtered.filter((item) => item.state === state);
        if (items.length === 0) return;

        const section = document.createElement("section");
        section.className = "tournament-group";
        const heading = document.createElement("h2");
        heading.textContent = label;
        const grid = document.createElement("div");
        grid.className = "tournament-grid";
        items.forEach(({ tournament, state: itemState }) => {
          grid.append(createTournamentCard(tournament, itemState));
        });
        section.append(heading, grid);
        tournamentsRoot.append(section);
      });
    };

    searchInput?.addEventListener("input", render);
    gameFilter?.addEventListener("change", render);
    statusFilter?.addEventListener("change", render);
    render();
  };

  const updateAuthUI = (session: Session | null) => {
    authButtons.forEach((button) => {
      button.hidden = Boolean(session);
    });
    signOutButton.hidden = !session;
    tournamentsLink.hidden = !session;

    if (!session) {
      if (tournamentsRoot) {
        tournamentsRoot.innerHTML = "";
        const message = document.createElement("div");
        message.className = "tournaments-login-required";
        const title = document.createElement("h2");
        title.textContent = isEnglish ? "Sign in to view tournaments" : "Connecte-toi pour voir les tournois";
        const description = document.createElement("p");
        description.textContent = isEnglish
          ? "The tournament list is reserved for signed-in DCO members."
          : "La liste des tournois est réservée aux membres connectés à DCO.";
        message.append(title, description);
        tournamentsRoot.append(message);
      }
      return;
    }

    const user = session.user;
    const displayName =
      user.user_metadata?.full_name ??
      user.user_metadata?.name ??
      user.user_metadata?.user_name ??
      (isEnglish ? "your Discord account" : "ton compte Discord");

    showStatus(
      isEnglish
        ? `Signed in as ${String(displayName)}.`
        : `Connecté en tant que ${String(displayName)}.`,
    );

    if (tournamentsRoot && tournamentsRoot.dataset.loaded !== "true") {
      tournamentsRoot.dataset.loaded = "true";
      void loadTournaments();
    }
  };

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      showStatus(error.message);
      return;
    }
    updateAuthUI(data.session);
  });

  supabase.auth.onAuthStateChange((event, session) => {
    updateAuthUI(session);
    if (event === "SIGNED_IN" && session) {
      window.setTimeout(() => {
        void joinDcoServer(session);
      }, 0);
    }
    if (event === "SIGNED_OUT" && tournamentsRoot) {
      tournamentsRoot.dataset.loaded = "false";
    }
  });

  authButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      showStatus(
        isEnglish
          ? "Redirecting to Discord…"
          : "Redirection vers Discord…",
      );

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "discord",
        options: {
          scopes: "identify email guilds.join",
          redirectTo: window.location.origin + window.location.pathname,
        },
      });

      if (error) {
        showStatus(error.message);
        button.disabled = false;
      }
    });
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    const { error } = await supabase.auth.signOut();
    signOutButton.disabled = false;

    if (error) {
      showStatus(error.message);
      return;
    }

    showStatus(isEnglish ? "You have been signed out." : "Tu as été déconnecté.");
    if (isTournamentsPage) window.location.reload();
  });
}

window.lucide?.createIcons();

export {};
