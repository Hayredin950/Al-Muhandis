import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, ScrollText, Search, Bookmark, Moon, Sun, Menu, X,
  Home, Tag, Settings2, Sparkles, BookText, Target, CalendarDays, BarChart2,
  LogIn, Pencil, Library, Shield, Link2, ChevronDown, BookMarked, ShieldAlert,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { DataModeBanner } from "@/components/data-mode-banner";
import { cn } from "@/lib/utils";
import { Show, UserButton, clerkEnabled } from "@/lib/auth";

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
      { href: "/collections", label: "Collections", icon: Library },
      { href: "/hadith/flashcards", label: "Flash Cards", icon: BookMarked },
      { href: "/hadith/weak", label: "Weak Narrations", icon: ShieldAlert },
    ],
  },
  {
    id: "discover",
    label: "Discover",
    items: [
      { href: "/search", label: "Search", icon: Search },
      { href: "/topics", label: "Topics", icon: Tag },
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

const SECTION_STATE_KEY = "al-muhandis-nav-sections";

function useSectionState() {
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem(SECTION_STATE_KEY);
      if (stored) return JSON.parse(stored) as Record<string, boolean>;
    } catch {
      /* ignore */
    }
    return Object.fromEntries(NAV_SECTIONS.map((s) => [s.id, true]));
  });

  const toggle = (id: string) => {
    setOpen((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(SECTION_STATE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return { open, toggle };
}

function isActive(location: string, href: string): boolean {
  if (href === "/") return location === "/";
  // /hadith must not stay highlighted while a more specific /hadith/... link exists.
  return location === href || location.startsWith(`${href}/`);
}

function NavRow({
  item,
  location,
  onNavigate,
  compact = false,
}: {
  item: NavItem;
  location: string;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const active = isActive(location, item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href}>
      <div
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-lg text-sm font-medium transition-all cursor-pointer",
          compact ? "px-3 py-2.5" : "px-3 py-2.5",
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

function DesktopNav({ location }: { location: string }) {
  const { open, toggle } = useSectionState();

  return (
    <nav
      aria-label="Main navigation"
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 premium-scroll"
    >
      {NAV_SECTIONS.map((section, sectionIndex) => {
        const isOpen = open[section.id] !== false;
        const hasActive = section.items.some((item) => isActive(location, item.href));
        return (
          <div
            key={section.id}
            className={cn(
              "pb-1",
              sectionIndex > 0 && "mt-2 border-t border-border/60 pt-2",
            )}
          >
            <button
              type="button"
              onClick={() => toggle(section.id)}
              aria-expanded={isOpen}
              className={cn(
                "group flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors",
                hasActive
                  ? "text-primary"
                  : "text-muted-foreground/70 hover:text-sidebar-foreground",
              )}
            >
              <span>{section.label}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-hover:opacity-100",
                  !isOpen && "-rotate-90",
                )}
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key={section.id}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="overflow-hidden"
                >
                  <div className="space-y-0.5 pt-0.5">
                    {section.items.map((item) => (
                      <NavRow key={item.href} item={item} location={location} />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );
}

function MobileNav({
  location,
  onNavigate,
}: {
  location: string;
  onNavigate: () => void;
}) {
  const { open, toggle } = useSectionState();

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 premium-scroll">
        {NAV_SECTIONS.map((section, sectionIndex) => {
          const isOpen = open[section.id] !== false;
          return (
            <div
              key={section.id}
              className={cn(
                "pb-1",
                sectionIndex > 0 && "mt-2 border-t border-border/60 pt-2",
              )}
            >
              <button
                type="button"
                onClick={() => toggle(section.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between rounded-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70"
              >
                <span>{section.label}</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 opacity-70 transition-transform",
                    !isOpen && "-rotate-90",
                  )}
                />
              </button>
              {isOpen && (
                <div className="space-y-0.5 pt-0.5">
                  {section.items.map((item) => (
                    <NavRow
                      key={item.href}
                      item={item}
                      location={location}
                      onNavigate={onNavigate}
                      compact
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-border bg-sidebar px-3 py-2">
        {SYSTEM_NAV.map((item) => (
          <NavRow
            key={item.href}
            item={item}
            location={location}
            onNavigate={onNavigate}
            compact
          />
        ))}
        <Show when="signed-in">
          <NavRow
            item={{ href: "/admin/collections", label: "Admin", icon: Shield }}
            location={location}
            onNavigate={onNavigate}
            compact
          />
        </Show>
        <div className="mt-2 border-t border-border/60 pt-2">
          <MobileUserSection onNavigate={onNavigate} />
        </div>
      </div>
    </div>
  );
}

function UserSection() {
  return (
    <div className="px-3 py-3">
      <Show when="signed-in">
        <div className="flex items-center gap-3 px-2 py-2">
          <UserButton
            appearance={{
              elements: {
                avatarBox: "w-7 h-7",
                userButtonPopoverFooter: "hidden",
              },
            }}
          />
          <span className="text-sm text-sidebar-foreground font-medium truncate">
            Account
          </span>
        </div>
      </Show>
      <Show when="signed-out">
        <Link href="/sign-in">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all cursor-pointer">
            <LogIn className="w-4 h-4 shrink-0" />
            Sign In
          </div>
        </Link>
      </Show>
    </div>
  );
}

function MobileUserSection({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div>
      <Show when="signed-in">
        <div className="flex items-center gap-3 px-2 py-2">
          <UserButton appearance={{ elements: { avatarBox: "w-8 h-8" } }} />
          <span className="text-sm text-sidebar-foreground">My Account</span>
        </div>
      </Show>
      <Show when="signed-out">
        <Link href="/sign-in">
          <div
            onClick={onNavigate}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent cursor-pointer"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            Sign In / Register
          </div>
        </Link>
      </Show>
    </div>
  );
}

function SystemFooter({ location }: { location: string }) {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <div className="shrink-0 border-t border-border bg-sidebar shadow-[0_-10px_24px_-18px_rgba(0,0,0,0.9)]">
      <p className="px-6 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/60">
        System
      </p>
      <div className="space-y-0.5 px-3">
        {SYSTEM_NAV.map((item) => (
          <NavRow key={item.href} item={item} location={location} />
        ))}
        <Show when="signed-in">
          <NavRow
            item={{ href: "/admin/collections", label: "Admin", icon: Shield }}
            location={location}
          />
        </Show>
        {!clerkEnabled && (
          <div className="mx-3 mt-1 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
            Admin is disabled: authentication is not configured for this
            deployment.
          </div>
        )}
        <button
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-all hover:bg-sidebar-accent"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {isDark ? "Light Mode" : "Dark Mode"}
        </button>
      </div>
      <UserSection />
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const prevLocation = useRef("/");

  useEffect(() => {
    if (!location.startsWith("/settings")) {
      prevLocation.current = location;
    }
  }, [location]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar: header + scrollable nav + clearly separated system footer */}
      <aside className="fixed left-0 top-0 bottom-0 z-30 hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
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

        <DesktopNav location={location} />

        <SystemFooter location={location} />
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
          <Show when="signed-in">
            <UserButton appearance={{ elements: { avatarBox: "w-7 h-7" } }} />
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
              onNavigate={() => setMobileOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <main className="flex-1 overflow-auto pt-14 md:ml-64 md:pt-0">
        <DataModeBanner />
        {children}
      </main>
    </div>
  );
}
