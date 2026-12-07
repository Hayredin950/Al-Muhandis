import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Switch, Route, Router as WouterRouter, Link, Redirect, useLocation, useParams } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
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
import { useClerkAppearance } from "@/lib/clerk-appearance";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { parseRef, refToUrl } from "@/lib/refs";
const Home = lazy(() => import("@/pages/home"));
const Quran = lazy(() => import("@/pages/quran"));
const SurahPage = lazy(() => import("@/pages/surah"));
const HadithPage = lazy(() => import("@/pages/hadith"));
const HadithCollection = lazy(() => import("@/pages/hadith-collection"));
const HadithChapter = lazy(() => import("@/pages/hadith-chapter"));
const HadithDetail = lazy(() => import("@/pages/hadith-detail"));
const HadithChains = lazy(() => import("@/pages/hadith-chains"));
const NarratorPage = lazy(() => import("@/pages/narrator"));
const PeoplePage = lazy(() => import("@/pages/people"));
const PersonPage = lazy(() => import("@/pages/person"));
const SeerahPage = lazy(() => import("@/pages/seerah"));
const IsrailiyyatPage = lazy(() => import("@/pages/israiliyyat"));
const TimelinePage = lazy(() => import("@/pages/timeline"));
const MapPage = lazy(() => import("@/pages/map"));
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

/**
 * Legacy `/surah/...` (and `/quran/2:255`) links redirect to the one canonical
 * scheme. Parsing lives in lib/refs.ts so every entry point agrees.
 */
function LegacyQuranRedirect({ surahId, ayah }: { surahId?: string; ayah?: string }) {
  const [, setLocation] = useLocation();
  useEffect(() => {
    const input = ayah ? `${surahId ?? ""}:${ayah}` : (surahId ?? "");
    const ref = parseRef(input);
    setLocation(ref ? refToUrl(ref) : "/quran", { replace: true });
  }, [surahId, ayah, setLocation]);
  return <RouteFallback />;
}

function LegacySurahRoute({ withAyah = false }: { withAyah?: boolean }) {
  const params = useParams<{ surahId?: string; ayah?: string }>();
  return <LegacyQuranRedirect surahId={params.surahId} ayah={withAyah ? params.ayah : undefined} />;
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
      <Route path="/quran/:surahId/:range/tafsir/:source" component={() => <Layout><AudioPlayerProvider><SurahPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/quran/:surahId/:range" component={() => <Layout><AudioPlayerProvider><SurahPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/quran/:surahId" component={() => <Layout><AudioPlayerProvider><SurahPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      {/* Legacy links: /surah/2, /surah/2/255, /surah/2:255, /quran/2:255 */}
      <Route path="/surah/:surahId/:ayah" component={() => <LegacySurahRoute withAyah />} />
      <Route path="/surah/:surahId" component={() => <LegacySurahRoute />} />
      <Route path="/hadith" component={() => <Layout><AudioPlayerProvider><HadithPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadeethenc" component={() => <Layout><HadeethEncPage /></Layout>} />
      <Route path="/hadeethenc/:categoryId" component={() => <Layout><HadeethEncCategoryPage /></Layout>} />
      <Route path="/hadith/grade/:grade" component={() => <Layout><AudioPlayerProvider><HadithGradePage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/flashcards" component={() => <Layout><HadithFlashcards /></Layout>} />
      <Route path="/hadith/weak" component={() => <Layout><WeakHadithsPage /></Layout>} />
      <Route path="/journal" component={() => <Layout><HadithJournalPage /></Layout>} />
      <Route path="/hadith/:collectionId" component={() => <Layout><AudioPlayerProvider><HadithCollection /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/:collectionId/chapter/:chapterId" component={() => <Layout><AudioPlayerProvider><HadithChapter /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/hadith/:collectionId/:hadithId/chains" component={() => <Layout><HadithChains /></Layout>} />
      <Route path="/hadith/:collectionId/:hadithId" component={() => <Layout><AudioPlayerProvider><HadithDetail /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      {/* Task M: one People hub. The old narrator index redirects to its tab. */}
      <Route path="/narrators" component={() => <Redirect to="/people/narrators" />} />
      <Route path="/narrators/:narratorId" component={() => <Layout><NarratorPage /></Layout>} />
      <Route path="/people" component={() => <Layout><PeoplePage /></Layout>} />
      <Route path="/people/narrators" component={() => <Layout><PeoplePage /></Layout>} />
      <Route path="/people/:key" component={() => <Layout><PersonPage /></Layout>} />
      <Route path="/seerah" component={() => <Layout><SeerahPage /></Layout>} />
      <Route path="/israiliyyat" component={() => <Layout><IsrailiyyatPage /></Layout>} />
      <Route path="/timeline" component={() => <Layout><TimelinePage /></Layout>} />
      <Route path="/map" component={() => <Layout><MapPage /></Layout>} />
      <Route path="/search" component={() => <Layout><SearchPage /></Layout>} />
      <Route path="/bookmarks" component={() => <Layout><BookmarksPage /></Layout>} />
      <Route path="/topics/:topicId" component={() => <Layout><TopicDetailPage /></Layout>} />
      <Route path="/topics" component={() => <Layout><TopicsPage /></Layout>} />
      <Route path="/settings" component={() => <Layout><AudioPlayerProvider><SettingsPage /></AudioPlayerProvider></Layout>} />
      <Route path="/sources" component={() => <Layout><SourcesPage /></Layout>} />
      <Route path="/ask-scholar" component={() => <Layout><AskScholar /></Layout>} />
      <Route path="/mushaf" component={() => <Layout><AudioPlayerProvider><MushafPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
      <Route path="/mushaf/page/:pageNumber" component={() => <Layout><AudioPlayerProvider><MushafPage /><AudioPlayer /></AudioPlayerProvider></Layout>} />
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
