const { clearSessionCookie } = require("../_lib/session");

module.exports = function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  clearSessionCookie(res);
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ success: true });
};
