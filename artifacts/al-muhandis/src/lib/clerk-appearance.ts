import { useMemo } from "react";
import { dark } from "@clerk/themes";
import { useTheme } from "@/components/theme-provider";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Clerk appearance for Al-Muhandis.
 *
 * Deliberately limited to colours, typography and branding. Clerk's own card
 * spacing and sizing are already correct; forcing `cardBox`/`main`/`footer`
 * classes here previously squeezed the Account dialog and made it look broken.
 *
 * `colorNeutral` is intentionally not set: Clerk's dark base theme uses a light
 * neutral for icons, hover states and secondary controls. Overriding it with a
 * dark border colour made the user popover ("Manage account", "Sign out") fade
 * into the background.
 */
export function buildClerkAppearance(isDark: boolean) {
  const foreground = isDark ? "hsl(45 30% 92%)" : "hsl(220 10% 15%)";
  const mutedForeground = isDark ? "hsl(220 12% 68%)" : "hsl(220 10% 40%)";
  const background = isDark ? "hsl(220 25% 10%)" : "hsl(40 30% 99%)";
  const input = isDark ? "hsl(220 20% 13%)" : "hsl(0 0% 100%)";
  const primary = isDark ? "hsl(40 80% 60%)" : "hsl(160 50% 30%)";
  const primaryForeground = isDark ? "hsl(220 30% 10%)" : "hsl(0 0% 100%)";

  return {
    ...(isDark ? { baseTheme: dark } : {}),
    cssLayerName: "clerk" as const,
    options: {
      logoPlacement: "inside" as const,
      logoLinkUrl: basePath || "/",
      logoImageUrl: `${window.location.origin}${basePath}/brand/logo-mark.png`,
    },
    variables: {
      colorPrimary: primary,
      colorPrimaryForeground: primaryForeground,
      colorForeground: foreground,
      colorMutedForeground: mutedForeground,
      colorDanger: "#ef4444",
      colorBackground: background,
      colorInput: input,
      colorInputForeground: foreground,
      fontFamily: "Inter, sans-serif",
      borderRadius: "0.5rem",
    },
    elements: {
      // Branding only. Clerk's "Secured by Clerk" mark lives in a flex that
      // wraps an anchor labelled "Clerk logo"; hide that row while keeping the
      // footer action ("Don't have an account? Sign up") and the development
      // notice intact. The space inside the attribute is written as `_` so
      // Tailwind's arbitrary variant compiles it back to a space.
      footer: "[&_div:has(>a[aria-label='Clerk_logo'])]:hidden",
      footerPages: "hidden",
      footerPagesLink: "hidden",
      userButtonPopoverFooter: "!hidden",
      // The Account dialog footer holds only Clerk's provider badge and the
      // development-mode notice (sign-out lives in the UserButton popover).
      // `!hidden` is required because Clerk's own footer rule sets display:flex.
      devModeBadge: "!hidden",
      // Core 2 renders the action text directly inside the button, so the old
      // `userButtonPopoverActionButtonText` key no longer exists. Colour the
      // button itself to keep "Manage account" and "Sign out" readable.
      userButtonPopoverActionButton: isDark
        ? "text-slate-100"
        : "text-slate-800",
      logoBox: "mb-2",
      logoImage: "h-10 w-10 rounded-lg object-cover",
    },
  };
}

export type AlMuhandisClerkAppearance = ReturnType<typeof buildClerkAppearance>;

/**
 * The Account dialog (`UserProfile`) is opened by `UserButton` and needs its
 * own appearance via `userProfileProps`. Its footer contains only Clerk's
 * provider badge, never the sign-out action, so it can be hidden entirely.
 */
export function buildUserProfileAppearance(
  appearance: AlMuhandisClerkAppearance,
) {
  return {
    ...appearance,
    elements: {
      ...appearance.elements,
      // Hide the whole Account-dialog footer. It contains only Clerk's
      // "Secured by Clerk" provider mark and the development-instance notice;
      // the real account actions stay in the page columns and popover.
      footer: "!hidden",
      footerPages: "!hidden",
      footerPagesLink: "!hidden",
      devModeBadge: "!hidden",
    },
  };
}

export function useClerkAppearance(): AlMuhandisClerkAppearance {
  const { theme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return useMemo(
    () => buildClerkAppearance(isDark),
    [isDark],
  ) as AlMuhandisClerkAppearance;
}

export function useUserProfileAppearance() {
  const appearance = useClerkAppearance();
  return useMemo(() => buildUserProfileAppearance(appearance), [appearance]);
}
