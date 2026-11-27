import { redirect } from "next/navigation";

/** Settings moved into the account window (avatar → Manage account → Preferences). Old links land on Home. */
export default function SettingsPage() {
  redirect("/dashboard");
}
