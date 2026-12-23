import { createClient, type Session } from "@supabase/supabase-js";

interface LucideApi {
  createIcons: () => void;
}

declare global {
  interface Window {
    lucide?: LucideApi;
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

document.querySelectorAll<HTMLElement>(".current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const authStatus = document.querySelector<HTMLElement>(".auth-status");
const headerActions = document.querySelector<HTMLElement>(".header-actions");
const authButtons = document.querySelectorAll<HTMLButtonElement>("[data-auth-action]");

if (!supabaseUrl || !supabasePublishableKey) {
  if (authStatus) {
    authStatus.textContent = document.documentElement.lang === "en"
      ? "Sign-in is temporarily unavailable. Supabase configuration is missing."
      : "La connexion est momentanément indisponible. La configuration Supabase est manquante.";
  }
  authButtons.forEach((button) => {
    button.disabled = true;
  });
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
  signOutButton.textContent = document.documentElement.lang === "en" ? "Log out" : "Déconnexion";
  signOutButton.hidden = true;
  headerActions?.insertBefore(signOutButton, headerActions.querySelector(".language-switch") ?? null);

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
          document.documentElement.lang === "en"
            ? `Discord server join failed: ${result.error ?? "please try again later"}`
            : `Impossible de rejoindre le serveur Discord : ${result.error ?? "réessaie plus tard"}`,
        );
        return;
      }

      if (result.joined) {
        showStatus(document.documentElement.lang === "en"
          ? "Your Discord account has joined the DCO server."
          : "Ton compte Discord a rejoint le serveur DCO.");
      } else if (result.alreadyMember) {
        showStatus(document.documentElement.lang === "en"
          ? "You are already a member of the DCO server."
          : "Tu fais déjà partie du serveur DCO.");
      }
    } catch {
      joinedUsers.delete(session.user.id);
      showStatus(document.documentElement.lang === "en"
        ? "Unable to contact the DCO server. Please try again later."
        : "Impossible de contacter le serveur DCO. Réessaie plus tard.");
    }
  };

  const updateAuthUI = (session: Session | null) => {
    authButtons.forEach((button) => {
      button.hidden = Boolean(session);
    });
    signOutButton.hidden = !session;

    if (!session) return;

    const user = session.user;
    const displayName =
      user.user_metadata?.full_name ??
      user.user_metadata?.name ??
      user.user_metadata?.user_name ??
      (document.documentElement.lang === "en" ? "your Discord account" : "ton compte Discord");

    showStatus(
      document.documentElement.lang === "en"
        ? `Signed in as ${String(displayName)}.`
        : `Connecté en tant que ${String(displayName)}.`,
    );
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
  });

  authButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      showStatus(
        document.documentElement.lang === "en"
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

    showStatus(
      document.documentElement.lang === "en"
        ? "You have been signed out."
        : "Tu as été déconnecté.",
    );
  });
}

window.lucide?.createIcons();

export {};
