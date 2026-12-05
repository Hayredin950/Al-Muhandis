import { useQuery } from "@tanstack/react-query";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface AdminStatus {
  admin: boolean;
  authenticated: boolean;
  clerkConfigured: boolean;
}

/**
 * Server-authoritative admin flag. "Signed in" is not "admin": a normal
 * account must not see the editorial entry point, and the API still rejects
 * every admin mutation with 403.
 */
export function useAdminStatus() {
  return useQuery<AdminStatus>({
    queryKey: ["admin-status"],
    queryFn: async () => {
      const response = await fetch(`${basePath}/api/auth/admin`, {
        credentials: "include",
      });
      if (
        response.status === 401 ||
        response.status === 403 ||
        response.status === 503
      ) {
        return {
          admin: false,
          authenticated: false,
          clerkConfigured: false,
        };
      }
      if (!response.ok) {
        throw new Error(`Admin status check failed (${response.status})`);
      }
      return (await response.json()) as AdminStatus;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
