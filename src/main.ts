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

  supabase.auth.onAuthStateChange((_event, session) => {
    updateAuthUI(session);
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
