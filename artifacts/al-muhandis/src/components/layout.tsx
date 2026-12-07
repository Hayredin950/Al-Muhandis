import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  ScrollText,
  Search,
  Bookmark,
  Moon,
  Sun,
  Menu,
  X,
  Home,
  Tag,
  Settings2,
  Sparkles,
  BookText,
  Target,
  CalendarDays,
  BarChart2,
  LogIn,
  Pencil,
  Library,
  Shield,
  Link2,
  ChevronDown,
  BookMarked,
  ShieldAlert,
  Users,
  MapPin,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { DataModeBanner } from "@/components/data-mode-banner";
import { GlobalSearch } from "@/components/global-search";
import { cn } from "@/lib/utils";
import { Show, UserButton, clerkEnabled } from "@/lib/auth";
import { useAdminStatus } from "@/lib/admin";
import {
  useClerkAppearance,
  buildUserProfileAppearance,
} from "@/lib/clerk-appearance";

type NavItem = { href: string; label: string; icon: typeof Home };

const NAV_SECTIONS: Array<{ id: string; label: string; items: NavItem[] }> = [
  {
    id: "read",
    label: "Read",
    items: [
      { href: "/", label: "Home", icon: Home },
      { href: "/quran", label: "Quran Reader", icon: BookOpen },
      { href: "/mushaf", label: "Mushaf", icon: BookText },
    ],
  },
  {
    id: "study",
    label: "Study",
    items: [
      { href: "/hifz", label: "Memorization", icon: Target },
      { href: "/khatmah", label: "Khatmah", icon: CalendarDays },
      { href: "/analytics", label: "Analytics", icon: BarChart2 },
    ],
  },
  {
    id: "hadith",
    label: "Hadith",
    items: [
      { href: "/hadith", label: "Hadith", icon: ScrollText },
      { href: "/narrators", label: "Narrators", icon: Users },
      { href: "/people", label: "People", icon: Users },
      { href: "/collections", label: "Collections", icon: Library },
      { href: "/hadith/flashcards", label: "Flash Cards", icon: BookMarked },
      { href: "/hadith/weak", label: "Weak Narrations", icon: ShieldAlert },
    ],
  },
  {
    id: "discover",
    label: "Discover",
    items: [
      // Search lives in the global header/omnibar (Task H), not in this group.
      { href: "/topics", label: "Topics", icon: Tag },
      { href: "/seerah", label: "Seerah", icon: BookOpen },
      { href: "/timeline", label: "Timeline", icon: CalendarDays },
      { href: "/map", label: "Map", icon: MapPin },
      { href: "/ask-scholar", label: "Ask Scholar", icon: Sparkles },
    ],
  },
  {
    id: "personal",
    label: "Personal",
    items: [
      { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
      { href: "/journal", label: "My Journal", icon: Pencil },
    ],
  },
];

const SYSTEM_NAV: NavItem[] = [
  { href: "/sources", label: "Sources & Credits", icon: Link2 },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

const SYSTEM_SECTION_ID = "system";
const OPEN_SECTION_KEY = "al-muhandis-nav-open-group";

/**
 * Six primary destinations, always one click away. The grouped sidebar keeps
 * the long tail (study tools, discover, personal), but the rail is the stable
 * spine of the app on desktop; the same six live in the mobile bottom bar.
 */
const PRIMARY_NAV: Array<{ href: string; label: string; icon: typeof Home; match?: (path: string) => boolean }> = [
  { href: "/", label: "Home", icon: Home },
  { href: "/quran", label: "Quran", icon: BookOpen, match: (path) => path === "/quran" || path.startsWith("/quran/") || path.startsWith("/mushaf") },
  { href: "/hadith", label: "Hadith", icon: ScrollText, match: (path) => path === "/hadith" || path.startsWith("/hadith/") || path.startsWith("/collections") },
  { href: "/narrators", label: "Narrators", icon: Users, match: (path) => path.startsWith("/narrators") || path.startsWith("/people") },
  { href: "/search", label: "Search", icon: Search, match: (path) => path.startsWith("/search") },
  { href: "/settings", label: "Settings", icon: Settings2, match: (path) => path.startsWith("/settings") },
];

function primaryActive(location: string, item: (typeof PRIMARY_NAV)[number]): boolean {
  if (item.match) return item.match(location);
  return isActive(location, item.href);
}

function DesktopRail({ location }: { location: string }) {
  return (
    <aside className="fixed left-0 top-0 bottom-0 z-40 hidden w-16 flex-col items-center border-r border-border bg-sidebar md:flex">
      <Link href="/" aria-label="Al-Muhandis home">
        <div className="flex h-16 w-16 items-center justify-center border-b border-border">
          <img
            src="/brand/logo-mark.png"
            alt="Al-Muhandis"
            className="h-9 w-9 rounded-xl object-cover ring-1 ring-primary/30"
          />
        </div>
      </Link>
      <nav aria-label="Primary" className="flex flex-1 flex-col items-center gap-1.5 py-3">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = primaryActive(location, item);
          return (
            <Link key={item.href} href={item.href} aria-label={item.label} title={item.label}>
              <div
                className={cn(
                  "relative flex h-11 w-11 items-center justify-center rounded-xl transition-all",
                  active
                    ? "bg-primary/15 text-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                {active && (
                  <span className="absolute -left-2.5 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-primary" />
                )}
                <Icon className="h-[18px] w-[18px]" />
              </div>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

function isActive(location: string, href: string): boolean {
  if (href === "/") return location === "/";
  // /hadith must not stay highlighted while a more specific /hadith/... link exists.
  return location === href || location.startsWith(`${href}/`);
}

function activeSectionId(location: string): string | null {
  const section = NAV_SECTIONS.find((candidate) =>
    candidate.items.some((item) => isActive(location, item.href)),
  );
  if (section) return section.id;
  if (
    SYSTEM_NAV.some((item) => isActive(location, item.href)) ||
    location.startsWith("/admin")
  ) {
    return SYSTEM_SECTION_ID;
  }
  return null;
}

/**
 * Single-open accordion. Opening a group closes the previously open one.
 * The user's choice is persisted; when nothing is stored we open the group
 * that owns the current route (falling back to Read).
 */
function useAccordionState(location: string) {
  const [openId, setOpenId] = useState<string | null>(() => {
    try {
      const stored = localStorage.getItem(OPEN_SECTION_KEY);
      if (stored === "none") return null;
      if (stored) return stored;
    } catch {
      /* ignore */
    }
    return activeSectionId(location) ?? "read";
  });

  const toggle = (id: string) => {
    setOpenId((previous) => {
      const next = previous === id ? null : id;
      try {
        localStorage.setItem(OPEN_SECTION_KEY, next ?? "none");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // Navigating to a page opens the group that owns it, so the active link is
  // never hidden inside a collapsed group. Manual toggles still win while the
  // route stays the same.
  useEffect(() => {
    const active = activeSectionId(location);
    if (!active) return;
    setOpenId((previous) => {
      if (previous === active) return previous;
      try {
        localStorage.setItem(OPEN_SECTION_KEY, active);
      } catch {
        /* ignore */
      }
      return active;
    });
  }, [location]);

  return { openId, toggle };
}

function NavRow({
  item,
  location,
  onNavigate,
}: {
  item: NavItem;
  location: string;
  onNavigate?: () => void;
}) {
  const active = isActive(location, item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href}>
      <div
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all cursor-pointer",
          active
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </div>
    </Link>
  );
}

function AdminNavRow({
  location,
  onNavigate,
}: {
  location: string;
  onNavigate?: () => void;
}) {
  const { data, isLoading } = useAdminStatus();
  if (isLoading || !data?.admin) return null;
  return (
    <NavRow
      item={{ href: "/admin/collections", label: "Admin", icon: Shield }}
      location={location}
      onNavigate={onNavigate}
    />
  );
}

function SectionHeader({
  label,
  isOpen,
  hasActive,
  onToggle,
}: {
  label: string;
  isOpen: boolean;
  hasActive: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      className={cn(
        "group flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors",
        hasActive
          ? "text-primary"
          : "text-muted-foreground/70 hover:text-sidebar-foreground",
      )}
    >
      <span>{label}</span>
      <ChevronDown
        className={cn(
          "h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-hover:opacity-100",
          !isOpen && "-rotate-90",
        )}
      />
    </button>
  );
}

function SidebarSection({
  id,
  label,
  items,
  location,
  isOpen,
  onToggle,
  onNavigate,
  divider = false,
  children,
}: {
  id: string;
  label: string;
  items: NavItem[];
  location: string;
  isOpen: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
  divider?: boolean;
  children?: React.ReactNode;
}) {
  const hasActive = items.some((item) => isActive(location, item.href));
  return (
    <div
      className={cn("pb-1", divider && "mt-2 border-t border-border/60 pt-2")}
    >
      <SectionHeader
        label={label}
        isOpen={isOpen}
        hasActive={hasActive}
        onToggle={onToggle}
      />
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="space-y-0.5 pt-0.5">
              {items.map((item) => (
                <NavRow
                  key={item.href}
                  item={item}
                  location={location}
                  onNavigate={onNavigate}
                />
              ))}
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ThemeToggleRow() {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-all hover:bg-sidebar-accent"
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      {isDark ? "Light Mode" : "Dark Mode"}
    </button>
  );
}

function SystemNote() {
  if (clerkEnabled) return null;
  return (
    <div className="mx-3 mt-1 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
      Admin is disabled: authentication is not configured for this deployment.
    </div>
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

function DesktopNav({
  location,
  openId,
  toggle,
}: {
  location: string;
  openId: string | null;
  toggle: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 premium-scroll"
    >
      {NAV_SECTIONS.map((section, sectionIndex) => (
        <SidebarSection
          key={section.id}
          id={section.id}
          label={section.label}
          items={section.items}
          location={location}
          isOpen={openId === section.id}
          onToggle={() => toggle(section.id)}
          divider={sectionIndex > 0}
        />
      ))}
      <SidebarSection
        id={SYSTEM_SECTION_ID}
        label="System"
        items={SYSTEM_NAV}
        location={location}
        isOpen={openId === SYSTEM_SECTION_ID}
        onToggle={() => toggle(SYSTEM_SECTION_ID)}
        divider
      >
        <Show when="signed-in">
          <AdminNavRow location={location} />
        </Show>
        <SystemNote />
        <ThemeToggleRow />
      </SidebarSection>
    </nav>
  );
}

function MobileNav({
  location,
  openId,
  toggle,
  onNavigate,
}: {
  location: string;
  openId: string | null;
  toggle: (id: string) => void;
  onNavigate: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 premium-scroll">
        {NAV_SECTIONS.map((section, sectionIndex) => (
          <SidebarSection
            key={section.id}
            id={section.id}
            label={section.label}
            items={section.items}
            location={location}
            isOpen={openId === section.id}
            onToggle={() => toggle(section.id)}
            onNavigate={onNavigate}
            divider={sectionIndex > 0}
          />
        ))}
        <SidebarSection
          id={SYSTEM_SECTION_ID}
          label="System"
          items={SYSTEM_NAV}
          location={location}
          isOpen={openId === SYSTEM_SECTION_ID}
          onToggle={() => toggle(SYSTEM_SECTION_ID)}
          onNavigate={onNavigate}
          divider
        >
          <Show when="signed-in">
            <AdminNavRow location={location} onNavigate={onNavigate} />
          </Show>
          <SystemNote />
          <ThemeToggleRow />
        </SidebarSection>
      </div>

      <UserSection onNavigate={onNavigate} mobile />
    </div>
  );
}

function UserSection({
  onNavigate,
  mobile = false,
}: {
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  return (
    <div
      className={cn(
        "shrink-0 border-t border-border bg-sidebar",
        mobile ? "px-3 py-3" : "px-3 py-3",
      )}
    >
      <Show when="signed-in">
        <div className="flex items-center gap-3 px-2">
          <AccountButton />
          <Link
            href="/profile"
            onClick={onNavigate}
            className="min-w-0 flex-1 truncate text-sm font-medium text-sidebar-foreground hover:text-primary"
          >
            My Account
          </Link>
        </div>
      </Show>
      <Show when="signed-out">
        <Link href="/sign-in">
          <div
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            Sign In
          </div>
        </Link>
      </Show>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { openId, toggle } = useAccordionState(location);
  const prevLocation = useRef("/");

  useEffect(() => {
    if (!location.startsWith("/settings")) {
      prevLocation.current = location;
    }
  }, [location]);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar: header + one scrollable accordion (System included) + user row */}
      <DesktopRail location={location} />

      <aside className="fixed left-16 top-0 bottom-0 z-30 hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-5 py-4">
          <img
            src="/brand/logo-mark.png"
            alt="Al-Muhandis"
            className="h-10 w-10 rounded-xl object-cover ring-1 ring-primary/30"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-none text-sidebar-foreground">
              Al-Muhandis
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              Islamic Intelligence
            </p>
          </div>
        </div>

        <DesktopNav location={location} openId={openId} toggle={toggle} />

        <UserSection />
      </aside>

      {/* Mobile header */}
      <div className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-border bg-sidebar/90 px-4 py-3 backdrop-blur-md md:hidden">
        <Link href="/">
          <div className="flex items-center gap-2">
            <img
              src="/brand/logo-mark.png"
              alt="Al-Muhandis"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-primary/30"
            />
            <span className="text-sm font-semibold text-sidebar-foreground">
              Al-Muhandis
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            data-testid="mobile-search-button"
            className="rounded-lg p-2 transition-all hover:bg-sidebar-accent"
          >
            <Search className="h-4 w-4 text-sidebar-foreground" />
          </button>
          <Show when="signed-in">
            <AccountButton />
          </Show>
          <Show when="signed-out">
            <Link href="/sign-in">
              <button className="rounded-lg p-2 transition-all hover:bg-sidebar-accent">
                <LogIn className="h-4 w-4 text-sidebar-foreground" />
              </button>
            </Link>
          </Show>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            className="rounded-lg p-2 transition-all hover:bg-sidebar-accent"
          >
            {mobileOpen ? (
              <X className="h-4 w-4 text-sidebar-foreground" />
            ) : (
              <Menu className="h-4 w-4 text-sidebar-foreground" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile nav overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, x: -320 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -320 }}
            transition={{ type: "spring", damping: 26 }}
            className="fixed inset-0 z-40 bg-sidebar pt-14 md:hidden"
          >
            <MobileNav
              location={location}
              openId={openId}
              toggle={toggle}
              onNavigate={() => setMobileOpen(false)}
            />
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

      {/* Mobile bottom tabs — five destinations; More opens the full nav. */}
      <nav
        aria-label="Primary mobile"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-sidebar/95 backdrop-blur-md md:hidden"
      >
        {PRIMARY_NAV.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = primaryActive(location, item);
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
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="More"
          className="flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground"
        >
          <Menu className="h-[18px] w-[18px]" />
          More
        </button>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-auto pb-16 pt-14 md:ml-80 md:pb-0 md:pt-0">
        <DataModeBanner />
        {/* Global search on every desktop page (Task H) */}
        <div className="sticky top-0 z-30 hidden border-b border-border bg-background/85 backdrop-blur-md md:block">
          <div className="mx-auto max-w-6xl px-6 py-2">
            <GlobalSearch />
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
