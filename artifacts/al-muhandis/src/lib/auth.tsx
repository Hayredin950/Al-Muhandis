import type { ComponentType, ReactNode } from "react";
import * as Clerk from "@clerk/react";

/**
 * Optional authentication adapter.
 *
 * The public demo is deployed as a static SPA without Clerk keys. Rendering the
 * real ClerkProvider with an empty key makes Clerk try to download its JS from
 * the CDN, which fails and blocks the whole app. When no publishable key is
 * configured we swap in small, honest stubs: browsing and reading work, and the
 * sign-in pages explain that authentication is not configured.
 */
const publishableKey = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) as string | undefined;

export const clerkEnabled = Boolean(publishableKey);

function AuthNotConfigured({ mode }: { mode: "sign-in" | "sign-up" }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary">
          <span className="text-xl font-bold text-primary-foreground">م</span>
        </div>
        <h1 className="text-lg font-bold text-foreground">
          {mode === "sign-in" ? "Sign in" : "Create account"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Authentication is not configured for this deployment. You can still
          read the Quran, browse hadith, and open the Sources &amp; Credits page.
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Set <code className="rounded bg-muted px-1">VITE_CLERK_PUBLISHABLE_KEY</code>{" "}
          (or <code className="rounded bg-muted px-1">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code>)
          and the API Clerk secret to enable accounts.
        </p>
        <a
          href="/"
          className="mt-5 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to Al-Muhandis
        </a>
      </div>
    </div>
  );
}

function StubProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function StubSignIn() {
  return <AuthNotConfigured mode="sign-in" />;
}

function StubSignUp() {
  return <AuthNotConfigured mode="sign-up" />;
}

function StubShow({
  when,
  children,
}: {
  when?: "signed-in" | "signed-out";
  children?: ReactNode;
}) {
  return when === "signed-out" ? <>{children}</> : null;
}

function StubUserButton() {
  return null;
}

interface StubClerk {
  addListener: (listener: (...args: any[]) => void) => () => void;
  signOut: () => Promise<void>;
  openSignIn: (options?: unknown) => void;
  openSignUp: (options?: unknown) => void;
  loaded: boolean;
}

function useStubClerk(): StubClerk {
  return {
    addListener: () => () => {},
    signOut: async () => {},
    openSignIn: () => {},
    openSignUp: () => {},
    loaded: true,
  };
}

type AnyComponent = ComponentType<any>;

export const ClerkProvider = (
  clerkEnabled ? Clerk.ClerkProvider : StubProvider
) as AnyComponent;

export const SignIn = (clerkEnabled ? Clerk.SignIn : StubSignIn) as AnyComponent;
export const SignUp = (clerkEnabled ? Clerk.SignUp : StubSignUp) as AnyComponent;
export const Show = (clerkEnabled ? Clerk.Show : StubShow) as AnyComponent;
export const UserButton = (
  clerkEnabled ? Clerk.UserButton : StubUserButton
) as AnyComponent;

export const useClerk = (
  clerkEnabled ? Clerk.useClerk : useStubClerk
) as () => StubClerk & ReturnType<typeof Clerk.useClerk>;
