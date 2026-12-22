const crypto = require("node:crypto");
const { setStateCookie } = require("../_lib/session");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Méthode non autorisée.");
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri = process.env.DISCORD_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return res.status(500).send("La configuration OAuth Discord est incomplète.");
  }

  const state = crypto.randomBytes(32).toString("hex");
  setStateCookie(res, state);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify",
    state
  });

  res.setHeader("Cache-Control", "no-store");
  return res.redirect(302, `https://discord.com/oauth2/authorize?${params.toString()}`);
};
