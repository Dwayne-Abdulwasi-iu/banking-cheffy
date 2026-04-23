import { redirect } from "next/navigation";

export default function SecurityRedirectPage() {
  // Redirect to the main settings page and preselect security tab via query
  redirect("/settings?tab=security");
}
