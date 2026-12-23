interface LucideApi {
  createIcons: () => void;
}

declare global {
  interface Window {
    lucide?: LucideApi;
  }
}

const renderLucideIcons = () => {
  window.lucide?.createIcons();
};

document.querySelectorAll<HTMLElement>(".current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderLucideIcons, { once: true });
} else {
  renderLucideIcons();
}

window.addEventListener("load", renderLucideIcons, { once: true });

export {};
