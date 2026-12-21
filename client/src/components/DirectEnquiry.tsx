import { useState } from "react";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { emails, locations, mailHref, officeTitle, phones, telHref, visibleOffices, visible, waHref } from "@/config/business";

type DirectEnquiryProps = {
  /** What the customer wants, e.g. "request a quote" or "arrange a visit". Used in the WhatsApp and email wording. */
  purpose: string;
  /** Product context carried into the WhatsApp message and the email, when known. */
  product?: string | null;
  heading?: string;
  idPrefix: string;
  /** Heading level of the panel title (default 2; use 3 where the host already has an h2). */
  headingLevel?: 2 | 3;
  /** "page" = full enquiry layout with machine picker, guidance and offices; "compact" = actions only (drawer, contact card). */
  variant?: "page" | "compact";
};

/** Machinery categories only: no model, price or specification claims. */
const MACHINE_CHOICES = ["Tractors", "Combine harvesters", "Farm implements", "Spare parts and service", "Not sure yet"] as const;

const actionBase =
  "group inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-all duration-200 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-glow focus-visible:ring-offset-2 focus-visible:ring-offset-transparent " +
  "active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/**
 * Frontend-only release mode (lib/release-mode.ts): replaces the enquiry forms with the approved direct channels.
 * Every number, address and opening hour comes from the claims registry; nothing is submitted, stored or acknowledged here,
 * so the page never claims a request was "sent" and makes no response-time promise.
 */
const DirectEnquiry = ({ purpose, product, heading = "Talk to our team", idPrefix, headingLevel = 2, variant = "page" }: DirectEnquiryProps) => {
  const [machine, setMachine] = useState<string>("");
  const primary = visible(phones.primary);
  const secondary = visible(phones.secondary);
  const afterSales = visible(phones.afterSales);
  const email = visible(emails.general);
  const hours = visible(locations.hours) ?? [];
  const offices = visibleOffices();

  const context = product || (machine && machine !== "Not sure yet" ? machine : null);
  const subject = context ? `${purpose} - ${context}` : purpose;
  const message = `Hello Jolu Machineries, I would like to ${purpose}${context ? ` for: ${context}` : ""}. My name is ____ and I am in ____ (county / town).`;
  const wa = waHref(primary, message);
  const mail = mailHref(email, subject);
  const mailWithBody = mail ? `${mail}&body=${encodeURIComponent(message)}` : undefined;
  const headingId = `${idPrefix}-direct-heading`;
  const pickerId = `${idPrefix}-machine`;
  const page = variant === "page";

  // Nothing to offer (every channel withheld by the claims registry): render nothing rather than a panel with no links.
  if (!wa && !(primary && telHref(primary)) && !mailWithBody) return null;
  const Heading = headingLevel === 3 ? "h3" : "h2";

  const actions = (
    <div className="grid gap-3">
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" data-testid="enquiry-whatsapp"
          className={cn(actionBase, "h-14 bg-accent text-[hsl(var(--primary-dark))] shadow-elegant hover:-translate-y-0.5 hover:brightness-105 motion-reduce:hover:translate-y-0")}>
          <MessageCircle size={20} aria-hidden="true" />
          <span>WhatsApp us{context ? " about this" : ""}</span>
        </a>
      )}
      <div className={cn("grid gap-3", page && primary && mailWithBody ? "sm:grid-cols-2" : "")}>
        {primary && telHref(primary) && (
          <a href={telHref(primary)} data-testid="enquiry-call"
            className={cn(actionBase, "h-12 border", page ? "border-white/30 bg-white/10 text-white hover:bg-white/20" : "border-border bg-secondary text-secondary-foreground hover:bg-secondary/70")}>
            <Phone size={18} aria-hidden="true" />
            <span>Call {primary.display}</span>
          </a>
        )}
        {mailWithBody && email && (
          <a href={mailWithBody} data-testid="enquiry-email" aria-label={`Email ${email}`}
            className={cn(actionBase, "h-12 border min-w-0", page ? "border-white/30 bg-white/10 text-white hover:bg-white/20" : "border-border bg-secondary text-secondary-foreground hover:bg-secondary/70")}>
            <Mail size={18} aria-hidden="true" className="shrink-0" />
            <span className="truncate">Email us</span>
          </a>
        )}
      </div>
    </div>
  );

  const otherLines = (secondary || afterSales) && (
    <ul className={cn("flex flex-wrap gap-x-5 gap-y-2 text-sm", page ? "text-white/80" : "text-muted-foreground")}>
      {secondary && telHref(secondary) && (
        <li>Other line: <a className="font-medium underline underline-offset-4 hover:text-primary-glow" href={telHref(secondary)}>{secondary.display}</a></li>
      )}
      {afterSales && telHref(afterSales) && (
        <li>Aftersales: <a className="font-medium underline underline-offset-4 hover:text-primary-glow" href={telHref(afterSales)}>{afterSales.display}</a></li>
      )}
    </ul>
  );

  if (!page) {
    return (
      <section aria-labelledby={headingId} className="grid gap-4 text-left" data-testid="direct-enquiry">
        <Heading id={headingId} className="text-xl font-semibold">{heading}</Heading>
        <p className="text-sm text-muted-foreground">
          Message or call our team{product ? <> and mention <strong>{product}</strong></> : null}. Tell us your name and where you are.
        </p>
        {actions}
        {otherLines}
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId} className="grid gap-6 text-left lg:grid-cols-5" data-testid="direct-enquiry">
      <div className="lg:col-span-3 rounded-2xl border border-primary-glow/25 bg-[hsl(var(--primary-dark))] p-6 text-white shadow-card md:p-8"
        style={{ backgroundImage: "radial-gradient(120% 90% at 100% 0%, hsl(var(--primary-glow) / 0.16), transparent 60%)" }}>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary-glow">Jolu Machineries</p>
        <Heading id={headingId} className="text-2xl font-bold md:text-3xl">{heading}</Heading>
        <p className="mt-2 mb-6 text-white/80">
          Message or call us directly with the machine you are interested in and where you are.
          {product ? <> Mention <strong className="text-white">{product}</strong>.</> : null}
        </p>

        {!product && (
          <div className="mb-5">
            <label htmlFor={pickerId} className="mb-2 block text-sm font-medium text-white/90">I am interested in</label>
            <select id={pickerId} value={machine} onChange={(e) => setMachine(e.target.value)}
              className="h-12 w-full rounded-xl border border-white/30 bg-white/10 px-4 text-base text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-glow">
              <option value="" className="text-black">Select machine type (optional)</option>
              {MACHINE_CHOICES.map((m) => <option key={m} value={m} className="text-black">{m}</option>)}
            </select>
            <p className="mt-2 text-xs text-white/70">Your choice is added to the WhatsApp and email message for you.</p>
          </div>
        )}

        {actions}
        <div className="mt-5 border-t border-white/15 pt-4">{otherLines}</div>
      </div>

      <div className="grid content-start gap-4 lg:col-span-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="mb-3 text-lg font-semibold">What to include in your message</h3>
          <ol className="space-y-3 text-sm text-muted-foreground">
            {["Your name and phone number", "The machine or part you are interested in", "Your county or town"].map((t, i) => (
              <li key={t} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">{i + 1}</span>
                <span className="pt-0.5">{t}</span>
              </li>
            ))}
          </ol>
        </div>

        {offices.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
            <h3 className="mb-3 text-lg font-semibold">Visit our offices</h3>
            <ul className="space-y-3 text-sm">
              {offices.map((o) => (
                <li key={o.name} className="flex items-start gap-3">
                  <MapPin size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                  <span><span className="block font-medium">{officeTitle(o)}</span><span className="text-muted-foreground">{o.address}</span></span>
                </li>
              ))}
            </ul>
            {hours.length > 0 && (
              <div className="mt-4 flex items-start gap-3 border-t border-border pt-4 text-sm">
                <Clock size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <ul className="space-y-0.5 text-muted-foreground">{hours.map((h) => <li key={h.label}>{h.display}</li>)}</ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default DirectEnquiry;
