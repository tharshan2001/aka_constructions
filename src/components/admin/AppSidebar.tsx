"use client";

import { ChevronsUpDown, ExternalLink, ImageIcon, Inbox, LayoutDashboard, LogOut, Rocket } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { clearToken } from "@/lib/admin-session";
import { withBase } from "@/lib/asset";
import { nameFromEmail } from "./format";
import { SECTIONS, SETTINGS_PARTS, hrefFor, type View } from "./nav";

type Props = { view: View; email: string; newLeads: number; pending: Set<string>; pendingCount: number };

export function AppSidebar({ view, email, newLeads, pending, pendingCount }: Props) {
  const { isMobile, setOpenMobile } = useSidebar();
  const initials = email.slice(0, 2).toUpperCase() || "…";
  const displayName = email ? nameFromEmail(email) : "Signing in";
  // On a phone the sidebar is a drawer: close it after choosing a page.
  const choose = () => isMobile && setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Site dashboard">
              <a href={hrefFor({ kind: "overview" })} onClick={choose}>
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
        <nav aria-label="Dashboard" className="contents">
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "overview"} tooltip="Overview">
                  <a href={hrefFor({ kind: "overview" })} onClick={choose} aria-current={view.kind === "overview" ? "page" : undefined}>
                    <LayoutDashboard /> <span>Overview</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "leads"} tooltip="Quote requests">
                  <a href={hrefFor({ kind: "leads" })} onClick={choose} aria-current={view.kind === "leads" ? "page" : undefined}>
                    <Inbox /> <span>Quote requests</span>
                  </a>
                </SidebarMenuButton>
                {newLeads > 0 && <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground">{newLeads}</SidebarMenuBadge>}
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "media"} tooltip="Images">
                  <a href={hrefFor({ kind: "media" })} onClick={choose} aria-current={view.kind === "media" ? "page" : undefined}>
                    <ImageIcon /> <span>Images</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "publish"} tooltip="Publish">
                  <a href={hrefFor({ kind: "publish" })} onClick={choose} aria-current={view.kind === "publish" ? "page" : undefined}>
                    <Rocket /> <span>Publish</span>
                  </a>
                </SidebarMenuButton>
                {pendingCount > 0 && <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground">{pendingCount}</SidebarMenuBadge>}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Website content</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {SECTIONS.map(({ name, title, icon: Icon }) => (
                <SidebarMenuItem key={name}>
                  <SidebarMenuButton asChild isActive={view.kind === "content" && view.name === name} tooltip={title}>
                    <a href={hrefFor({ kind: "content", name })} onClick={choose} aria-current={view.kind === "content" && view.name === name ? "page" : undefined}>
                      <Icon /> <span>{title}</span>
                    </a>
                  </SidebarMenuButton>
                  {pending.has(name) && <SidebarMenuBadge className="text-xs font-medium text-sidebar-primary">Unpublished</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>
            Company & pages{pending.has("settings") && <span className="ml-2 text-xs font-medium text-sidebar-primary">Unpublished</span>}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {SETTINGS_PARTS.map(({ id, title, icon: Icon }) => {
                const active = view.kind === "content" && view.name === "settings" && view.part === id;
                return (
                  <SidebarMenuItem key={id}>
                    <SidebarMenuButton asChild isActive={active} tooltip={title}>
                      <a href={hrefFor({ kind: "content", name: "settings", part: id })} onClick={choose} aria-current={active ? "page" : undefined}>
                        <Icon /> <span>{title}</span>
                      </a>
                    </SidebarMenuButton>
                                      </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={email} className="data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">{displayName}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">{email}</span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-xs text-muted-foreground">Signed in as</span>
                  <span className="block truncate text-sm">{email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <a href={withBase("/")} target="_blank" rel="noreferrer">
                    <ExternalLink /> View website
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => clearToken("signed-out")}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
