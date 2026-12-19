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
  /** all = desktop card. email = the letter. options = the shipping rows. */
  part?: "all" | "email" | "options";
}) {
  const showEmail = part === "all" || part === "email";
  const showOptions = part === "all" || part === "options";

  return (
    <form
      className={cn(
        part === "all" && "contents lg:col-start-2 lg:row-start-1 lg:flex lg:h-full lg:flex-col lg:rounded-2xl lg:border lg:bg-card lg:p-4",
        part === "options" && "rounded-2xl border bg-card",
        part === "email" && "flex flex-col gap-3",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {part === "all" ? (
        <div className="order-2 flex flex-col lg:order-none">
          <h2 className="hidden text-sm font-semibold lg:block">Delivery</h2>
          <ToggleGroup
            type="single"
            value={options.delivery}
            onValueChange={(value) => {
              if (value === "email" || value === "link") onChange({ delivery: value });
            }}
            className="mt-3 hidden w-full grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1 lg:grid"
            aria-label="How to deliver"
          >
            <ToggleGroupItem value="email" className="h-8 w-full rounded-md data-[state=on]:bg-card data-[state=on]:shadow-sm">
              <MailIcon data-icon="inline-start" />
              Email
            </ToggleGroupItem>
            <ToggleGroupItem value="link" className="h-8 w-full rounded-md data-[state=on]:bg-card data-[state=on]:shadow-sm">
              <Link2Icon data-icon="inline-start" />
              Link
            </ToggleGroupItem>
          </ToggleGroup>
          {showEmail ? <EmailFields options={options} onChange={onChange} bare /> : null}
        </div>
      ) : null}
      {part !== "all" && showEmail ? <EmailFields options={options} onChange={onChange} bare={part === "email"} /> : null}
      {showOptions ? (
        <div className={cn(part === "all" && "order-4 flex flex-col lg:order-none lg:flex-1")}>
          <p className="mt-4 mb-2 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase lg:hidden">Delivery</p>
          <div className={cn(part === "all" && "rounded-2xl border bg-card lg:rounded-none lg:border-0 lg:bg-transparent")}>
            <div className="flex items-center justify-between px-4 pt-3 lg:hidden">
              <h2 className="text-sm font-semibold">Delivery</h2>
              <button
                type="button"
                className="focus-ring rounded-sm text-sm text-muted-foreground"
                aria-label={options.delivery === "email" ? "Switch to link delivery" : "Switch to email delivery"}
                onClick={() => onChange({ delivery: options.delivery === "email" ? "link" : "email" })}
              >
                {options.delivery === "email" ? "Email" : "Link"}
              </button>
            </div>
            <OptionRows options={options} onChange={onChange} divided={part === "all" || part === "options"} />
          </div>
          {part === "all" ? (
            <>
              <p className="mt-3 hidden text-xs leading-5 text-muted-foreground lg:block">
                {options.passwordEnabled
                  ? "Recipients need the password and the link."
                  : "Anyone with the link can download until it expires."}
              </p>
              <Button type="submit" disabled={disabled || sending} className="relative z-30 mt-3 hidden h-11 w-full text-[15px] lg:mt-auto lg:inline-flex">
                {sending ? "Sending" : "Send transfer"}
                <SendIcon data-icon="inline-end" />
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

function EmailFields({
  options,
  onChange,
  bare,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
  bare: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-3", !bare && "mt-4")}>
      <Labeled label="From" htmlFor="from">
        <Input
          id="from"
          type="email"
          autoComplete="email"
          value={options.from}
          placeholder="you@studio.example"
          onChange={(event) => onChange({ from: event.target.value })}
        />
      </Labeled>
      <Labeled label="To" htmlFor="to">
        <RecipientInput id="to" recipients={options.recipients} onChange={(recipients) => onChange({ recipients })} />
      </Labeled>
      <Labeled label="Title" htmlFor="title">
        <Input
          id="title"
          value={options.title}
          placeholder="Q3 campaign — final delivery"
          onChange={(event) => onChange({ title: event.target.value })}
          required
        />
      </Labeled>
      <Labeled label="Message" htmlFor="message">
        <Input
          id="message"
          value={options.message}
          placeholder="Short note for the recipient"
          onChange={(event) => onChange({ message: event.target.value })}
        />
      </Labeled>
    </div>
  );
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function OptionRows({
  options,
  onChange,
  divided,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
  divided: boolean;
}) {
  const expiry = EXPIRY_OPTIONS.find((item) => item.id === options.expiry) ?? EXPIRY_OPTIONS[2];
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const handle = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(handle);
  }, [options.expiry]);
  const when = now === null ? "" : formatDay(expiresAtFrom(options.expiry, new Date(now)));

  return (
    <div className={cn("flex flex-col", !divided && "mt-2 border-t")}>
      <Row label="Expires" className={divided ? "px-4 lg:px-0" : undefined}>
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
      <Row label="Password" className={divided ? "px-4 lg:px-0" : undefined}>
        {options.passwordEnabled ? (
          <Input
            id="password"
            aria-label="Password"
            type="text"
            autoComplete="off"
            value={options.password}
            onChange={(event) => onChange({ password: event.target.value })}
            className="h-7 w-28 border-0 bg-transparent px-0 text-right shadow-none"
          />
        ) : null}
        <Switch
          id="password-toggle"
          checked={options.passwordEnabled}
          onCheckedChange={(checked) => onChange({ passwordEnabled: checked })}
          aria-label="Password"
        />
      </Row>
      <Row label="End-to-end encryption" className={divided ? "px-4 lg:px-0" : undefined}>
        <Switch id="e2ee" checked={options.e2ee} onCheckedChange={(checked) => onChange({ e2ee: checked })} aria-label="End-to-end encryption" />
      </Row>
      <Row label="Download limit" className={divided ? "px-4 lg:px-0" : undefined}>
        <Input
          id="limit"
          inputMode="numeric"
          aria-label="Download limit"
          value={options.downloadLimit}
          placeholder="No limit"
          onChange={(event) => onChange({ downloadLimit: event.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
          className="h-7 w-20 border-0 bg-transparent px-0 text-right shadow-none"
        />
      </Row>
      <Row label="Notify me" className={divided ? "hidden px-4 lg:flex lg:px-0" : undefined}>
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
      <Row label="Storage region" className={divided ? "hidden px-4 lg:flex lg:px-0" : undefined}>
        <span className="text-sm text-muted-foreground">{REGIONS[0].label}</span>
      </Row>
    </div>
  );
}

function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-3 border-b px-0 py-1 last:border-b-0", className)}>
      <span className="text-sm">{label}</span>
      <span className="flex items-center justify-end gap-2">{children}</span>
    </div>
  );
}

function RecipientInput({
  id,
  recipients,
  onChange,
}: {
  id: string;
  recipients: string[];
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

  const shown = recipients.slice(0, 2);
  const extra = recipients.length - shown.length;

  return (
    <div className="flex min-h-8 flex-wrap items-center gap-1 rounded-lg border border-input px-2 py-1 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring">
      {shown.map((email) => (
        <button
          key={email}
          type="button"
          className="focus-ring max-w-full truncate rounded-md bg-surface-2 px-1.5 py-0.5 text-xs"
          aria-label={`Remove ${email}`}
          onClick={() => onChange(recipients.filter((item) => item !== email))}
        >
          {email}
        </button>
      ))}
      {extra > 0 ? <span className="text-xs text-muted-foreground">+{extra}</span> : null}
      <input
        id={id}
        type="email"
        value={draft}
        placeholder={recipients.length === 0 ? "name@studio.example" : ""}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => add(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add(draft);
          }
          if (event.key === "Backspace" && draft === "") onChange(recipients.slice(0, -1));
        }}
        className="h-6 min-w-16 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
