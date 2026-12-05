import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { isAdminRequest } from "../middlewares/requireAdmin.js";

const router: IRouter = Router();

/**
 * Tells the SPA whether the current session may see the editorial area.
 *
 * The answer is computed server-side with the same rules as `requireAdmin`
 * (`ADMIN_USER_IDS` or an admin role claim). The SPA must never infer admin
 * access from "signed in" alone: a normal account is authenticated but not an
 * administrator.
 */
router.get("/auth/admin", (req, res): void => {
  let authenticated = false;
  try {
    authenticated = Boolean(getAuth(req).userId);
  } catch {
    authenticated = false;
  }

  res.json({
    admin: isAdminRequest(req),
    authenticated,
    clerkConfigured: Boolean(process.env.CLERK_SECRET_KEY),
  });
});

export default router;
