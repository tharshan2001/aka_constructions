"use client";

import { Building2, ChevronsUpDown, House, ImageIcon, Inbox, PanelTop, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail } from "@/components/ui/sidebar";
import { withBase } from "@/lib/asset";
import { AccountMenu, Initials } from "./AccountMenu";
import { nameFromEmail } from "./format";
import { ON_THE_PAGE, hrefFor, hrefOf, type View } from "./nav";

type MenuItem = { id: string; title: string; short: string; icon: LucideIcon; href: string; active: (view: View) => boolean };

const MENU: MenuItem[] = [
  { id: "overview", title: "Overview", short: "Home", icon: House, href: hrefFor({ kind: "overview" }), active: (v) => v.kind === "overview" },
  { id: "leads", title: "Requests", short: "Requests", icon: Inbox, href: hrefFor({ kind: "leads" }), active: (v) => v.kind === "leads" },
  { id: "projects", title: "Projects", short: "Projects", icon: Building2, href: hrefFor({ kind: "content", name: "projects" }), active: (v) => v.kind === "content" && v.name === "projects" },
  { id: "website", title: "Website", short: "Website", icon: PanelTop, href: hrefOf(ON_THE_PAGE[0]), active: (v) => v.kind === "content" && v.name !== "projects" },
  { id: "media", title: "Photos", short: "Photos", icon: ImageIcon, href: hrefFor({ kind: "media" }), active: (v) => v.kind === "media" },
];

type Props = { view: View; email: string; newLeads: number };

/** Computers: the menu down the left. Phones use BottomNav instead. */
export function AppSidebar({ view, email, newLeads }: Props) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Site dashboard">
              <a href={hrefFor({ kind: "overview" })}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={withBase("/logo-mark.png")} alt="" className="size-8 shrink-0 rounded-md bg-white/10 object-contain p-1" />
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-display text-sm font-bold">AKA Construction</span>
                  <span className="truncate text-xs text-sidebar-foreground/70">Site dashboard</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="Dashboard">
          <SidebarGroup>
            <SidebarMenu>
              {MENU.map(({ id, title, icon: Icon, href, active }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton asChild isActive={active(view)} tooltip={title} className="h-10">
                    <a href={href} aria-current={active(view) ? "page" : undefined}>
                      <Icon /> <span>{title}</span>
                    </a>
                  </SidebarMenuButton>
                  {id === "leads" && newLeads > 0 && (
                    <SidebarMenuBadge className="top-2.5 bg-sidebar-primary text-sidebar-primary-foreground peer-hover/menu-button:text-sidebar-primary-foreground peer-data-[active=true]/menu-button:text-sidebar-primary-foreground">
                      {newLeads}
                      <span className="sr-only"> new</span>
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={email} className="data-[state=open]:bg-sidebar-accent">
                  <Initials email={email} />
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">{email ? nameFromEmail(email) : "Signing in"}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">{email}</span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <AccountMenu email={email} side="right" />
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** Phones: the same five pages, within reach of a thumb. */
export function BottomNav({ view, newLeads }: Omit<Props, "email">) {
  return (
    <nav aria-label="Dashboard" className="grid shrink-0 grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      {MENU.map(({ id, short, icon: Icon, href, active }) => (
        <a
          key={id}
          href={href}
          aria-current={active(view) ? "page" : undefined}
          className={`grid min-h-14 content-center justify-items-center gap-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${active(view) ? "font-semibold text-primary" : "text-muted-foreground"}`}
        >
          <span className="relative">
            <Icon className="size-5" aria-hidden="true" />
            {id === "leads" && newLeads > 0 && (
              <span className="absolute -right-3 -top-1.5 min-w-4 rounded bg-primary px-1 text-center text-[11px] font-semibold leading-4 text-primary-foreground">
                {newLeads}
                <span className="sr-only"> new</span>
              </span>
            )}
          </span>
          {short}
        </a>
      ))}
    </nav>
  );
}
