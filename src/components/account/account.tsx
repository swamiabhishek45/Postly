"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import { UserButton, useClerk } from "@clerk/nextjs";
import { SettingsForm } from "@/components/settings/settings-form";
import { LINKEDIN_POST_SCOPE } from "@/lib/linkedin/scopes";

/**
 * Settings live in Clerk's account window ("Manage account"), not on a page of their own:
 * - Clerk's own Connected accounts list already holds LinkedIn. Asking it for the posting scope
 *   makes Clerk show "Reconnect" there whenever the token can't post, so no second LinkedIn section.
 * - Writing preferences are a custom "Preferences" page in the same window.
 */
const OAUTH_SCOPES = { linkedin_oidc: [LINKEDIN_POST_SCOPE] };
const PREFERENCES = { label: "Preferences", url: "preferences" } as const;

function PreferencesIcon() {
  return <SlidersHorizontal className="size-4" />;
}

function PreferencesPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[17px] font-semibold tracking-[-0.01em]">Preferences</h1>
        <p className="text-sm text-muted-foreground">Your name on previews, your voice, and the defaults every new post starts with.</p>
      </div>
      <SettingsForm />
    </div>
  );
}

/** The avatar button. Its menu's "Manage account" holds the profile, LinkedIn and Preferences. */
export function AccountButton() {
  return (
    <UserButton userProfileProps={{ additionalOAuthScopes: OAUTH_SCOPES }}>
      <UserButton.UserProfilePage label={PREFERENCES.label} url={PREFERENCES.url} labelIcon={<PreferencesIcon />}>
        <PreferencesPage />
      </UserButton.UserProfilePage>
    </UserButton>
  );
}

type AccountPage = "account" | "preferences";

const AccountContext = createContext<(page?: AccountPage) => void>(() => {});

/** Opens the account window from anywhere, e.g. straight to Preferences from the weekly goal. */
export function useOpenAccount() {
  return useContext(AccountContext);
}

/**
 * Opening the window from code bypasses <UserButton>, so this passes the Preferences page itself:
 * Clerk hands over an empty element for it, and the form is portalled in (keeping app context).
 */
export function AccountProvider({ children }: { children: React.ReactNode }) {
  const clerk = useClerk();
  const [page, setPage] = useState<HTMLDivElement | null>(null);
  const [icon, setIcon] = useState<HTMLDivElement | null>(null);

  const open = useCallback(
    (to: AccountPage = "account") => {
      clerk.openUserProfile({
        additionalOAuthScopes: OAUTH_SCOPES,
        __experimental_startPath: to === "preferences" ? `/${PREFERENCES.url}` : undefined,
        customPages: [
          {
            ...PREFERENCES,
            mount: setPage,
            unmount: () => setPage(null),
            mountIcon: setIcon,
            unmountIcon: () => setIcon(null),
          },
        ],
      });
    },
    [clerk],
  );

  return (
    <AccountContext.Provider value={open}>
      {children}
      {page ? createPortal(<PreferencesPage />, page) : null}
      {icon ? createPortal(<PreferencesIcon />, icon) : null}
    </AccountContext.Provider>
  );
}
