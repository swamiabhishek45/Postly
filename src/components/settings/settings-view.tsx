"use client";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { useOAuthResult } from "@/hooks/use-oauth-result";
import { AppearanceCard } from "./appearance-card";
import { IntegrationsCard } from "./integrations-card";
import { LinkedInCard } from "./linkedin-card";
import { SettingsForm } from "./settings-form";

export function SettingsView() {
  useOAuthResult();

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader title="Settings" description="Your profile, writing defaults and connected accounts." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <SettingsForm />
        <div className="flex flex-col gap-6">
          <LinkedInCard />
          <AppearanceCard />
          <IntegrationsCard />
        </div>
      </div>
    </PageContainer>
  );
}
