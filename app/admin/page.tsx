import type { Metadata } from "next";
import { configured, local } from "@/lib/ankauf/store";
import { listLeads } from "./actions";
import { Inbox, Login } from "./Inbox";

export const metadata: Metadata = {
  title: "Ankaufsanfragen",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin" },
};

export default async function AdminPage() {
  const result = await listLeads({ query: "", status: "", page: 0 }).catch(() => "error" as const);
  return (
    <section className="min-h-screen bg-[#f3f6fb] px-4 pt-28 pb-20 text-[#101d36] sm:px-8">
      {result === "error" ? (
        <p role="alert" className="text-center">Anfragen konnten nicht geladen werden. Bitte laden Sie die Seite neu.</p>
      ) : result ? (
        <Inbox initial={result} local={local} />
      ) : (
        <Login local={local} configured={configured} />
      )}
    </section>
  );
}
