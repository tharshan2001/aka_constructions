import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = {
  title: "Site dashboard",
  robots: { index: false, follow: false },
};

export default function ManagePage() {
  return <AdminApp />;
}
