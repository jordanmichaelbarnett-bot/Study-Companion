"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";
import {
  BookOpen,
  LayoutDashboard,
  MessageSquare,
  Upload,
  Globe,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
} from "lucide-react";
import { TokenUsage } from "./token-usage";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/scraper", label: "Scraper", icon: Globe },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { userEmail } = useAuth();
  const [isDark, setIsDark] = useState(
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  }

  function toggleTheme() {
    const html = document.documentElement;
    html.classList.toggle("dark");
    setIsDark(html.classList.contains("dark"));
  }

  return (
    <>
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <BookOpen className="h-4 w-4 text-primary" aria-hidden />
        </div>
        <span className="text-[15px] font-semibold tracking-tight text-sidebar-foreground">
          Study Companion
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 pt-2" aria-label="Main navigation">
        <div className="space-y-0.5">
          {nav.map(({ href, label, icon: Icon }, i) => {
            const isActive =
              pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-all duration-200",
                  "animate-slide-in-left",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <Icon
                  aria-hidden
                  className={cn(
                    "h-[18px] w-[18px] transition-transform duration-200",
                    !isActive && "group-hover:scale-105"
                  )}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Token Usage */}
      <div className="border-t border-sidebar-border px-4 py-3">
        <TokenUsage />
      </div>

      {/* User / Footer */}
      <div className="border-t border-sidebar-border px-4 py-3">
        {userEmail && (
          <div className="flex items-center justify-between">
            <p className="truncate text-[12px] text-muted-foreground" title={userEmail}>
              {userEmail}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={toggleTheme}
                className="rounded-md p-1.5 text-muted-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                aria-label="Toggle theme"
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={handleSignOut}
                className="rounded-md p-1.5 text-muted-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
        <p className="mt-1 text-[11px] font-medium text-muted-foreground/60">
          Civil Engineering
        </p>
        <p className="text-[11px] text-muted-foreground/40">
          Southern Cross University
        </p>
      </div>
    </>
  );
}

export function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 flex h-9 w-9 items-center justify-center rounded-xl border bg-background shadow-sm md:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <button
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-4 rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
        <SidebarContent onNavigate={() => setMobileOpen(false)} />
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden h-screen w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <SidebarContent />
      </aside>
    </>
  );
}
