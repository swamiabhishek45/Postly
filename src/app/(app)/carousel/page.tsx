import type { Metadata } from "next";
import { Suspense } from "react";
import { CarouselStudio } from "@/components/carousel/carousel-studio";

export const metadata: Metadata = { title: "Carousels" };

export default function CarouselPage() {
  return (
    <Suspense>
      <CarouselStudio />
    </Suspense>
  );
}
