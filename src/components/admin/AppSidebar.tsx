"use client";

import { ChevronsUpDown, ExternalLink, ImageIcon, Inbox, LayoutDashboard, Rocket } from "lucide-react";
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
import { withBase } from "@/lib/asset";
import { SECTIONS, hrefFor, type View } from "./nav";

type Props = { view: View; email: string; newLeads: number; editedSections: Set<string> };

export function AppSidebar({ view, email, newLeads, editedSections }: Props) {
  const { isMobile, setOpenMobile } = useSidebar();
  const initials = email.slice(0, 2).toUpperCase();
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
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "overview"} tooltip="Overview">
                  <a href={hrefFor({ kind: "overview" })} onClick={choose}>
                    <LayoutDashboard /> <span>Overview</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "leads"} tooltip="Quote requests">
                  <a href={hrefFor({ kind: "leads" })} onClick={choose}>
                    <Inbox /> <span>Quote requests</span>
                  </a>
                </SidebarMenuButton>
                {newLeads > 0 && <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground">{newLeads}</SidebarMenuBadge>}
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "media"} tooltip="Images">
                  <a href={hrefFor({ kind: "media" })} onClick={choose}>
                    <ImageIcon /> <span>Images</span>
                  </a>
                </SidebarMenuButton>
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
                    <a href={hrefFor({ kind: "content", name })} onClick={choose}>
                      <Icon /> <span>{title}</span>
                    </a>
                  </SidebarMenuButton>
                  {editedSections.has(name) && <SidebarMenuBadge aria-label="Has saved edits" className="text-sidebar-primary">•</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Release</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={view.kind === "publish"} tooltip="Publish">
                  <a href={hrefFor({ kind: "publish" })} onClick={choose}>
                    <Rocket /> <span>Publish</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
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
                    <span className="truncate text-sm font-medium">Editor</span>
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
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
