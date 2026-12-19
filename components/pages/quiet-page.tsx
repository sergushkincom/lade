import Link from "next/link";

import { AppShell } from "@/components/shell/app-shell";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export function QuietPage({ title, body }: { title: string; body: string }) {
  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-lg flex-col px-4 py-10">
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle as="h1">{title}</EmptyTitle>
            <EmptyDescription>{body}</EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" asChild>
            <Link href="/">New transfer</Link>
          </Button>
        </Empty>
      </div>
    </AppShell>
  );
}
