const {
  STATE_COOKIE,
  parseCookies,
  createSession,
  setSessionCookie,
  clearStateCookie
} = require("../../_lib/session");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Méthode non autorisée.");
  }

  const { code, state, error } = req.query || {};
  const cookies = parseCookies(req);
  const savedState = cookies[STATE_COOKIE];

  clearStateCookie(res);
  res.setHeader("Cache-Control", "no-store");

  if (error) {
    return res.status(401).send("La connexion Discord a été annulée ou refusée.");
  }

  if (
    typeof code !== "string" ||
    typeof state !== "string" ||
    !savedState ||
    state !== savedState
  ) {
    return res.status(400).send("La vérification de sécurité OAuth a échoué. Recommence la connexion.");
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri = process.env.DISCORD_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return res.status(500).send("La configuration OAuth Discord est incomplète.");
  }

  try {
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri
      })
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("Échec de l'échange du code OAuth Discord.");
      return res.status(401).send("Discord n'a pas validé la connexion. Réessaie.");
    }

    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`
      }
    });

    const discordUser = await userResponse.json();

    if (!userResponse.ok || !discordUser.id || !discordUser.username) {
      console.error("Impossible de récupérer le profil Discord.");
      return res.status(401).send("Impossible de récupérer ton profil Discord.");
    }

    const user = {
      id: discordUser.id,
      username: discordUser.username,
      globalName: discordUser.global_name || discordUser.username,
      avatar: discordUser.avatar || null
    };

    setSessionCookie(res, createSession(user));
    return res.redirect(303, "/");
  } catch (error) {
    console.error("Erreur pendant le retour OAuth Discord :", error);
    return res.status(500).send("Une erreur est survenue pendant la connexion Discord.");
  }
};
