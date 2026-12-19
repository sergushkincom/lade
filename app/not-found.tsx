import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 outline-none">
      <Logo />
      <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="text-sm text-muted-foreground">The address is wrong, or the transfer was never created.</p>
      <Button variant="outline" className="w-fit" asChild>
        <Link href="/">New transfer</Link>
      </Button>
    </main>
  );
}
