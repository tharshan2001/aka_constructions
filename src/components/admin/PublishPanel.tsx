"use client";

import { useEffect, useState } from "react";
import { Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "./PageHeader";
import { api, ApiError } from "@/lib/admin-api";

export function PublishPanel() {
  const [last, setLast] = useState<{ at: string; by: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.lastPublish().then(setLast).catch(() => {});
  }, []);

  async function publish() {
    setBusy(true);
    setNotice(null);
    try {
      const result = await api.publish();
      setLast({ at: result.startedAt, by: "you" });
      toast.success("Publishing started. The website updates in a minute or two.");
    } catch (error) {
      if (error instanceof ApiError && error.code === "cooldown") {
        setNotice(`A publish just started. You can publish again in ${Math.ceil((error.retryAfterSeconds ?? 300) / 60)} minute(s).`);
      } else if (error instanceof ApiError && error.code === "publish_not_configured") {
        setNotice("Publishing is not set up yet. The site owner needs to add the deploy hook (see docs/deploy.md).");
      } else if (error instanceof ApiError && error.code === "build_not_started") {
        setNotice("The build could not be started. Nothing changed, so you can try again. If it keeps failing, tell the site owner.");
      } else {
        toast.error(error instanceof Error ? error.message : "Publish failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
    <PageHeader title="Publish" description="Put your saved changes on the public website." />
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="text-base">Publish to the website</CardTitle>
        <CardDescription>
          Saving only stores your changes. Publish rebuilds the public site from everything you saved. Content is checked again during the build, so a
          bad edit cannot break the live site.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          {last ? `Last published ${new Date(last.at).toLocaleString()} by ${last.by}.` : "Not published from this dashboard yet."}
        </p>
        {notice && (
          <Alert>
            <AlertTitle>Not published</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={publish} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Rocket />} Publish
        </Button>
      </CardFooter>
    </Card>
    </div>
  );
}
