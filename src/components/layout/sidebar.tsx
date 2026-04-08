"use client";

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
} from "lucide-react";
import { TokenUsage } from "./token-usage";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/scraper", label: "Scraper", icon: Globe },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { userEmail } = useAuth();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  }

  return (
    <aside className="flex h-screen w-[260px] flex-col border-r border-sidebar-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <BookOpen className="h-4 w-4 text-primary" />
        </div>
        <div>
          <span className="text-[15px] font-semibold tracking-tight text-sidebar-foreground">
            Study Companion
          </span>
        </div>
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
            <button
              onClick={handleSignOut}
              className="ml-2 rounded-md p-1.5 text-muted-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <p className="mt-1 text-[11px] font-medium text-muted-foreground/60">
          Civil Engineering
        </p>
        <p className="text-[11px] text-muted-foreground/40">
          Southern Cross University
        </p>
      </div>
    </aside>
  );
}
