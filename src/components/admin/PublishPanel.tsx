"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { withBase } from "@/lib/asset";
import { PageHeader } from "./PageHeader";
import { PublishDialog } from "./PublishDialog";
import { SECTIONS } from "./nav";
import { dateTime, timeAgo } from "./format";
import type { Dashboard } from "./useDashboard";

/** The site rebuilds for a few minutes after Publish; we cannot see the build, so we say so honestly. */
const BUILD_WINDOW_MS = 4 * 60 * 1000;

export function PublishPanel({ data }: { data: Dashboard }) {
  const { lastPublish, pending } = data;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const updating = !!lastPublish && now - new Date(lastPublish.at).getTime() < BUILD_WINDOW_MS;
  const titles = pending.map((name) => SECTIONS.find((s) => s.name === name)?.title ?? name);

  return (
    <div>
      <PageHeader title="Publish" description="Saving stores your changes. Publishing puts them on the public website." />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {updating ? <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" /> : <CheckCircle2 className="size-4 text-muted-foreground" aria-hidden="true" />}
            {lastPublish === undefined ? "Checking the website" : updating ? "The website is updating" : lastPublish ? "The website is up to date with your last publish" : "Nothing published from here yet"}
          </CardTitle>
          <CardDescription aria-live="polite">
            {lastPublish === undefined
              ? ""
              : lastPublish
                ? updating
                  ? `Started ${timeAgo(lastPublish.at, now)}. It usually takes 2 to 4 minutes, then refresh the website to see it.`
                  : `Last published ${timeAgo(lastPublish.at, now)} (${dateTime(lastPublish.at)}) by ${lastPublish.by}.`
                : "Press Publish once you are happy with your saved changes."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {data.content === null ? null : titles.length > 0 ? (
            <>
              <p className="font-medium">Saved changes waiting to go live</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                {titles.map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted-foreground">No saved text changes are waiting.</p>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          <PublishDialog data={data}>
            <Button>
              <Rocket /> Publish
            </Button>
          </PublishDialog>
          <Button variant="outline" asChild>
            <a href={withBase("/")} target="_blank" rel="noreferrer">
              <ExternalLink /> View website
            </a>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
