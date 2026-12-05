import { createClient } from "npm:@supabase/supabase-js@2.120.0";

function getDefaultKey(keysJson: string | undefined) {
  if (!keysJson) return undefined;
  const keys: unknown = JSON.parse(keysJson);
  if (typeof keys !== "object" || keys === null || Array.isArray(keys)) return undefined;
  const defaultKey = (keys as Record<string, unknown>).default;
  return typeof defaultKey === "string" ? defaultKey : undefined;
}

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  ?? getDefaultKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"));
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  ?? getDefaultKey(Deno.env.get("SUPABASE_SECRET_KEYS"));

if (!supabaseUrl || !anonKey || !serviceRoleKey) {
  throw new Error("Supabase URL, anon key, and service role key are required.");
}

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const allowedOrigins = new Set([
  "https://teamsweetscentadmin.github.io",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
]);

function corsHeaders(request: Request) {
  const origin = request.headers.get("Origin");
  return {
    ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function jsonResponse(request: Request, payload: Record<string, string>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(request),
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(request) });
  }
  if (request.method !== "POST") {
    return jsonResponse(request, { error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return jsonResponse(request, { error: "Authentication required." }, 401);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !user) {
    return jsonResponse(request, { error: "Authentication required." }, 401);
  }

  const { data: requester, error: requesterError } = await adminClient
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (requesterError) {
    console.error("Could not verify password-reset requester.", requesterError);
    return jsonResponse(request, { error: "Could not verify administrator permissions." }, 500);
  }
  if (requester?.role !== "super_admin") {
    return jsonResponse(request, { error: "Only a superadmin can reset team passwords." }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { error: "A valid JSON request is required." }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse(request, { error: "A valid JSON request is required." }, 400);
  }

  const payload = body as Record<string, unknown>;
  const gameUsername = typeof payload.game_username === "string" ? payload.game_username.trim() : "";
  const newPassword = typeof payload.new_password === "string" ? payload.new_password : "";
  if (!/^[A-Za-z0-9_.-]{2,32}$/.test(gameUsername)) {
    return jsonResponse(request, { error: "Select a valid team member." }, 400);
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    return jsonResponse(request, { error: "The new password must be between 6 and 128 characters." }, 400);
  }

  const { data: member, error: memberError } = await adminClient
    .from("admin_users")
    .select("user_id")
    .eq("game_username", gameUsername)
    .maybeSingle();
  if (memberError) {
    console.error("Could not find the team account for password reset.", memberError);
    return jsonResponse(request, { error: "Could not find that team account." }, 500);
  }
  if (!member) {
    return jsonResponse(request, { error: "Could not find that team account." }, 404);
  }

  const { error: resetError } = await adminClient.auth.admin.updateUserById(member.user_id, {
    password: newPassword,
  });
  if (resetError) {
    console.error("Supabase rejected the team password reset.", resetError);
    return jsonResponse(request, { error: "Password reset failed. Check the password and try again." }, 400);
  }

  return jsonResponse(request, { success: "Password updated." });
});
