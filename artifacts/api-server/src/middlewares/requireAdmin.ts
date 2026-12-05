import type { NextFunction, Request, Response } from "express";
import { getAuth } from "@clerk/express";

/**
 * Admin authorisation for editorial mutations.
 *
 * The public SPA hides the admin route when the visitor is not signed in, but
 * that is only a usability affordance. Every mutation must also be rejected by
 * the API, otherwise anyone who knows the endpoint can edit the collections.
 *
 * A user is an admin when either:
 *  - their Clerk user id is listed in ADMIN_USER_IDS (comma separated), or
 *  - their Clerk session/public metadata contains an admin role.
 *
 * When Clerk is not configured there is no trustworthy identity, so admin
 * operations are disabled rather than left open.
 */
const ADMIN_ROLES = new Set(["admin", "owner", "org:admin", "superadmin"]);

function adminUserIds(): Set<string> {
  return new Set(
    (process.env.ADMIN_USER_IDS ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

type Claims = {
  metadata?: { role?: unknown };
  publicMetadata?: { role?: unknown };
  role?: unknown;
  org_role?: unknown;
};

export function isAdminRequest(req: Request): boolean {
  if (!process.env.CLERK_SECRET_KEY) return false;

  let userId: string | null = null;
  let claims: Claims | undefined;
  try {
    const auth = getAuth(req);
    userId = auth.userId ?? null;
    claims = auth.sessionClaims as Claims | undefined;
  } catch {
    return false;
  }
  if (!userId) return false;

  if (adminUserIds().has(userId)) return true;

  const candidates = [
    claims?.metadata?.role,
    claims?.publicMetadata?.role,
    claims?.role,
    claims?.org_role,
  ];
  return candidates.some(
    (role) => typeof role === "string" && ADMIN_ROLES.has(role.toLowerCase()),
  );
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!process.env.CLERK_SECRET_KEY) {
    res.status(503).json({
      error:
        "Admin actions are disabled because authentication is not configured on this deployment.",
      code: "admin_unavailable",
    });
    return;
  }

  if (!isAdminRequest(req)) {
    res.status(403).json({
      error:
        "Admin access required. Sign in with an administrator account to edit collections.",
      code: "admin_required",
    });
    return;
  }

  next();
}
