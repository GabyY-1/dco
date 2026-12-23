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
      ? "Discord sign-in is not connected yet. It will handle both login and account creation."
      : "La connexion Discord n'est pas encore configurée. Elle permettra la connexion et la création de compte.";
    authStatus.hidden = false;
  });
});

window.lucide?.createIcons();

export {};
