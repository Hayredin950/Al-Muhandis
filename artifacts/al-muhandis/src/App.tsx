import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Switch, Route, Router as WouterRouter, Redirect, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { Layout } from "@/components/layout";
import { AudioPlayerProvider } from "@/contexts/audio-player";
import { AudioPlayer } from "@/components/audio-player";
import {
  ClerkProvider,
  Show,
  SignIn,
  SignUp,
  clerkEnabled,
  useClerk,
} from "@/lib/auth";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { dark } from "@clerk/themes";
const Home = lazy(() => import("@/pages/home"));
const Quran = lazy(() => import("@/pages/quran"));
const SurahPage = lazy(() => import("@/pages/surah"));
const HadithPage = lazy(() => import("@/pages/hadith"));
const HadithCollection = lazy(() => import("@/pages/hadith-collection"));
const HadithChapter = lazy(() => import("@/pages/hadith-chapter"));
const HadithDetail = lazy(() => import("@/pages/hadith-detail"));
const SearchPage = lazy(() => import("@/pages/search"));
const BookmarksPage = lazy(() => import("@/pages/bookmarks"));
const SettingsPage = lazy(() => import("@/pages/settings"));
const TopicsPage = lazy(() => import("@/pages/topics"));
const AskScholar = lazy(() => import("@/pages/ask-scholar"));
const MushafPage = lazy(() => import("@/pages/mushaf"));
const HifzPage = lazy(() => import("@/pages/hifz"));
const KhatmahPage = lazy(() => import("@/pages/khatmah"));
const AnalyticsPage = lazy(() => import("@/pages/analytics"));
const HadithGradePage = lazy(() => import("@/pages/hadith-grade"));
const TopicDetailPage = lazy(() => import("@/pages/topic-detail"));
const HadithFlashcards = lazy(() => import("@/pages/hadith-flashcards"));
const WeakHadithsPage = lazy(() => import("@/pages/weak-hadiths"));
const HadithJournalPage = lazy(() => import("@/pages/hadith-journal"));
const CollectionsPage = lazy(() => import("@/pages/collections"));
const CollectionDetailPage = lazy(() => import("@/pages/collection-detail"));
const AdminCollectionsPage = lazy(() => import("@/pages/admin-collections"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const SourcesPage = lazy(() => import("@/pages/sources"));
const HadeethEncPage = lazy(() => import("@/pages/hadeethenc"));
const HadeethEncCategoryPage = lazy(() => import("@/pages/hadeethenc-category"));
const NotFound = lazy(() => import("@/pages/not-found"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL || undefined;
const configuredClerkKey =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const clerkPubKey =
  publishableKeyFromHost(window.location.hostname, configuredClerkKey) ||
  configuredClerkKey;

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

/**
 * Clerk's prebuilt components ship their own light/dark styling. We pass a
 * theme that follows the app's active theme instead of always forcing dark,
 * otherwise the sign-in popover stays white while the app is dark (and the
 * reverse in light mode). The logo is our own mark, not the old placeholder.
 */
function buildClerkAppearance(isDark: boolean) {
  const fg = isDark ? "#f8fafc" : "#0f172a";
  const muted = isDark ? "#94a3b8" : "#64748b";
  const bg = isDark ? "#0f1117" : "#ffffff";
  const panel = isDark ? "#1a2130" : "#f8fafc";
  const input = isDark ? "#1e2330" : "#ffffff";
  const border = isDark ? "#2d3748" : "#e2e8f0";

  return {
    ...(isDark ? { baseTheme: dark } : {}),
    cssLayerName: "clerk" as const,
    options: {
      logoPlacement: "inside" as const,
      logoLinkUrl: basePath || "/",
      logoImageUrl: `${window.location.origin}${basePath}/brand/logo-mark.png`,
    },
    variables: {
      colorPrimary: "#d97706",
      colorForeground: fg,
      colorMutedForeground: muted,
      colorDanger: "#ef4444",
      colorBackground: bg,
      colorInput: input,
      colorInputForeground: fg,
      colorNeutral: border,
      fontFamily: "Inter, sans-serif",
      borderRadius: "0.75rem",
    },
    elements: {
      rootBox: "w-full flex justify-center",
      cardBox: isDark
        ? "bg-[#0f1117] border border-[#1e2330] rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl"
        : "bg-white border border-slate-200 rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl",
      card: "!shadow-none !border-0 !bg-transparent !rounded-none",
      footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
      headerTitle: isDark ? "text-white font-bold text-xl" : "text-slate-900 font-bold text-xl",
      headerSubtitle: isDark ? "text-slate-400 text-sm" : "text-slate-500 text-sm",
      socialButtonsBlockButtonText: isDark ? "text-slate-200 text-sm font-medium" : "text-slate-700 text-sm font-medium",
      formFieldLabel: isDark ? "text-slate-300 text-sm font-medium" : "text-slate-700 text-sm font-medium",
      footerActionLink: "text-amber-600 hover:text-amber-500 font-medium",
      footerActionText: isDark ? "text-slate-400 text-sm" : "text-slate-500 text-sm",
      dividerText: isDark ? "text-slate-500 text-xs" : "text-slate-400 text-xs",
      identityPreviewEditButton: "text-amber-600",
      formFieldSuccessText: "text-emerald-500 text-xs",
      alertText: isDark ? "text-slate-200 text-sm" : "text-slate-700 text-sm",
      logoBox: "flex justify-center mb-2",
      logoImage: "h-11 w-auto rounded-xl",
      socialButtonsBlockButton: isDark
        ? "border border-[#2d3748] bg-[#1a2130] hover:bg-[#232d40] text-slate-200 rounded-xl transition-all"
        : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl transition-all",
      formButtonPrimary: "bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-xl transition-all",
      formFieldInput: isDark
        ? "bg-[#1e2330] border border-[#2d3748] text-white rounded-xl placeholder:text-slate-600 focus:border-amber-600 focus:ring-1 focus:ring-amber-600/30"
        : "bg-white border border-slate-300 text-slate-900 rounded-xl placeholder:text-slate-400 focus:border-amber-600 focus:ring-1 focus:ring-amber-600/30",
      footerAction: isDark ? "border-t border-[#1e2330]" : "border-t border-slate-200",
      dividerLine: isDark ? "bg-[#1e2330]" : "bg-slate-200",
      alert: isDark ? "border border-[#2d3748] bg-[#1a2130] rounded-xl" : "border border-slate-200 bg-slate-50 rounded-xl",
      otpCodeFieldInput: isDark
        ? "bg-[#1e2330] border border-[#2d3748] text-white rounded-xl"
        : "bg-white border border-slate-300 text-slate-900 rounded-xl",
      formFieldRow: "space-y-1.5",
      main: "px-6 py-4",
      // Clerk renders a "Secured by Clerk" badge (plus help/terms/privacy) in
      // the card footer. The product is Al-Muhandis; keep the sign-up action
      // but remove the provider branding entirely.
      footerPages: "hidden",
      footerPagesLink: "hidden",
      // Clerk injects "Secured by Clerk" into the user popover too; keep that
      // footer out of the UI.
      userButtonPopoverFooter: "hidden",
      userButtonPopoverActionButtonText: isDark ? "text-slate-200" : "text-slate-700",
    },
  };
}

function useClerkAppearance() {
  const { theme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  return useMemo(() => buildClerkAppearance(isDark), [isDark]);
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useRef(
    (() => {
      const unlisten = addListener(({ user }: { user?: { id?: string } | null }) => {
        const userId = user?.id ?? null;
        if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
          void qc.invalidateQueries();
        }
        prevUserIdRef.current = userId;
      });
      return unlisten;
    }) as unknown as undefined,
  );

  return null;
}

function SignInPage() {
  const appearance = useClerkAppearance();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-4">
          <h2 className="text-xl font-bold text-foreground">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-1">Sign in to Al-Muhandis</p>
        </div>
        <SignIn
          routing="path"
          path={`${basePath}/sign-in`}
          signUpUrl={`${basePath}/sign-up`}
          appearance={appearance}
          localization={{
            signIn: {
              start: {
                title: "Sign in to Al-Muhandis",
                subtitle: "Continue to your Islamic research workspace",
              },
            },
          }}
          fallbackRedirectUrl={`${basePath}/`}
        />
      </div>
    </div>
  );
}

function SignUpPage() {
  const appearance = useClerkAppearance();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-4">
          <h2 className="text-xl font-bold text-foreground">Create account</h2>
          <p className="text-sm text-muted-foreground mt-1">Join Al-Muhandis — Islamic Intelligence Platform</p>
        </div>
        <SignUp
          routing="path"
          path={`${basePath}/sign-up`}
          signInUrl={`${basePath}/sign-in`}
          appearance={appearance}
          localization={{
            signUp: {
              start: {
                title: "Create your Al-Muhandis account",
                subtitle: "Quran, hadith, and research tools in one place",
              },
            },
          }}
          fallbackRedirectUrl={`${basePath}/`}
        />
      </div>
    </div>
  );
}

function AdminBlocked() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10">
        <span className="text-2xl text-amber-500">🔒</span>
      </div>
      <h1 className="text-xl font-bold text-foreground">Administrator access required</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        This editorial area is private. Sign in with an administrator account to
        manage collections. Publishing collections, media metadata, and
        visibility is restricted server-side as well, so the page cannot be
        opened by guessing the URL.
      </p>
      {!clerkEnabled && (
        <p className="mt-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          Authentication is not configured for this deployment, so admin actions
          are disabled.
        </p>
      )}
      <Link
        href="/"
        className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        Back to Al-Muhandis
      </Link>
    </div>
  );
}

function AdminGate({ children }: { children: React.ReactNode }) {
  // Being signed in is not the same as being an administrator. Ask the API,
  // which enforces the role, before rendering the editor. This also covers a
  // signed-in visitor who manually types the URL.
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`${basePath}/api/collections`)
      .then((response) => {
        if (!cancelled) setAllowed(response.ok);
      })
      .catch(() => {
        if (!cancelled) setAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Show when="signed-in">
        {allowed === true ? (
          children
        ) : allowed === false ? (
          <Layout>
            <AdminBlocked />
          </Layout>
        ) : (
          <Layout>
            <div className="flex min-h-[60vh] items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-500" />
                <p className="text-xs text-muted-foreground">Checking administrator access…</p>
              </div>
            </div>
          </Layout>
        )}
      </Show>
      <Show when="signed-out">
        <Layout>
          <AdminBlocked />
        </Layout>
      </Show>
    </>
  );
}

function ThemedClerkProvider({
  children,
  publishableKey,
  proxyUrl,
  routerPush,
  routerReplace,
}: {
  children: React.ReactNode;
  publishableKey: string;
  proxyUrl?: string;
  routerPush: (to: string) => void;
  routerReplace: (to: string) => void;
}) {
  const appearance = useClerkAppearance();
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      proxyUrl={proxyUrl}
      appearance={appearance}
      routerPush={routerPush}
      routerReplace={routerReplace}
    >
      {children}
    </ClerkProvider>
  );
}

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-500" />
        <p className="text-xs text-muted-foreground">Loading…</p>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />
      <Route path="/" component={() => (
        <Layout>
          <AudioPlayerProvider>
            <Home />
            <AudioPlayer />
          </AudioPlayerProvider>
        </Layout>
      )} />
      <Route path="/quran" component={() => <Layout><AudioPlayerProvider><Quran /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/quran/:surahId" component={() => <Layout><AudioPlayerProvider><SurahPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith" component={() => <Layout><AudioPlayerProvider><HadithPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadeethenc" component={() => <Layout><HadeethEncPage /></Layout>} />
      <Route path="/hadeethenc/:categoryId" component={() => <Layout><HadeethEncCategoryPage /></Layout>} />
      <Route path="/hadith/grade/:grade" component={() => <Layout><AudioPlayerProvider><HadithGradePage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/flashcards" component={() => <Layout><HadithFlashcards /></Layout>} />
      <Route path="/hadith/weak" component={() => <Layout><WeakHadithsPage /></Layout>} />
      <Route path="/journal" component={() => <Layout><HadithJournalPage /></Layout>} />
      <Route path="/hadith/:collectionId" component={() => <Layout><AudioPlayerProvider><HadithCollection /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/:collectionId/chapter/:chapterId" component={() => <Layout><AudioPlayerProvider><HadithChapter /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/:collectionId/:hadithId" component={() => <Layout><AudioPlayerProvider><HadithDetail /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/search" component={() => <Layout><SearchPage /></Layout>} />
      <Route path="/bookmarks" component={() => <Layout><BookmarksPage /></Layout>} />
      <Route path="/topics/:topicId" component={() => <Layout><TopicDetailPage /></Layout>} />
      <Route path="/topics" component={() => <Layout><TopicsPage /></Layout>} />
      <Route path="/settings" component={() => <Layout><AudioPlayerProvider><SettingsPage /></AudioPlayerProvider></Layout>} />
      <Route path="/sources" component={() => <Layout><SourcesPage /></Layout>} />
      <Route path="/ask-scholar" component={() => <Layout><AskScholar /></Layout>} />
      <Route path="/mushaf" component={() => <Layout><AudioPlayerProvider><MushafPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hifz" component={() => <Layout><HifzPage /></Layout>} />
      <Route path="/hifz/:surahNumber" component={() => <Layout><HifzPage /></Layout>} />
      <Route path="/khatmah" component={() => <Layout><KhatmahPage /></Layout>} />
      <Route path="/analytics" component={() => <Layout><AnalyticsPage /></Layout>} />
      <Route path="/collections" component={() => <Layout><CollectionsPage /></Layout>} />
      <Route path="/collections/:id" component={() => <Layout><CollectionDetailPage /></Layout>} />
      <Route path="/admin/collections" component={() => (<AdminGate><Layout><AdminCollectionsPage /></Layout></AdminGate>)} />
      <Route path="/profile" component={() => <Layout><ProfilePage /></Layout>} />
      <Route component={() => <Layout><NotFound /></Layout>} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="al-muhandis-theme">
      <QueryClientProvider client={queryClient}>
        <ThemedClerkProvider
          publishableKey={clerkPubKey ?? ""}
          proxyUrl={clerkProxyUrl}
          routerPush={(to: string) => {
            window.history.pushState({}, "", to);
            window.dispatchEvent(new PopStateEvent("popstate"));
          }}
          routerReplace={(to: string) => {
            window.history.replaceState({}, "", to);
            window.dispatchEvent(new PopStateEvent("popstate"));
          }}
        >
          <ClerkQueryClientCacheInvalidator />
          <TooltipProvider>
            <WouterRouter base={basePath}>
              <Router />
            </WouterRouter>
          </TooltipProvider>
          <Toaster />
        </ThemedClerkProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
