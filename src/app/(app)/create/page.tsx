import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateStudio } from "@/components/create/create-studio";

export const metadata: Metadata = { title: "New post" };

export default function CreatePage() {
  return (
    <Suspense>
      <CreateStudio />
    </Suspense>
  );
}
