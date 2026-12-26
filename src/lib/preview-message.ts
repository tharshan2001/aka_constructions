import type { PreviewId } from "@/components/admin/nav";

/** What the dashboard sends to its preview frame: the unsaved draft, and which part of the site to draw with it. */
export type PreviewMessage = { type: "aka-preview"; show: PreviewId; name: string; data: unknown; projectId?: number };
export const PREVIEW_READY = "aka-preview-ready";
