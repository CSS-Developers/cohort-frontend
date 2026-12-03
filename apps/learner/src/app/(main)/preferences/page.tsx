import { redirect } from "next/navigation";

// Preferences became part of Settings (§19.1). Kept so old links still work.
export default function PreferencesPage() {
  redirect("/settings");
}
