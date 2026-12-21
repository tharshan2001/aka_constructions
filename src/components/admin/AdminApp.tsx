"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { ContentEditor } from "./ContentEditor";
import { LeadsPanel } from "./LeadsPanel";
import { PublishPanel } from "./PublishPanel";
import { humanize } from "./SchemaForm";
import { api, ApiError } from "@/lib/admin-api";

const SECTIONS = ["settings", "services", "projects", "stats", "process", "testimonials"] as const;

export function AdminApp() {
  const [email, setEmail] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Site dashboard</h1>
        {email && <p className="text-sm text-muted-foreground">Signed in as {email}</p>}
      </header>

      {problem ? (
        <Alert variant="destructive">
          <AlertTitle>Cannot open the dashboard</AlertTitle>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : !email ? (
        <Skeleton className="h-96 w-full" aria-label="Loading" />
      ) : (
        <Tabs defaultValue="leads">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="leads">Quote requests</TabsTrigger>
            <TabsTrigger value="content">Website content</TabsTrigger>
            <TabsTrigger value="publish">Publish</TabsTrigger>
          </TabsList>
          <TabsContent value="leads">
            <LeadsPanel />
          </TabsContent>
          <TabsContent value="content">
            <ContentTabs />
          </TabsContent>
          <TabsContent value="publish">
            <PublishPanel />
          </TabsContent>
        </Tabs>
      )}
      <Toaster richColors position="bottom-right" />
    </main>
  );
}

function ContentTabs() {
  return (
    <Tabs defaultValue={SECTIONS[0]} orientation="vertical" className="grid gap-4 md:grid-cols-[12rem_1fr]">
      <TabsList className="h-auto flex-row flex-wrap justify-start md:flex-col md:items-stretch">
        {SECTIONS.map((name) => (
          <TabsTrigger key={name} value={name} className="justify-start">
            {humanize(name)}
          </TabsTrigger>
        ))}
      </TabsList>
      <div>
        {SECTIONS.map((name) => (
          <TabsContent key={name} value={name} className="mt-0">
            <ContentEditor name={name} />
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}
