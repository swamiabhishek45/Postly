"use client";

import { Mic } from "lucide-react";
import { PageContainer } from "@/components/layout/page-header";
import { AppTitle, TitleTile } from "@/components/layout/app-title";
import { useOAuthResult } from "@/hooks/use-oauth-result";
import { LinkedInCard } from "./linkedin-card";
import { SETTINGS_SECTIONS, SettingsForm } from "./settings-form";

export function SettingsView() {
  useOAuthResult();

  return (
    <PageContainer className="max-w-6xl">
      <AppTitle
        lead={
          <>
            Your voice <TitleTile icon={Mic} color="#8b7cf6" />
          </>
        }
        rest="and how often you show up."
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[170px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ol className="sticky top-8 space-y-0.5 text-sm">
            {SETTINGS_SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex h-8 items-center rounded-lg px-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="app-enter flex min-w-0 flex-col gap-6">
          <SettingsForm />
          <LinkedInCard />
        </div>
      </div>
    </PageContainer>
  );
}
