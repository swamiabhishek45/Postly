import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { TemplateIcon } from "@/components/templates/template-icon";
import { TEMPLATES } from "@/lib/templates";
import { EVENT_TYPE_LABELS, POST_FORMAT_LABELS, POST_LENGTH_LABELS, TONE_LABELS, WRITING_STYLE_LABELS } from "@/lib/validations/post-form";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Templates"
        description="Each template sets the event type, writing preferences and guiding prompts. You always write the actual experience."
      />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((template) => {
          const meta = [
            template.preferences.format && template.preferences.format !== "auto" && POST_FORMAT_LABELS[template.preferences.format],
            EVENT_TYPE_LABELS[template.eventType],
            template.preferences.style && WRITING_STYLE_LABELS[template.preferences.style],
            template.preferences.tone && TONE_LABELS[template.preferences.tone],
            template.preferences.length && POST_LENGTH_LABELS[template.preferences.length],
          ].filter((m): m is string => Boolean(m));
          return (
            <li key={template.slug}>
              <Link
                href={`/create?template=${template.slug}`}
                className="group flex h-full flex-col gap-4 rounded-xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-foreground/20 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
                  <TemplateIcon icon={template.icon} className="size-4 text-foreground/70" />
                </span>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-sm font-medium">{template.name}</span>
                  <span className="text-[13px] leading-5 text-muted-foreground">{template.description}</span>
                </span>
                <span className="flex items-end justify-between gap-2">
                  <span className="flex flex-wrap gap-1">
                    {meta.map((m) => (
                      <span key={m} className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">
                        {m}
                      </span>
                    ))}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </PageContainer>
  );
}
