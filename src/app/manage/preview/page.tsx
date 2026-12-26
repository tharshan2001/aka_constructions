import type { Metadata } from "next";
import { PreviewPage } from "@/components/admin/PreviewPage";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

/** Shown inside the dashboard only (see SitePreview.tsx). Opened by itself it is an empty page. */
export default function ManagePreviewPage() {
  return <PreviewPage />;
}
