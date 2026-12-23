interface LucideApi {
  createIcons: () => void;
}

declare global {
  interface Window {
    lucide?: LucideApi;
  }
}

document.querySelectorAll<HTMLElement>(".current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const authStatus = document.querySelector<HTMLElement>(".auth-status");

document.querySelectorAll<HTMLButtonElement>("[data-auth-action]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!authStatus) return;

    const isSignup = button.dataset.authAction === "signup";
    const isEnglish = document.documentElement.lang === "en";

    authStatus.textContent = isEnglish
      ? isSignup
        ? "Discord sign-up is not connected yet. Account creation will use your Discord account."
        : "Discord login is not connected yet. You will be able to sign in with your Discord account."
      : isSignup
        ? "L'inscription Discord n'est pas encore configurée. La création du compte se fera avec Discord."
        : "La connexion Discord n'est pas encore configurée. Tu pourras te connecter avec ton compte Discord.";
    authStatus.hidden = false;
  });
});

window.lucide?.createIcons();

export {};
