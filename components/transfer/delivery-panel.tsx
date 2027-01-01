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
  /** all = the waybill. email = the letter. options = the terms. */
  part?: "all" | "email" | "options";
}) {
  const showEmail = part === "all" || part === "email";
  const showOptions = part === "all" || part === "options";

  return (
    <form
      className={cn(
        "waybill",
        part === "all" && "lg:col-start-2 lg:row-start-1 lg:sticky lg:top-2 lg:flex lg:max-h-[calc(100dvh-11.5rem)] lg:flex-col",
        part === "email" && "waybill-letter",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className={cn("waybill-paper", part === "all" && "lg:flex lg:max-h-[calc(100dvh-12.75rem)] lg:min-h-0 lg:flex-col")}>
        {part === "all" || part === "options" ? <WaybillHead options={options} onChange={onChange} showRoute={part === "all"} /> : null}
        <div className={cn(part === "all" && "waybill-scroll lg:min-h-0 lg:flex-1 lg:overflow-y-auto")}>
          {showEmail ? <EmailFields options={options} onChange={onChange} /> : null}
          {showOptions ? <OptionFields options={options} onChange={onChange} /> : null}
        </div>
        {part === "all" ? (
          <div className="waybill-foot">
            <HoldStamp />
            <p className="waybill-note">
              {options.passwordEnabled
                ? "Recipients need the password and the link."
                : "Anyone with the link can download until it expires."}
            </p>
            <Button type="submit" disabled={disabled || sending} className="waybill-send relative z-30 hidden h-11 w-full text-[15px] lg:inline-flex">
              {sending ? "Sending" : "Send transfer"}
              <SendIcon data-icon="inline-end" />
            </Button>
          </div>
        ) : null}
        {part === "options" ? <HoldStamp /> : null}
      </div>
    </form>
  );
}

function WaybillHead({
  options,
  onChange,
  showRoute,
}: {
  options: DeliveryOptions;
  onChange: (patch: Partial<DeliveryOptions>) => void;
  showRoute: boolean;
}) {
  return (
    <header className="waybill-head">
      <div className="waybill-head-row">
        <h2 className="waybill-kicker">Waybill</h2>
        <p className="waybill-mark">Lade</p>
      </div>
      {showRoute ? (
        <ToggleGroup
          type="single"
          value={options.delivery}
          onValueChange={(value) => {
            if (value === "email" || value === "link") onChange({ delivery: value });
          }}
          className="waybill-route mt-2 grid w-full grid-cols-2 gap-1"
          aria-label="How to deliver"
        >
          <ToggleGroupItem value="email" className="waybill-route-item h-9 w-full">
            <MailIcon data-icon="inline-start" />
            Email
          </ToggleGroupItem>
          <ToggleGroupItem value="link" className="waybill-route-item h-9 w-full">
            <Link2Icon data-icon="inline-start" />
            Link
          </ToggleGroupItem>
        </ToggleGroup>
      ) : (
        <button
          type="button"
          className="focus-ring mt-2 rounded-sm text-sm text-[color:var(--waybill-muted)]"
          aria-label={options.delivery === "email" ? "Switch to link delivery" : "Switch to email delivery"}
          onClick={() => onChange({ delivery: options.delivery === "email" ? "link" : "email" })}
        >
          {options.delivery === "email" ? "Email" : "Link"}
        </button>
      )}
    </header>
  );
}

function HoldStamp() {
  return (
    <aside className="waybill-stamp" aria-label="Files stay on this computer until you press Send">
      <p className="waybill-stamp-copy">Held here. Files stay on this computer until you press Send.</p>
    </aside>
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
    <div className="waybill-block">
      <Labeled label="From" htmlFor="from">
        <Input
          id="from"
          type="email"
          autoComplete="email"
          value={options.from}
          placeholder="you@studio.example"
          onChange={(event) => onChange({ from: event.target.value })}
          className="waybill-input"
        />
      </Labeled>
      <div className="waybill-to">
        <label htmlFor="to" className="waybill-label">
          To
        </label>
        {options.delivery === "link" ? (
          <p className="waybill-addressee">Anyone with the link</p>
        ) : options.recipients.length > 0 ? (
          <div className="waybill-addressee-row">
            <p className="waybill-addressee">{options.recipients[0]}</p>
            <button
              type="button"
              className="focus-ring rounded-sm px-1 text-sm text-[color:var(--waybill-muted)]"
              aria-label={`Remove ${options.recipients[0]}`}
              onClick={() => onChange({ recipients: options.recipients.slice(1) })}
            >
              Remove
            </button>
          </div>
        ) : null}
        {options.recipients.length > 1 ? <p className="waybill-more">and {options.recipients.length - 1} more</p> : null}
        <RecipientInput
          id="to"
          recipients={options.recipients}
          large={options.recipients.length === 0 && options.delivery === "email"}
          placeholder={options.delivery === "link" ? "Optional name" : "name@studio.example"}
          onChange={(recipients) => onChange({ recipients })}
        />
      </div>
      <Labeled label="Contents" htmlFor="title">
        <Input
          id="title"
          value={options.title}
          placeholder="Q3 campaign — final delivery"
          onChange={(event) => onChange({ title: event.target.value })}
          required
          className="waybill-input"
        />
      </Labeled>
      <Labeled label="Note" htmlFor="message">
        <Input
          id="message"
          value={options.message}
          placeholder="Short note for the recipient"
          onChange={(event) => onChange({ message: event.target.value })}
          className="waybill-input"
        />
      </Labeled>
    </div>
  );
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="waybill-field">
      <label htmlFor={htmlFor} className="waybill-label">
        {label}
      </label>
      {children}
    </div>
  );
}

function OptionFields({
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
    <div className="waybill-terms">
      <p className="waybill-label">Terms</p>
      <div className="waybill-grid">
        <div className="waybill-cell">
          <span className="waybill-label" id="expiry-label">
            Hold until
          </span>
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="waybill-cell-value focus-ring" aria-labelledby="expiry-label">
                {expiry.label}
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-40 p-1">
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
          <span className="waybill-cell-sub">{when}</span>
        </div>
        <div className="waybill-cell">
          <span className="waybill-label">Access</span>
          <span className="waybill-cell-value">{options.delivery === "email" ? "Email link" : "Open link"}</span>
          <span className="waybill-cell-sub">{options.passwordEnabled ? "Password needed" : "Link is enough"}</span>
        </div>
        <div className="waybill-cell">
          <label htmlFor="password-toggle" className="waybill-label">
            Password
          </label>
          <div className="waybill-cell-row">
            {options.passwordEnabled ? (
              <Input
                id="password"
                aria-label="Password"
                type="text"
                autoComplete="off"
                value={options.password}
                onChange={(event) => onChange({ password: event.target.value })}
                className="waybill-input waybill-input-inline"
              />
            ) : (
              <span className="waybill-cell-value">Off</span>
            )}
            <Switch
              id="password-toggle"
              checked={options.passwordEnabled}
              onCheckedChange={(checked) => onChange({ passwordEnabled: checked })}
              aria-label="Password"
            />
          </div>
        </div>
        <div className="waybill-cell">
          <label htmlFor="limit" className="waybill-label">
            Downloads
          </label>
          <Input
            id="limit"
            inputMode="numeric"
            aria-label="Download limit"
            value={options.downloadLimit}
            placeholder="No limit"
            onChange={(event) => onChange({ downloadLimit: event.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
            className="waybill-input waybill-input-inline"
          />
        </div>
        <div className="waybill-cell hidden lg:flex">
          <span className="waybill-label">Notify me</span>
          <button
            type="button"
            className="waybill-cell-value focus-ring"
            aria-label={`Notify me: ${notifyLabel[options.notify]}`}
            onClick={() => {
              const order: NotifyMode[] = ["first", "each", "off"];
              const next = order[(order.indexOf(options.notify) + 1) % order.length];
              onChange({ notify: next });
            }}
          >
            {notifyLabel[options.notify]}
          </button>
        </div>
        <div className="waybill-cell hidden lg:flex">
          <span className="waybill-label">Region</span>
          <span className="waybill-cell-value">{REGIONS[0].label}</span>
        </div>
      </div>
      <div className="waybill-meta">
        <div className="waybill-meta-row">
          <span>End-to-end encryption</span>
          <Switch id="e2ee" checked={options.e2ee} onCheckedChange={(checked) => onChange({ e2ee: checked })} aria-label="End-to-end encryption" />
        </div>
      </div>
    </div>
  );
}

function RecipientInput({
  id,
  recipients,
  large,
  placeholder,
  onChange,
}: {
  id: string;
  recipients: string[];
  large: boolean;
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
    <div className="waybill-recipients">
      {recipients.slice(1).map((email) => (
        <button
          key={email}
          type="button"
          className="focus-ring max-w-full truncate rounded-md bg-[color:var(--waybill-chip)] px-1.5 py-0.5 text-xs"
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
        className={cn("waybill-recipient-draft", large && "waybill-recipient-draft-large")}
      />
    </div>
  );
}
