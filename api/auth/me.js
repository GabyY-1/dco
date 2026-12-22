const {
  SESSION_COOKIE,
  parseCookies,
  readSession
} = require("../_lib/session");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("Vary", "Cookie");

  try {
    const cookies = parseCookies(req);
    const session = readSession(cookies[SESSION_COOKIE]);

    if (!session) {
      return res.status(200).json({ authenticated: false, user: null });
    }

    return res.status(200).json({
      authenticated: true,
      user: session.user
    });
  } catch (error) {
    console.error("Erreur de lecture de la session DCO :", error);
    return res.status(200).json({ authenticated: false, user: null });
  }
};
