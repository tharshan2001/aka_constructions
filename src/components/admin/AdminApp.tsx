"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api, ApiError } from "@/lib/admin-api";
import { getToken, onSignedOut } from "@/lib/admin-session";
import { withBase } from "@/lib/asset";
import { AccountMenu, Initials } from "./AccountMenu";
import { AppSidebar, BottomNav } from "./AppSidebar";
import { ChangePassword } from "./ChangePassword";
import { ContentEditor } from "./ContentEditor";
import { ForgotPassword } from "./ForgotPassword";
import { LeadsPanel } from "./LeadsPanel";
import { LoginForm } from "./LoginForm";
import { PageFrame } from "./PageHeader";
import { Overview } from "./Overview";
import { PhotosPage } from "./PhotosPage";
import { ResetPassword } from "./ResetPassword";
import { isDirty, keepsDraft, setDirty } from "./dirty";
import { hrefFor, pageFor, parseHash, resetToken, type View } from "./nav";
import { useDashboard } from "./useDashboard";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function useHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash, () => "");
}

export function AdminApp() {
  const [email, setEmail] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // "checking" while we ask the server whether a saved token still works, "login" to show the sign-in screen.
  const [phase, setPhase] = useState<"checking" | "login" | "forgot" | "in">("checking");
  const [typedEmail, setTypedEmail] = useState("");
  const [notice, setNotice] = useState<string | undefined>();
  const hash = useHash();
  const view = useMemo(() => parseHash(hash), [hash]);
  const data = useDashboard(email !== null);
  const firstView = useRef(true);
  const page = pageKey(view);
  const title = titleFor(view);

  useEffect(() => {
    // No saved token takes the same path as a rejected one, so the screen is chosen in one place.
    (getToken() ? api.me() : Promise.reject(new ApiError(401, "unauthorized")))
      .then((me) => {
        setEmail(me.email);
        setPhase("in");
      })
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) setPhase("login");
        else setProblem(error instanceof Error ? error.message : "Something went wrong.");
      });
  }, []);

  // A rejected token (it expired, or the editor was removed) comes back here from any page.
  useEffect(
    () =>
      onSignedOut((reason) => {
        setEmail(null);
        setNotice(reason === "signed-out" ? "You are signed out." : "Your session ended. Sign in again to carry on.");
        setPhase("login");
      }),
    [],
  );

  // Each page sets its own tab title. After a page change, focus moves to the page heading (once it exists) so keyboard and screen reader users start at the top.
  useEffect(() => {
    document.title = `${title} · Site dashboard`;
    document.getElementById("page-scroll")?.scrollTo({ top: 0 });
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    let tries = 0;
    const timer = setInterval(() => {
      const heading = document.getElementById("page-title");
      if (heading) {
        heading.focus({ preventScroll: true });
        clearInterval(timer);
      } else if (++tries > 30) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [page, title]);

  const enter = (who: string) => {
    setNotice(undefined);
    setEmail(who);
    setPhase("in");
  };

  const reset = resetToken(hash);
  if (reset) {
    // Leaving also takes the used link out of the address bar.
    const leave = (next: () => void) => {
      window.history.replaceState(null, "", hrefFor({ kind: "overview" }));
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      next();
    };
    return (
      <ResetPassword
        key={reset}
        token={reset}
        onSignedIn={(who) => leave(() => enter(who))}
        onAskAgain={() => leave(() => setPhase("forgot"))}
        onSignIn={(message) =>
          leave(() => {
            setNotice(message);
            setPhase("login");
          })
        }
      />
    );
  }

  if (problem) {
    return (
      <main className="mx-auto grid max-w-lg gap-4 px-4 py-16">
        <h1 className="text-2xl font-bold tracking-tight">Site dashboard</h1>
        <Alert variant="destructive">
          <AlertTitle>Cannot open the dashboard</AlertTitle>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      </main>
    );
  }

  if (phase === "login") {
    return (
      <LoginForm
        notice={notice}
        onSignedIn={enter}
        onForgot={(typed) => {
          setNotice(undefined);
          setTypedEmail(typed);
          setPhase("forgot");
        }}
      />
    );
  }

  if (phase === "forgot") return <ForgotPassword initialEmail={typedEmail} onBack={() => setPhase("login")} />;

  const signedIn = email !== null;
  const newLeads = data.leadCounts?.new ?? 0;

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider className="h-svh min-h-0 overflow-hidden">
        <AppSidebar view={view} email={email ?? ""} newLeads={newLeads} />
        <SidebarInset className="h-svh min-h-0 min-w-0 overflow-hidden bg-secondary/40">
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-4 md:hidden">
            <a href={hrefFor({ kind: "overview" })} className="flex min-h-11 items-center gap-2 font-display text-sm font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={withBase("/logo-mark.png")} alt="" className="size-8 rounded-md bg-sidebar object-contain p-1" /> AKA Construction
            </a>
            <DropdownMenu>
              <DropdownMenuTrigger className="grid size-11 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Your account">
                <Initials email={email ?? ""} />
              </DropdownMenuTrigger>
              <AccountMenu email={email ?? ""} side="bottom" />
            </DropdownMenu>
          </header>
          {/* Ebee admin shell: one screen tall, header fixed, and each page owns its own scrolling body and pinned footer. */}
          <main id="main-content" className="flex min-h-0 flex-1 flex-col px-4 pt-4 md:px-6 md:pt-6">
            <div id="page" className="flex min-h-0 w-full flex-1 flex-col">
              {!signedIn ? (
                <div aria-busy="true" className="grid gap-4">
                  <Skeleton className="h-8 w-56" />
                  <Skeleton className="h-64 w-full" />
                </div>
              ) : (
                <>
                  {view.kind === "overview" && <Overview data={data} />}
                  {view.kind === "leads" && <LeadsPanel id={view.id} onChanged={data.reload} />}
                  {view.kind === "media" && <PhotosPage />}
                  {view.kind === "account" && (
                    <PageFrame title="Change password" description="Choose a new password for your dashboard sign-in. Other devices are signed out when you save.">
                      <ChangePassword email={email} />
                    </PageFrame>
                  )}
                  {view.kind === "content" && <ContentEditor key={`${view.name}/${view.part ?? ""}`} name={view.name} part={view.part} item={view.item} data={data} />}
                </>
              )}
            </div>
          </main>
          <BottomNav view={view} newLeads={newLeads} />
        </SidebarInset>
        <LeaveGuard />
        <Toaster richColors closeButton position="top-center" visibleToasts={3} />
      </SidebarProvider>
    </TooltipProvider>
  );
}

/** Asks before a link throws away unsaved edits. */
function LeaveGuard() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!isDirty() || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href^='#/']");
      const href = link?.getAttribute("href");
      if (!href || href === window.location.hash || keepsDraft(window.location.hash, href)) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>You have changes on this page that are not saved. If you leave now, they are lost.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setTarget(null)}>
            Stay and keep editing
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              const next = target;
              setTarget(null);
              setDirty(false);
              if (next) window.location.hash = next;
            }}
          >
            Leave and lose changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function titleFor(view: View) {
  if (view.kind === "overview") return "Overview";
  if (view.kind === "leads") return "Quote requests";
  if (view.kind === "media") return "Photos";
  if (view.kind === "account") return "Change password";
  return pageFor(view.name, view.part).title;
}

/** Opening another request is not a new page: the list keeps its place. */
const pageKey = (view: View) => (view.kind === "leads" ? "leads" : hrefFor(view));
