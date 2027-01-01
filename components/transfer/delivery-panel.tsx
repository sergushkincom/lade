"use client";

import { Link2Icon, MailIcon, SendIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { expiresAtFrom, formatDay } from "@/lib/transfers/format";
import { EXPIRY_OPTIONS, REGIONS, type DeliveryMode, type ExpiryId, type NotifyMode, type RegionId } from "@/lib/transfers/types";
import { cn } from "@/lib/utils";

export type DeliveryOptions = {
  from: string;
  title: string;
  message: string;
  recipients: string[];
  delivery: DeliveryMode;
  expiry: ExpiryId;
  passwordEnabled: boolean;
  password: string;
  e2ee: boolean;
  downloadLimit: string;
  notify: NotifyMode;
  region: RegionId;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const notifyLabel: Record<NotifyMode, string> = {
  off: "Off",
  first: "First download",
  each: "Every download",
};

export function DeliveryPanel({
  options,
  onChange,
  onSubmit,
  disabled,
  sending,
  part = "all",
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
  onSubmit: () => void;
  disabled: boolean;
  sending: boolean;
  /** all = desktop column. email = the letter. options = the delivery rows. */
  part?: "all" | "email" | "options";
}) {
  const showEmail = part === "all" || part === "email";
  const showOptions = part === "all" || part === "options";

  return (
    <form
      className={cn(
        "flex flex-col",
        part === "all" && "border-t border-border pt-5 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-2 lg:flex lg:max-h-[calc(100dvh-12rem)] lg:flex-col lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8",
        part === "email" && "gap-4",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {part === "all" || part === "options" ? (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium">Delivery</h2>
          {part === "options" ? (
            <button
              type="button"
              className="focus-ring rounded-sm text-sm text-muted-foreground"
              aria-label={options.delivery === "email" ? "Switch to link delivery" : "Switch to email delivery"}
              onClick={() => onChange({ delivery: options.delivery === "email" ? "link" : "email" })}
            >
              {options.delivery === "email" ? "Email" : "Link"}
            </button>
          ) : null}
        </div>
      ) : null}
      {part === "all" ? (
        <ToggleGroup
          type="single"
          value={options.delivery}
          onValueChange={(value) => {
            if (value === "email" || value === "link") onChange({ delivery: value });
          }}
          className="mt-4 grid w-full grid-cols-2 gap-0 border-b border-border"
          aria-label="How to deliver"
        >
          <ToggleGroupItem
            value="email"
            className="h-9 w-full rounded-none! border-b-2 border-transparent bg-transparent text-muted-foreground shadow-none data-[state=on]:border-foreground data-[state=on]:bg-transparent data-[state=on]:text-foreground data-[state=on]:shadow-none"
          >
            <MailIcon data-icon="inline-start" />
            Email
          </ToggleGroupItem>
          <ToggleGroupItem
            value="link"
            className="h-9 w-full rounded-none! border-b-2 border-transparent bg-transparent text-muted-foreground shadow-none data-[state=on]:border-foreground data-[state=on]:bg-transparent data-[state=on]:text-foreground data-[state=on]:shadow-none"
          >
            <Link2Icon data-icon="inline-start" />
            Link
          </ToggleGroupItem>
        </ToggleGroup>
      ) : null}
      <div className={cn(part === "all" && "lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1")}>
        {showEmail ? <EmailFields options={options} onChange={onChange} /> : null}
        {showOptions ? <OptionRows options={options} onChange={onChange} /> : null}
      </div>
      {part === "all" ? (
        <div className="lg:shrink-0 lg:border-t lg:border-border lg:bg-background lg:pt-3">
          <p className="mt-5 text-xs leading-5 text-muted-foreground lg:mt-0">
            Files stay on this computer until you press Send.
            {" "}
            {options.passwordEnabled
              ? "Recipients need the password and the link."
              : "Anyone with the link can download until it expires."}
          </p>
          <Button type="submit" disabled={disabled || sending} className="relative z-30 mt-3 hidden h-10 w-full lg:inline-flex">
            {sending ? "Sending" : "Send transfer"}
            <SendIcon data-icon="inline-end" />
          </Button>
        </div>
      ) : null}
      {part === "options" ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Files stay on this computer until you press Send.
        </p>
      ) : null}
    </form>
  );
}

function EmailFields({
  options,
  onChange,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
}) {
  return (
    <div className="mt-5 flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="to" className="text-sm text-muted-foreground">
          To
        </label>
        {options.delivery === "link" ? (
          <p className="text-base leading-snug font-medium tracking-[-0.02em]">Anyone with the link</p>
        ) : options.recipients.length > 0 ? (
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-base leading-snug font-medium tracking-[-0.02em] break-words">{options.recipients[0]}</p>
            <button
              type="button"
              className="focus-ring shrink-0 rounded-sm text-sm text-muted-foreground"
              aria-label={`Remove ${options.recipients[0]}`}
              onClick={() => onChange({ recipients: options.recipients.slice(1) })}
            >
              Remove
            </button>
          </div>
        ) : null}
        {options.recipients.length > 1 ? (
          <p className="text-sm text-muted-foreground">and {options.recipients.length - 1} more</p>
        ) : null}
        <RecipientInput
          id="to"
          recipients={options.recipients}
          placeholder={options.delivery === "link" ? "Optional name" : "name@studio.example"}
          onChange={(recipients) => onChange({ recipients })}
        />
      </div>
      <Labeled label="From" htmlFor="from">
        <Input
          id="from"
          type="email"
          autoComplete="email"
          value={options.from}
          placeholder="you@studio.example"
          onChange={(event) => onChange({ from: event.target.value })}
          className="h-9 rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none dark:bg-transparent focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring"
        />
      </Labeled>
      <Labeled label="Title" htmlFor="title">
        <Input
          id="title"
          value={options.title}
          placeholder="Q3 campaign — final delivery"
          onChange={(event) => onChange({ title: event.target.value })}
          required
          className="h-9 rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none dark:bg-transparent focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring"
        />
      </Labeled>
      <Labeled label="Message" htmlFor="message">
        <Input
          id="message"
          value={options.message}
          placeholder="Short note for the recipient"
          onChange={(event) => onChange({ message: event.target.value })}
          className="h-9 rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none dark:bg-transparent focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring"
        />
      </Labeled>
    </div>
  );
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function OptionRows({
  options,
  onChange,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
}) {
  const expiry = EXPIRY_OPTIONS.find((item) => item.id === options.expiry) ?? EXPIRY_OPTIONS[2];
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const handle = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(handle);
  }, [options.expiry]);
  const when = now === null ? "" : formatDay(expiresAtFrom(options.expiry, new Date(now)));

  return (
    <div className="mt-5 flex flex-col">
      <Row label="Expires">
        <span className="text-sm text-muted-foreground">{when}</span>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 font-medium">
              {expiry.label}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-40 p-1">
            {EXPIRY_OPTIONS.map((option) => (
              <Button
                key={option.id}
                type="button"
                variant={option.id === options.expiry ? "secondary" : "ghost"}
                className="w-full justify-start"
                onClick={() => onChange({ expiry: option.id })}
              >
                {option.label}
              </Button>
            ))}
          </PopoverContent>
        </Popover>
      </Row>
      <Row label="Password">
        <Switch
          id="password-toggle"
          checked={options.passwordEnabled}
          onCheckedChange={(checked) => onChange({ passwordEnabled: checked })}
          aria-label="Password"
        />
      </Row>
      {options.passwordEnabled ? (
        <div className="border-b border-border py-2">
          <Input
            id="password"
            aria-label="Password"
            type="text"
            autoComplete="off"
            value={options.password}
            placeholder="Password"
            onChange={(event) => onChange({ password: event.target.value })}
            className="h-9 rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none dark:bg-transparent focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring"
          />
        </div>
      ) : null}
      <Row label="End-to-end encryption">
        <Switch id="e2ee" checked={options.e2ee} onCheckedChange={(checked) => onChange({ e2ee: checked })} aria-label="End-to-end encryption" />
      </Row>
      <Row label="Download limit">
        <Input
          id="limit"
          inputMode="numeric"
          aria-label="Download limit"
          value={options.downloadLimit}
          placeholder="No limit"
          onChange={(event) => onChange({ downloadLimit: event.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
          className="h-7 w-20 rounded-none border-0 bg-transparent px-0 text-right shadow-none dark:bg-transparent focus-visible:ring-3 focus-visible:ring-ring"
        />
      </Row>
      <Row label="Notify me" className="hidden lg:flex">
        <button
          type="button"
          className="focus-ring rounded-sm text-sm"
          aria-label={`Notify me: ${notifyLabel[options.notify]}`}
          onClick={() => {
            const order: NotifyMode[] = ["first", "each", "off"];
            const next = order[(order.indexOf(options.notify) + 1) % order.length];
            onChange({ notify: next });
          }}
        >
          {notifyLabel[options.notify]}
        </button>
      </Row>
      <Row label="Storage region" className="hidden lg:flex">
        <span className="text-sm text-muted-foreground">{REGIONS[0].label}</span>
      </Row>
    </div>
  );
}

function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-10 items-center justify-between gap-3 border-b border-border py-1", className)}>
      <span className="text-sm">{label}</span>
      <span className="flex items-center justify-end gap-2">{children}</span>
    </div>
  );
}

function RecipientInput({
  id,
  recipients,
  placeholder,
  onChange,
}: {
  id: string;
  recipients: string[];
  placeholder: string;
  onChange: (recipients: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add(value: string) {
    const email = value.trim().toLowerCase().replace(/,+$/, "");
    if (!emailPattern.test(email) || recipients.includes(email)) {
      if (!email) setDraft("");
      return;
    }
    onChange([...recipients, email]);
    setDraft("");
  }

  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1 border-b border-border py-1 focus-within:border-foreground">
      {recipients.slice(1).map((email) => (
        <button
          key={email}
          type="button"
          className="focus-ring max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-xs"
          aria-label={`Remove ${email}`}
          onClick={() => onChange(recipients.filter((item) => item !== email))}
        >
          {email}
        </button>
      ))}
      <input
        id={id}
        type="email"
        value={draft}
        placeholder={recipients.length === 0 ? placeholder : "Add another"}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => add(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add(draft);
          }
          if (event.key === "Backspace" && draft === "") onChange(recipients.slice(0, -1));
        }}
        className="h-7 min-w-16 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}
