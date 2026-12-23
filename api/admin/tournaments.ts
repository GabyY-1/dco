import { createClient } from "@supabase/supabase-js";

declare const process: { env: Record<string, string | undefined> };

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: Record<string, unknown>) => void;
}
interface TournamentInput {
  id?: string;
  name?: string;
  description?: string | null;
  game?: string;
  status?: "draft" | "published" | "closed";
  starts_at?: string | null;
  ends_at?: string | null;
}


function parseBody(body: unknown): TournamentInput | null {
  try {
    return (typeof body === "string" ? JSON.parse(body) : body) as TournamentInput;
  } catch {
    return null;
  }
}
function validDate(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && !Number.isNaN(Date.parse(value)));
}
function validInput(body: TournamentInput): boolean {
  return typeof body.name === "string" && body.name.trim().length > 0 && body.name.trim().length <= 120
    && typeof body.game === "string" && body.game.trim().length > 0 && body.game.trim().length <= 60
    && (body.description === null || typeof body.description === "string")
    && (body.description == null || body.description.length <= 2000)
    && ["draft", "published", "closed"].includes(String(body.status))
    && validDate(body.starts_at) && validDate(body.ends_at)
    && !(body.starts_at && body.ends_at && Date.parse(body.ends_at) < Date.parse(body.starts_at));
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method ?? "")) {
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminDiscordId = process.env.DCO_ADMIN_DISCORD_ID;
  const authorization = req.headers.authorization;
  const accessToken = typeof authorization === "string" && authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!supabaseUrl || !publishableKey || !serviceRoleKey || !adminDiscordId) {
    return res.status(500).json({ error: "Configuration serveur incomplète. Vérifie les variables Supabase de Vercel." });
  }
  if (!accessToken) return res.status(401).json({ error: "Connexion requise." });

  const authClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(accessToken);
  if (userError || !userData.user) return res.status(401).json({ error: "Session invalide." });

  const discordIdentity = userData.user.identities?.find((identity) => identity.provider === "discord");
  const identityData = discordIdentity?.identity_data as Record<string, unknown> | undefined;
  const discordId = identityData?.sub ?? identityData?.provider_id;
  if (discordId !== adminDiscordId) return res.status(403).json({ error: "Accès réservé à l'administration DCO." });

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === "GET") {
    const { data, error } = await adminClient
      .from("tournaments")
      .select("id, name, description, game, status, starts_at, ends_at, created_at")
      .order("created_at", { ascending: false });
    if (error) return res.status(500).json({ error: "Impossible de charger les tournois." });
    return res.status(200).json({ tournaments: data ?? [] });
  }

  const body = parseBody(req.body);
  if (!body) return res.status(400).json({ error: "Données invalides." });

  if (req.method === "POST" || req.method === "PATCH") {
    if (!validInput(body)) return res.status(400).json({ error: "Vérifie les champs et les dates du tournoi." });
    const values = {
      name: body.name!.trim(),
      description: body.description?.trim() || null,
      game: body.game!.trim(),
      status: body.status,
      starts_at: body.starts_at || null,
      ends_at: body.ends_at || null,
    };

    if (req.method === "POST") {
      const { data, error } = await adminClient.from("tournaments").insert(values).select("id").single();
      if (error) return res.status(500).json({ error: "La création du tournoi a échoué." });
      return res.status(201).json({ success: true, id: data.id });
    }

    if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
      return res.status(400).json({ error: "Identifiant de tournoi invalide." });
    }
    const { error } = await adminClient.from("tournaments").update(values).eq("id", body.id);
    if (error) return res.status(500).json({ error: "La modification du tournoi a échoué." });
    return res.status(200).json({ success: true });
  }

  if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
    return res.status(400).json({ error: "Identifiant de tournoi invalide." });
  }
  const { error } = await adminClient.from("tournaments").delete().eq("id", body.id);
  if (error) return res.status(500).json({ error: "La suppression du tournoi a échoué." });
  return res.status(200).json({ success: true });
}
