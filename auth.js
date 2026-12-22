async function updateAuthenticationControls() {
  const controls = document.getElementById("navbar-actions");

  if (!controls) {
    return;
  }

  try {
    const response = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      return;
    }

    const data = await response.json();

    if (!data.authenticated || !data.user) {
      return;
    }

    const profile = document.createElement("span");
    profile.className = "profile-indicator";
    profile.title = `Connecté en tant que ${data.user.globalName || data.user.username}`;
    profile.setAttribute(
      "aria-label",
      `Profil de ${data.user.globalName || data.user.username}`
    );

    const icon = document.createElement("img");
    icon.src = "/assets/profile.svg";
    icon.alt = "";

    profile.appendChild(icon);
    controls.replaceChildren(profile);
  } catch (error) {
    console.error("Impossible de vérifier la session DCO :", error);
  }
}

updateAuthenticationControls();
