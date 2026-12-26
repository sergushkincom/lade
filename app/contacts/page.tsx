import type { Metadata } from "next";

import { QuietPage } from "@/components/pages/quiet-page";

export const metadata: Metadata = { title: "Contacts" };

export default function ContactsPage() {
  return (
    <QuietPage
      title="Contacts"
      body="There is no address book yet. Type an email on the transfer when you want to remember who it was for."
    />
  );
}
