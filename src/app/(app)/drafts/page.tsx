import type { Metadata } from "next";
import { DraftsView } from "@/components/drafts/drafts-view";

export const metadata: Metadata = { title: "My drafts" };

export default function DraftsPage() {
  return <DraftsView />;
}
