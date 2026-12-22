const crypto = require("node:crypto");

const SESSION_COOKIE = "dco_session";
const STATE_COOKIE = "dco_oauth_state";
const SESSION_DURATION = 7 * 24 * 60 * 60;

function getSecret() {
  const secret = process.env.DISCORD_CLIENT_SECRET;

  if (!secret) {
    throw new Error("La variable DISCORD_CLIENT_SECRET est manquante.");
  }

  return crypto.createHash("sha256").update(`dco-session:${secret}`).digest();
}

function parseCookies(req) {
  const header = req.headers.cookie || "";

  return Object.fromEntries(
    header.split(";").map((part) => {
      const separator = part.indexOf("=");

      if (separator < 0) {
        return ["", ""];
      }

      const name = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();

      try {
        return [name, decodeURIComponent(value)];
      } catch {
        return [name, ""];
      }
    }).filter(([name]) => name)
  );
}

function sign(value) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function createSession(user) {
  const payload = Buffer.from(JSON.stringify({
    user,
    exp: Math.floor(Date.now() / 1000) + SESSION_DURATION
  })).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

function readSession(token) {
  if (!token || typeof token !== "string") {
    return null;
  }

  const [payload, signature] = token.split(".");

  if (!payload || !signature) {
    return null;
  }

  const expected = sign(payload);
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

    if (!session.exp || session.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function cookieOptions(maxAge) {
  return [
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Max-Age=${maxAge}`
  ].join("; ");
}

function appendCookie(res, cookie) {
  const current = res.getHeader("Set-Cookie");
  const cookies = current
    ? (Array.isArray(current) ? current : [current])
    : [];

  res.setHeader("Set-Cookie", [...cookies, cookie]);
}

function setSessionCookie(res, token) {
  appendCookie(
    res,
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${cookieOptions(SESSION_DURATION)}`
  );
}

function clearSessionCookie(res) {
  appendCookie(res, `${SESSION_COOKIE}=; ${cookieOptions(0)}`);
}

function setStateCookie(res, state) {
  appendCookie(
    res,
    `${STATE_COOKIE}=${encodeURIComponent(state)}; ${cookieOptions(600)}`
  );
}

function clearStateCookie(res) {
  appendCookie(res, `${STATE_COOKIE}=; ${cookieOptions(0)}`);
}

module.exports = {
  SESSION_COOKIE,
  STATE_COOKIE,
  parseCookies,
  createSession,
  readSession,
  setSessionCookie,
  clearSessionCookie,
  setStateCookie,
  clearStateCookie
};
