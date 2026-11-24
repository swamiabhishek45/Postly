import type { Metadata } from "next";
import { PublishedView } from "@/components/published/published-view";

export const metadata: Metadata = { title: "Published posts" };

export default function PublishedPage() {
  return <PublishedView />;
}
