import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  ScrollText,
  Moon,
  Sun,
  Menu,
  X,
  Home,
  Settings2,
  LogIn,
  Library,
  Users,
  UserRound,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Loader2,
} from "lucide-react";
import { useListSurahs, useListHadithCollections } from "@workspace/api-client-react";
import { useTheme } from "@/components/theme-provider";
import { DataModeBanner } from "@/components/data-mode-banner";
import { GlobalSearch } from "@/components/global-search";
import { cn } from "@/lib/utils";
import { Show, UserButton } from "@/lib/auth";
import { useClerkAppearance, buildUserProfileAppearance } from "@/lib/clerk-appearance";
import { JUZ_START_PAGES, surahStartPage } from "@/lib/quran-pages";

type NavChild = { href: string; label: string };

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  match?: (path: string) => boolean;
  children?: NavChild[];
};

/**
 * One navigation spine. Every destination is reachable from this list; there is
 * no second sidebar and no accordion. The rail is icon-only below xl and shows
 * its labels from xl up. Hovering an icon shows its label at every width.
 */
const PRIMARY_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: Home, match: (path) => path === "/" },
  {
    href: "/quran",
    label: "Quran",
    icon: BookOpen,
    match: (path) =>
      path === "/quran" ||
      path.startsWith("/quran/") ||
      path.startsWith("/mushaf") ||
      path.startsWith("/hifz") ||
      path.startsWith("/khatmah"),
    children: [
      { href: "/mushaf", label: "Mushaf" },
      { href: "/quran", label: "Surahs" },
      { href: "/hifz", label: "Hifz" },
      { href: "/khatmah", label: "Khatmah" },
    ],
  },
  {
    href: "/hadith",
    label: "Hadith",
    icon: ScrollText,
    match: (path) =>
      path === "/hadith" ||
      path.startsWith("/hadith/") ||
      path.startsWith("/collections"),
    children: [
      { href: "/hadith", label: "Browse" },
      { href: "/collections", label: "Collections" },
      { href: "/hadith/flashcards", label: "Flashcards" },
      { href: "/hadith/weak", label: "Weak hadiths" },
    ],
  },
  {
    href: "/people",
    label: "People",
    icon: Users,
    match: (path) => path.startsWith("/people") || path.startsWith("/narrators"),
    children: [
      { href: "/people", label: "People hub" },
      { href: "/people/narrators", label: "Narrators" },
      { href: "/timeline", label: "Timeline" },
      { href: "/map", label: "Places" },
    ],
  },
  {
    href: "/seerah",
    label: "Seerah",
    icon: BookOpen,
    match: (path) => path.startsWith("/seerah") || path.startsWith("/timeline"),
    children: [
      { href: "/seerah", label: "Seerah" },
      { href: "/timeline", label: "Timeline" },
      { href: "/map", label: "Places" },
      { href: "/israiliyyat", label: "Isra'iliyyat" },
    ],
  },
  {
    href: "/collections",
    label: "Library",
    icon: Library,
    match: (path) =>
      path.startsWith("/collections") ||
      path.startsWith("/topics") ||
      path.startsWith("/sources") ||
      path.startsWith("/ask-scholar"),
    children: [
      { href: "/collections", label: "Collections" },
      { href: "/topics", label: "Topics" },
      { href: "/ask-scholar", label: "Ask a scholar" },
    ],
  },
  {
    href: "/settings",
    label: "Me",
    icon: UserRound,
    match: (path) =>
      path.startsWith("/settings") ||
      path.startsWith("/profile") ||
      path.startsWith("/bookmarks") ||
      path.startsWith("/journal") ||
      path.startsWith("/admin") ||
      path.startsWith("/sign-in"),
    children: [
      { href: "/settings", label: "Settings" },
      { href: "/profile", label: "Profile" },
      { href: "/bookmarks", label: "Bookmarks" },
      { href: "/journal", label: "Journal" },
      { href: "/sources", label: "Sources" },
      { href: "/sign-in", label: "Sign in" },
    ],
  },
];

const MOBILE_NAV: NavItem[] = [
  PRIMARY_NAV[1]!,
  PRIMARY_NAV[2]!,
  PRIMARY_NAV[3]!,
  { href: "/search", label: "Search", icon: Search, match: (path) => path.startsWith("/search") },
  PRIMARY_NAV[6]!,
];

function isActive(location: string, item: NavItem): boolean {
  return item.match ? item.match(location) : location === item.href;
}

/** The expandable group that owns the current route, so it opens by default. */
function activeGroupFor(location: string): string | null {
  const owner = PRIMARY_NAV.find(
    (item) => item.children?.length && isActive(location, item),
  );
  return owner?.href ?? null;
}

function RailLink({
  item,
  location,
  expanded,
  onToggle,
}: {
  item: NavItem;
  location: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const Icon = item.icon;
  const active = isActive(location, item);
  const hasChildren = Boolean(item.children?.length);
  return (
    <div className="group/rail relative">
      <div
        className={cn(
          "flex items-center rounded-xl transition-colors xl:w-full",
          active
            ? "bg-primary/15 text-primary"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Link
          href={item.href}
          aria-label={item.label}
          data-nav-root="true"
          className="flex h-11 min-w-0 flex-1 items-center gap-3 px-3"
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          <span className="hidden truncate text-sm font-medium xl:block">{item.label}</span>
        </Link>
        {hasChildren && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
            aria-expanded={expanded}
            className="hidden h-11 w-7 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground xl:flex"
          >
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")}
            />
          </button>
        )}
      </div>

      {hasChildren && (
        <>
          {/* Icon-only rail: hover/focus flyout keeps every sub-page reachable. */}
          <div className="pointer-events-none absolute left-full top-0 z-50 ml-2 hidden w-52 rounded-xl border border-border bg-popover p-1.5 shadow-xl group-hover/rail:pointer-events-auto group-hover/rail:block group-focus-within/rail:pointer-events-auto group-focus-within/rail:block xl:group-hover/rail:hidden xl:group-focus-within/rail:hidden">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {item.label}
            </p>
            {item.children!.map((child) => (
              <Link key={child.href} href={child.href}>
                <div
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-xs transition-colors",
                    location === child.href
                      ? "bg-primary/10 text-primary"
                      : "text-popover-foreground hover:bg-accent",
                  )}
                >
                  {child.label}
                </div>
              </Link>
            ))}
          </div>

          {/* Expanded rail: inline sub-navigation, still one spine. */}
          {expanded && (
            <div className="mb-1 mt-0.5 hidden space-y-0.5 border-l border-border/60 pl-3 xl:block">
              {item.children!.map((child) => (
                <Link key={child.href} href={child.href}>
                  <div
                    className={cn(
                      "truncate rounded-lg px-2 py-1.5 text-xs transition-colors",
                      location === child.href
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    )}
                  >
                    {child.label}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {!hasChildren && (
        <span className="pointer-events-none absolute left-full z-50 ml-2 hidden whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-lg group-hover/rail:block xl:group-hover/rail:hidden">
          {item.label}
        </span>
      )}

      {active && (
        <span className="absolute -left-1 top-3 h-6 w-1 rounded-full bg-primary" />
      )}
    </div>
  );
}

function ThemeToggleRow({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        compact ? "w-11 justify-center xl:w-full xl:justify-start" : "w-full",
      )}
    >
      {isDark ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
      <span className="hidden xl:block">{isDark ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}

function AccountButton() {
  const appearance = useClerkAppearance();
  const userProfileAppearance = useMemo(
    () => buildUserProfileAppearance(appearance),
    [appearance],
  );
  return (
    <UserButton
      appearance={appearance}
      userProfileProps={{ appearance: userProfileAppearance }}
    />
  );
}

function AccountRow({ location }: { location: string }) {
  return (
    <div className="border-t border-border/70 px-1 py-2">
      <Show when="signed-in">
        <Link href="/profile">
          <div
            className={cn(
              "flex h-10 items-center gap-3 rounded-xl px-2 text-sm font-medium transition-colors hover:bg-sidebar-accent",
              location.startsWith("/profile") ? "text-primary" : "text-sidebar-foreground/80",
            )}
          >
            <AccountButton />
            <span className="hidden truncate xl:block">My account</span>
          </div>
        </Link>
      </Show>
      <Show when="signed-out">
        <Link href="/sign-in">
          <div
            className={cn(
              "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors hover:bg-sidebar-accent",
              location.startsWith("/sign-in") ? "text-primary" : "text-sidebar-foreground/80",
            )}
          >
            <LogIn className="h-4 w-4 shrink-0" />
            <span className="hidden xl:block">Sign in</span>
          </div>
        </Link>
      </Show>
    </div>
  );
}

function DesktopRail({ location }: { location: string }) {
  // Start with the active section open; only an explicit toggle closes it.
  const [expandedGroup, setExpandedGroup] = useState<string | null>(() =>
    activeGroupFor(location),
  );

  // Navigating to another section opens its group (unless the user had
  // deliberately closed the previous one, which this route change supersedes).
  useEffect(() => {
    const next = activeGroupFor(location);
    if (next) setExpandedGroup(next);
  }, [location]);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col border-r border-border bg-sidebar md:flex xl:w-56">
      <Link href="/" aria-label="Al-Muhandis home">
        <div className="flex h-16 items-center gap-3 border-b border-border px-4">
          <img
            src="/brand/logo-mark.png"
            alt="Al-Muhandis"
            className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-primary/30"
          />
          <div className="hidden min-w-0 xl:block">
            <p className="truncate text-sm font-semibold leading-none text-sidebar-foreground">
              Al-Muhandis
            </p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">
              Islamic Intelligence
            </p>
          </div>
        </div>
      </Link>

      <nav aria-label="Primary" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-3 premium-scroll">
        {PRIMARY_NAV.map((item) => (
          <RailLink
            key={item.href}
            item={item}
            location={location}
            expanded={expandedGroup === item.href}
            onToggle={() =>
              setExpandedGroup((current) => (current === item.href ? null : item.href))
            }
          />
        ))}
      </nav>

      <div className="flex flex-col gap-1 border-t border-border/70 px-2 py-2">
        <ThemeToggleRow compact />
        <AccountRow location={location} />
      </div>
    </aside>
  );
}

function QuranPanel() {
  const { data: surahs, isLoading } = useListSurahs();
  const [tab, setTab] = useState<"surah" | "juz" | "page">("surah");
  const [query, setQuery] = useState("");

  const filtered = (surahs ?? []).filter((surah) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return (
      surah.nameTransliterated.toLowerCase().includes(needle) ||
      surah.nameEnglish.toLowerCase().includes(needle) ||
      String(surah.number) === needle
    );
  });

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-3 py-3">
        <div className="mb-2 flex rounded-lg border border-border bg-muted/30 p-0.5">
          {(["surah", "juz", "page"] as const).map((value) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className={cn(
                "flex-1 rounded-md px-2 py-1 text-[11px] font-medium capitalize transition-colors",
                tab === value
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value}
            </button>
          ))}
        </div>
        {tab === "surah" && (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search surah…"
            className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto premium-scroll">
        {tab === "surah" &&
          (isLoading ? (
            <div className="flex items-center gap-2 px-3 py-6 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading surahs…
            </div>
          ) : (
            filtered.map((surah) => (
              <Link key={surah.number} href={`/mushaf/page/${surahStartPage(surah.number)}`}>
                <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2 hover:bg-accent/30">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                    {surah.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">
                      {surah.nameTransliterated}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {surah.nameEnglish} · {surah.ayahCount} verses
                    </p>
                  </div>
                </div>
              </Link>
            ))
          ))}

        {tab === "juz" && (
          <div className="grid grid-cols-2 gap-1 p-2">
            {JUZ_START_PAGES.map((startPage, index) => (
              <Link key={index} href={`/mushaf/page/${startPage}`}>
                <div className="rounded-lg border border-border bg-card px-2 py-2 text-xs hover:border-primary/40">
                  <span className="font-semibold text-foreground">Juz {index + 1}</span>
                  <span className="ml-1 text-[10px] text-muted-foreground">p. {startPage}</span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {tab === "page" && (
          <div className="grid grid-cols-5 gap-1 p-2">
            {Array.from({ length: 604 }, (_, index) => index + 1).map((page) => (
              <Link key={page} href={`/mushaf/page/${page}`}>
                <div className="rounded-md border border-border bg-card py-1 text-center text-[10px] text-muted-foreground hover:border-primary/40 hover:text-foreground">
                  {page}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HadithPanel() {
  const { data: collections, isLoading } = useListHadithCollections();
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-3 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Collections
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto premium-scroll">
        {isLoading ? (
          <div className="flex items-center gap-2 px-3 py-6 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading collections…
          </div>
        ) : (
          (collections ?? []).map((collection) => (
            <Link key={collection.id} href={`/hadith/${collection.id}`}>
              <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2.5 hover:bg-accent/30">
                <ScrollText className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {collection.name}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {collection.totalHadiths?.toLocaleString() ?? "—"} narrations
                  </p>
                </div>
                <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
              </div>
            </Link>
          ))
        )}
      </div>
      <p className="border-t border-border px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
        Open a collection to browse its chapters and books.
      </p>
    </div>
  );
}

function ContextPanel({
  location,
  open,
  onClose,
}: {
  location: string;
  open: boolean;
  onClose: () => void;
}) {
  const kind = location.startsWith("/hadith") || location.startsWith("/collections")
    ? "hadith"
    : "quran";
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/30 md:hidden"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 top-0 z-50 flex w-[280px] flex-col border-r border-border bg-sidebar shadow-2xl md:left-[72px] md:top-16 md:z-30 xl:left-56"
            aria-label={kind === "hadith" ? "Hadith collections" : "Quran index"}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <p className="text-xs font-semibold text-foreground">
                {kind === "hadith" ? "Hadith library" : "Quran index"}
              </p>
              <button
                onClick={onClose}
                aria-label="Close panel"
                className="rounded-md p-1 text-muted-foreground hover:bg-accent/30 hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {kind === "hadith" ? <HadithPanel /> : <QuranPanel />}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const contextualKind = useMemo(() => {
    if (location.startsWith("/hadith") || location.startsWith("/collections")) return "hadith";
    if (location === "/quran" || location.startsWith("/mushaf")) return "quran";
    return null;
  }, [location]);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setPanelOpen(false);
  }, [location]);

  const isReadingMode = location.startsWith("/mushaf/page/");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <DesktopRail location={location} />

      {/* Mobile header */}
      <div className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-border bg-sidebar/95 px-3 py-2 backdrop-blur-md md:hidden">
        <Link href="/">
          <div className="flex items-center gap-2">
            <img
              src="/brand/logo-mark.png"
              alt="Al-Muhandis"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-primary/30"
            />
            <span className="text-sm font-semibold text-sidebar-foreground">Al-Muhandis</span>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            data-testid="mobile-search-button"
            className="rounded-lg p-2 transition-colors hover:bg-sidebar-accent"
          >
            <Search className="h-4 w-4 text-sidebar-foreground" />
          </button>
          <Show when="signed-in">
            <AccountButton />
          </Show>
          <Show when="signed-out">
            <Link href="/sign-in">
              <button aria-label="Sign in" className="rounded-lg p-2 hover:bg-sidebar-accent">
                <LogIn className="h-4 w-4 text-sidebar-foreground" />
              </button>
            </Link>
          </Show>
          <button
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            className="rounded-lg p-2 transition-colors hover:bg-sidebar-accent"
          >
            {mobileOpen ? (
              <X className="h-4 w-4 text-sidebar-foreground" />
            ) : (
              <Menu className="h-4 w-4 text-sidebar-foreground" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile sheet: the same seven destinations, no accordion. */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, x: -320 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -320 }}
            transition={{ type: "spring", damping: 26 }}
            className="fixed inset-0 z-40 flex flex-col bg-sidebar pt-14 md:hidden"
          >
            <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(location, item);
                return (
                  <div key={item.href}>
                    <Link href={item.href} onClick={() => setMobileOpen(false)}>
                      <div
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "text-sidebar-foreground hover:bg-sidebar-accent",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </div>
                    </Link>
                    {item.children?.length ? (
                      <div className="mb-1 ml-5 mt-0.5 space-y-0.5 border-l border-border/60 pl-3">
                        {item.children.map((child) => (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={() => setMobileOpen(false)}
                          >
                            <div
                              className={cn(
                                "rounded-lg px-2 py-1.5 text-xs",
                                location === child.href
                                  ? "bg-primary/10 font-medium text-primary"
                                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent",
                              )}
                            >
                              {child.label}
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </nav>
            <div className="border-t border-border px-3 py-3">
              <ThemeToggleRow />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile full-screen search */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed inset-0 z-[60] bg-background md:hidden"
          >
            <GlobalSearch mobile onClose={() => setSearchOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile bottom tabs: Quran, Hadith, People, Search, Me. */}
      <nav
        aria-label="Primary mobile"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-sidebar/95 backdrop-blur-md md:hidden"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(location, item);
          if (item.href === "/search") {
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground"
              >
                <Icon className="h-[18px] w-[18px]" />
                Search
              </button>
            );
          }
          return (
            <Link key={item.href} href={item.href} aria-label={item.label}>
              <div
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>

      <ContextPanel
        location={location}
        open={panelOpen && Boolean(contextualKind)}
        onClose={() => setPanelOpen(false)}
      />

      {/* Main content */}
      <main className="min-h-screen pb-16 pt-12 md:ml-[72px] md:pb-0 md:pt-0 xl:ml-56">
        <DataModeBanner />
        <div
          className={cn(
            "z-30 hidden border-b border-border bg-background/90 backdrop-blur-md md:block",
            isReadingMode ? "relative" : "sticky top-0",
          )}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:px-6">
            {contextualKind && (
              <button
                type="button"
                onClick={() => setPanelOpen((value) => !value)}
                aria-label={
                  contextualKind === "hadith"
                    ? "Open hadith collections"
                    : isReadingMode
                      ? "Open Quran index"
                      : "Open Quran index"
                }
                title={contextualKind === "hadith" ? "Collections" : "Quran index"}
                className={cn(
                  "shrink-0 rounded-lg border p-2 transition-colors",
                  panelOpen
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <GlobalSearch />
            </div>
            <Show when="signed-in">
              <div className="shrink-0">
                <AccountButton />
              </div>
            </Show>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
