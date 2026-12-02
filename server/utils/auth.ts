import type { User } from "@supabase/supabase-js";
import type { VercelRequest } from "@vercel/node";
import { supabaseAdmin } from "./supabase.js";

type AuthFailure = {
  ok: false;
  error: string;
  status: number;
};

type AuthSuccess = {
  ok: true;
  accessToken: string;
  user: User;
};

type AuthResult = AuthFailure | AuthSuccess;

function getBearerToken(req: VercelRequest): string | null {
  const header = req.headers.authorization;
  if (!header || Array.isArray(header)) {
    return null;
  }

  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function getOptionalUser(req: VercelRequest): Promise<User | null> {
  const accessToken = getBearerToken(req);
  if (!accessToken) {
    return null;
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
    if (error || !data.user) {
      return null;
    }

    return data.user;
  } catch {
    return null;
  }
}

export async function requireUser(req: VercelRequest): Promise<AuthResult> {
  const accessToken = getBearerToken(req);
  if (!accessToken) {
    return {
      ok: false,
      error: "Missing bearer token",
      status: 401,
    };
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
    if (error || !data.user) {
      return {
        ok: false,
        error: "Invalid or expired session",
        status: 401,
      };
    }

    return {
      ok: true,
      accessToken,
      user: data.user,
    };
  } catch (error) {
    console.error(
      "[AUTH] Failed to verify user session:",
      error instanceof Error ? error.message : error,
    );
    return {
      ok: false,
      error: "Failed to verify session",
      status: 500,
    };
  }
}

export async function requireAdmin(req: VercelRequest): Promise<AuthResult> {
  const userResult = await requireUser(req);
  if (!userResult.ok) {
    return userResult;
  }

  try {
    const { data: role, error } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userResult.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: "Failed to verify admin access",
        status: 500,
      };
    }

    if (!role) {
      return {
        ok: false,
        error: "Admin access required",
        status: 403,
      };
    }

    return userResult;
  } catch (error) {
    console.error(
      "[AUTH] Failed to verify admin access:",
      error instanceof Error ? error.message : error,
    );
    return {
      ok: false,
      error: "Failed to verify admin access",
      status: 500,
    };
  }
}
