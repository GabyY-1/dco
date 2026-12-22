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

    const username = data.user.globalName || data.user.username;
    const profile = document.createElement("a");
    profile.className = "profile-indicator";
    profile.href = "/profil";
    profile.title = `Profil de ${username}`;
    profile.setAttribute("aria-label", `Profil de ${username}`);

    const avatar = document.createElement("img");
    avatar.alt = "";
    avatar.referrerPolicy = "no-referrer";

    if (data.user.avatar && data.user.id) {
      const format = data.user.avatar.startsWith("a_") ? "gif" : "png";
      avatar.src = `https://cdn.discordapp.com/avatars/${encodeURIComponent(data.user.id)}/${encodeURIComponent(data.user.avatar)}.${format}?size=128`;
    } else if (data.user.id) {
      const defaultAvatar = Number((BigInt(data.user.id) >> 22n) % 6n);
      avatar.src = `https://cdn.discordapp.com/embed/avatars/${defaultAvatar}.png`;
    } else {
      avatar.src = "/assets/profile.svg";
    }

    avatar.addEventListener("error", () => {
      avatar.src = "/assets/profile.svg";
    }, { once: true });

    profile.appendChild(avatar);
    controls.replaceChildren(profile);
  } catch (error) {
    console.error("Impossible de vérifier la session DCO :", error);
  }
}

updateAuthenticationControls();
