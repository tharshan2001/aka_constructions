"use client";

import { ExternalLink, KeyRound, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { clearToken } from "@/lib/admin-session";
import { withBase } from "@/lib/asset";
import { hrefFor } from "./nav";

export function Initials({ email }: { email: string }) {
  return (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback className="rounded-lg bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">{email.slice(0, 2).toUpperCase() || "…"}</AvatarFallback>
    </Avatar>
  );
}

/** What the account button opens, in the sidebar and in the phone header. */
export function AccountMenu({ email, side }: { email: string; side: "bottom" | "right" }) {
  return (
    <DropdownMenuContent side={side} align="end" className="w-56">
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
      <DropdownMenuItem asChild>
        <a href={hrefFor({ kind: "account" })}>
          <KeyRound /> Change password
        </a>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => clearToken("signed-out")}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}
