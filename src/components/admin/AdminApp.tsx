"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api, ApiError } from "@/lib/admin-api";
import { AppSidebar } from "./AppSidebar";
import { ContentEditor } from "./ContentEditor";
import { LeadsPanel } from "./LeadsPanel";
import { MediaLibrary } from "./MediaLibrary";
import { PageHeader } from "./PageHeader";
import { Overview } from "./Overview";
import { PublishPanel } from "./PublishPanel";
import { SECTIONS, hrefFor, parseHash, type View } from "./nav";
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
  const hash = useHash();
  const view = useMemo(() => parseHash(hash), [hash]);
  const data = useDashboard(email !== null);

  useEffect(() => {
    api
      .me()
      .then((me) => setEmail(me.email))
      .catch((error) =>
        setProblem(
          error instanceof ApiError && error.status === 401
            ? "You are not signed in, or your email is not on the editors list. Ask the site owner to add you."
            : error instanceof Error
              ? error.message
              : "Something went wrong.",
        ),
      );
  }, []);

  // Each page sets its own tab title; move focus to the page heading region for keyboard and screen reader users.
  useEffect(() => {
    document.title = `${titleFor(view)} · Site dashboard`;
    document.getElementById("page")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [view]);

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
  if (!email) {
    return (
      <main className="mx-auto grid max-w-5xl gap-4 px-4 py-16" aria-busy="true">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full" />
      </main>
    );
  }

  const newLeads = data.leads?.filter((l) => l.status === "new").length ?? 0;
  const edited = new Set(data.content?.filter((c) => c.source === "database").map((c) => c.name));

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider>
        <AppSidebar view={view} email={email} newLeads={newLeads} editedSections={edited} />
        <SidebarInset className="min-w-0 bg-secondary/40">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Crumbs view={view} />
          </header>
          <div id="page" tabIndex={-1} className="mx-auto w-full max-w-4xl p-4 outline-none sm:p-6 lg:p-8">
            {view.kind === "overview" && <Overview data={data} email={email} />}
            {view.kind === "leads" && <LeadsPanel />}
            {view.kind === "media" && (
              <>
                <PageHeader title="Images" description="Photos you upload here can be used in any image field. New photos go live on the next Publish." />
                <MediaLibrary />
              </>
            )}
            {view.kind === "publish" && <PublishPanel />}
            {view.kind === "content" && <ContentEditor key={view.name} name={view.name} />}
          </div>
        </SidebarInset>
        <Toaster richColors position="bottom-right" />
      </SidebarProvider>
    </TooltipProvider>
  );
}

function titleFor(view: View) {
  if (view.kind === "overview") return "Overview";
  if (view.kind === "leads") return "Quote requests";
  if (view.kind === "media") return "Images";
  if (view.kind === "publish") return "Publish";
  return SECTIONS.find((s) => s.name === view.name)?.title ?? "Content";
}

function Crumbs({ view }: { view: View }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden sm:block">
          {view.kind === "overview" ? <BreadcrumbPage>Dashboard</BreadcrumbPage> : <BreadcrumbLink href={hrefFor({ kind: "overview" })}>Dashboard</BreadcrumbLink>}
        </BreadcrumbItem>
        {view.kind !== "overview" && (
          <>
            <BreadcrumbSeparator className="hidden sm:block" />
            {view.kind === "content" && (
              <>
                <BreadcrumbItem className="hidden sm:block">Website content</BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:block" />
              </>
            )}
            <BreadcrumbItem>
              <BreadcrumbPage>{titleFor(view)}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
