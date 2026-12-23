import { redirect } from "next/navigation";
import { getAuthenticatedUsername } from "@/lib/authServer";
import { isAuthEnabled } from "@/lib/auth";
import { ClinicalScribeApp } from "@/components/ClinicalScribeApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (isAuthEnabled()) {
    const username = await getAuthenticatedUsername();
    if (!username) {
      redirect("/login");
    }
  }
  return <ClinicalScribeApp />;
}
