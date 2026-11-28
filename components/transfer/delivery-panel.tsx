"use client";

import { Link2Icon, MailIcon, SendIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { expiresAtFrom, formatDay } from "@/lib/transfers/format";
import { EXPIRY_OPTIONS, REGIONS, type DeliveryMode, type ExpiryId, type NotifyMode, type RegionId } from "@/lib/transfers/types";

export type DeliveryOptions = {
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

export function DeliveryPanel({
  options,
  onChange,
        onSubmit,
  disabled,
  sending,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
  onSubmit: () => void;
  disabled: boolean;
  sending: boolean;
}) {
  const expiry = EXPIRY_OPTIONS.find((item) => item.id === options.expiry) ?? EXPIRY_OPTIONS[2];
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const handle = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(handle);
  }, [options.expiry]);
  const when = now === null ? "" : formatDay(expiresAtFrom(options.expiry, new Date(now)));

  return (
    <form
      className="flex flex-col gap-4 rounded-2xl border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Delivery</h2>
      </div>
      <ToggleGroup
        type="single"
        value={options.delivery}
        onValueChange={(value) => {
          if (value === "email" || value === "link") onChange({ delivery: value });
        }}
        spacing={0}
        className="grid w-full grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1"
        aria-label="How to deliver"
      >
        <ToggleGroupItem value="email" className="h-8 w-full rounded-md data-[state=on]:bg-card">
          <MailIcon data-icon="inline-start" />
          Email
        </ToggleGroupItem>
        <ToggleGroupItem value="link" className="h-8 w-full rounded-md data-[state=on]:bg-card">
          <Link2Icon data-icon="inline-start" />
          Link
        </ToggleGroupItem>
      </ToggleGroup>
      <FieldGroup className="gap-3">
        <Field className={options.delivery === "link" ? "hidden lg:flex" : undefined}>
          <FieldLabel htmlFor="recipients">To</FieldLabel>
          <RecipientInput
            id="recipients"
            recipients={options.recipients}
            onChange={(recipients) => onChange({ recipients })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="title">Title</FieldLabel>
          <Input
            id="title"
            value={options.title}
            onChange={(event) => onChange({ title: event.target.value })}
            placeholder="Q3 campaign — final delivery"
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="note">Note</FieldLabel>
          <Textarea
            id="note"
            value={options.message}
            onChange={(event) => onChange({ message: event.target.value })}
            placeholder="Short note for the recipient"
            rows={2}
          />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="expiry">Expires</FieldLabel>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{when}</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button id="expiry" type="button" variant="ghost" size="sm">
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
          </div>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="password-toggle">Password</FieldLabel>
          <Switch
            id="password-toggle"
            className="ml-auto"
            checked={options.passwordEnabled}
            onCheckedChange={(checked) => onChange({ passwordEnabled: checked })}
          />
        </Field>
        {options.passwordEnabled ? (
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              type="text"
              autoComplete="off"
              value={options.password}
              onChange={(event) => onChange({ password: event.target.value })}
              aria-invalid={options.password.length > 0 && options.password.length < 4}
            />
            {options.password.length < 4 ? (
              <FieldDescription>At least 4 characters. Recipients need it to download.</FieldDescription>
            ) : null}
          </Field>
        ) : null}
        <Field orientation="horizontal">
          <FieldLabel htmlFor="e2ee">End-to-end encryption</FieldLabel>
          <Switch id="e2ee" className="ml-auto" checked={options.e2ee} onCheckedChange={(checked) => onChange({ e2ee: checked })} />
        </Field>
        {options.e2ee ? (
          <FieldDescription>Saved on the transfer. Files are not encrypted in this version.</FieldDescription>
        ) : null}
        <Field orientation="horizontal">
          <FieldLabel htmlFor="limit">Download limit</FieldLabel>
          <Input
            id="limit"
            inputMode="numeric"
            value={options.downloadLimit}
            onChange={(event) => onChange({ downloadLimit: event.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
            placeholder="No limit"
            className="ml-auto w-24 text-right"
          />
        </Field>
        <Field orientation="horizontal" className="hidden lg:flex">
          <FieldLabel htmlFor="notify">Notify me</FieldLabel>
          <Select value={options.notify} onValueChange={(value) => onChange({ notify: value as NotifyMode })}>
            <SelectTrigger id="notify" className="ml-auto w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="off">Off</SelectItem>
                <SelectItem value="first">First download</SelectItem>
                <SelectItem value="each">Every download</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field orientation="horizontal" className="hidden lg:flex">
          <FieldLabel>Storage region</FieldLabel>
          <span className="ml-auto text-sm text-muted-foreground">{REGIONS[0].label}</span>
        </Field>
      </FieldGroup>
      <p className="text-xs leading-5 text-muted-foreground">
        {options.passwordEnabled
          ? "Recipients need the password to download."
          : "Anyone with the link can download until it expires."}{" "}
        {options.notify !== "off" ? "Email alerts are not sent yet." : ""}
      </p>
      <Button type="submit" disabled={disabled || sending} className="hidden h-11 w-full text-[15px] lg:inline-flex">
        {sending ? "Sending" : "Send transfer"}
        <SendIcon data-icon="inline-end" />
      </Button>
    </form>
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

  return (
    <div className="flex flex-col gap-2">
      {recipients.length > 0 ? (
        <ul className="flex flex-wrap gap-1">
          {recipients.map((email) => (
            <li key={email}>
              <button
                type="button"
                className="rounded-md bg-surface-2 px-2 py-1 text-xs"
                onClick={() => onChange(recipients.filter((item) => item !== email))}
              >
                {email} <span className="text-muted-foreground">×</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        id={id}
        type="email"
        value={draft}
        placeholder="name@studio.example"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => add(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add(draft);
          }
          if (event.key === "Backspace" && draft === "") onChange(recipients.slice(0, -1));
        }}
      />
    </div>
  );
}
