"use client";

import {
  ArrowLeftRightIcon,
  ChevronDownIcon,
  FolderDownIcon,
  InboxIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { readWorkspace, writeWorkspace } from "@/lib/client/session";
import { demoMeta } from "@/lib/demo/store";
import { formatBytes } from "@/lib/transfers/format";
import { cn } from "@/lib/utils";

const SearchContext = createContext("");

export function useShellQuery() {
  return useContext(SearchContext);
}

const nav = [
  { href: "/", label: "New transfer", icon: SendIcon },
  { href: "/transfers", label: "Transfers", icon: ArrowLeftRightIcon, count: true },
  { href: "/inbox", label: "Inbox", icon: InboxIcon },
  { href: "/requests", label: "File requests", icon: FolderDownIcon },
  { href: "/contacts", label: "Contacts", icon: UsersIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const quota = 1000 * 1024 ** 3;

export function AppShell({
  children,
  bareOnMobile = false,
}: {
  children: React.ReactNode;
  bareOnMobile?: boolean;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [workspace, setWorkspace] = useState("Atlas Studio");
  const [draftName, setDraftName] = useState("Atlas Studio");
  const [meta, setMeta] = useState({ transferCount: 0, bytesUsed: 0, storage: "local" });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const name = readWorkspace();
    const handle = window.setTimeout(() => {
      setWorkspace(name);
      setDraftName(name);
      try {
        const data = demoMeta();
        setMeta({ transferCount: data.transferCount, bytesUsed: data.bytesUsed, storage: data.storage });
      } catch {
        setMeta({ transferCount: 0, bytesUsed: 0, storage: "browser" });
      }
    }, 0);
    return () => window.clearTimeout(handle);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const used = Math.min(quota, meta.bytesUsed ?? 0);
  const ratio = Math.min(1, used / quota);

  return (
    <SearchContext.Provider value={query}>
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <div className="flex min-h-0 min-w-0 flex-1">
        <aside className="hidden min-h-0 w-[248px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
          <div className="flex h-16 items-center px-5">
            <Link href="/" aria-label="Lade home" className="focus-ring rounded-md">
              <Logo />
            </Link>
          </div>
          <div className="px-3">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="h-10 w-full justify-start gap-2 px-2 font-normal">
                  <span className="sr-only">Workspace</span>
                  <Avatar className="size-6" aria-hidden="true">
                    <AvatarFallback className="bg-foreground text-[11px] text-background">
                      {workspace.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">{workspace}</span>
                  <ChevronDownIcon className="ml-auto size-4 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64">
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const name = draftName.trim().slice(0, 48) || "Atlas Studio";
                    writeWorkspace(name);
                    setWorkspace(name);
                  }}
                >
                  <label htmlFor="workspace-name" className="text-xs font-medium text-muted-foreground">
                    Workspace name
                  </label>
                  <Input id="workspace-name" value={draftName} onChange={(event) => setDraftName(event.target.value)} />
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                </form>
              </PopoverContent>
            </Popover>
          </div>
          <nav className="mt-3 flex flex-col gap-1 px-3" aria-label="Workspace">
            {nav.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "focus-ring flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-foreground",
                    active ? "bg-sidebar-accent font-medium" : "hover:bg-sidebar-accent/70",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1">{item.label}</span>
                  {item.count && meta.transferCount > 0 ? (
                    <span className="text-xs text-muted-foreground tabular-nums">{meta.transferCount}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto p-3">
            <div className="border-t border-border px-1 pt-3">
              <p className="text-xs font-medium">Storage</p>
              <div
                className="mt-2 h-1 overflow-hidden rounded-full bg-track"
                role="meter"
                aria-label="Storage used"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(ratio * 100)}
                aria-valuetext={`${formatBytes(used)} of 1000 GB`}
              >
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                {formatBytes(used)} / 1000 GB
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">Team plan · renews 1 Jan</p>
            </div>
          </div>
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <header
            className={cn(
              "h-14 items-center gap-3 px-4 lg:flex lg:px-8",
              bareOnMobile ? "hidden lg:flex" : "flex",
            )}
          >
            <Link href="/" className="focus-ring rounded-md lg:hidden" aria-label="Lade home">
              <Logo />
            </Link>
            <p className="hidden text-sm text-muted-foreground lg:block">
              {pathname === "/" ? (
                <>
                  Transfers <span className="px-1">/</span> <span className="text-foreground">New</span>
                </>
              ) : (
                <span className="text-foreground capitalize">{pathname.slice(1)}</span>
              )}
            </p>
            <div className="ml-auto hidden items-center gap-2 lg:flex">
              <div className="relative w-56">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search transfers"
                  aria-label="Search transfers"
                  className="h-9 rounded-full pr-12 pl-8"
                />
                <Kbd className="absolute top-1/2 right-2 -translate-y-1/2" aria-hidden="true">
                  /
                </Kbd>
              </div>
              <ThemeToggle />
            </div>
            <div className="ml-auto lg:hidden">
              <ThemeToggle />
            </div>
          </header>
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
            {children}
          </main>
        </div>
        </div>
        <SiteFooter />
      </div>
    </SearchContext.Provider>
  );
}
