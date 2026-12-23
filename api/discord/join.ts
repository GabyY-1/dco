import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: Record<string, unknown>) => void;
}

const DCO_GUILD_ID = "1583405385086275657";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const authorization = req.headers.authorization;
  const accessToken = typeof authorization === "string" && authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!supabaseUrl || !supabaseKey || !botToken) {
    return res.status(500).json({ error: "La configuration serveur est incomplète." });
  }

  if (!accessToken) {
    return res.status(401).json({ error: "Session DCO manquante ou invalide." });
  }

  let body: { providerToken?: unknown };
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body as { providerToken?: unknown };
  } catch {
    return res.status(400).json({ error: "Requête invalide." });
  }

  const providerToken = typeof body?.providerToken === "string" ? body.providerToken : "";
  if (!providerToken) {
    return res.status(400).json({ error: "Autorisation Discord manquante. Reconnecte-toi avec Discord." });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return res.status(401).json({ error: "Session DCO invalide." });
  }

  const discordIdentity = userData.user.identities?.find((identity) => identity.provider === "discord");
  const identityData = discordIdentity?.identity_data as Record<string, unknown> | undefined;
  const linkedDiscordId = identityData?.sub ?? identityData?.provider_id;

  if (typeof linkedDiscordId !== "string") {
    return res.status(403).json({ error: "Aucun compte Discord lié à ce compte DCO." });
  }

  try {
    const discordUserResponse = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${providerToken}` },
    });

    if (!discordUserResponse.ok) {
      return res.status(401).json({ error: "Autorisation Discord expirée. Reconnecte-toi." });
    }

    const discordUser = await discordUserResponse.json() as { id?: string };
    if (!discordUser.id || discordUser.id !== linkedDiscordId) {
      return res.status(403).json({ error: "Le compte Discord ne correspond pas au compte DCO." });
    }

    const joinResponse = await fetch(
      `https://discord.com/api/v10/guilds/${DCO_GUILD_ID}/members/${discordUser.id}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ access_token: providerToken }),
      },
    );

    if (joinResponse.status === 201) {
      return res.status(200).json({ joined: true });
    }

    if (joinResponse.status === 204) {
      return res.status(200).json({ alreadyMember: true });
    }

    if (joinResponse.status === 401 || joinResponse.status === 403) {
      return res.status(502).json({ error: "Le bot DCO n'a pas les accès nécessaires pour ajouter ce membre." });
    }

    if (joinResponse.status === 404) {
      return res.status(502).json({ error: "Le serveur DCO ou le bot est introuvable." });
    }

    return res.status(502).json({ error: "Discord n'a pas accepté l'ajout au serveur." });
  } catch {
    return res.status(502).json({ error: "Impossible de contacter Discord pour le moment." });
  }
}
