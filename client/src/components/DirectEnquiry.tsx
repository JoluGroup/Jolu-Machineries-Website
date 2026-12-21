import { MessageCircle, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { emails, mailHref, phones, telHref, visible, waHref } from "@/config/business";

type DirectEnquiryProps = {
  /** What the customer wants, e.g. "request a quote" or "arrange a visit". Used in the WhatsApp and email wording. */
  purpose: string;
  /** Product context carried into the WhatsApp message and the email, when known. */
  product?: string | null;
  heading?: string;
  idPrefix: string;
  /** Heading level of the panel title (default 2; use 3 where the host already has an h2). */
  headingLevel?: 2 | 3;
};

/**
 * Frontend-only release mode (lib/release-mode.ts): replaces the enquiry forms with the approved direct channels.
 * Every number and address comes from the claims registry; nothing is submitted, stored or acknowledged here, so the page
 * never claims a request was "sent".
 */
const DirectEnquiry = ({ purpose, product, heading = "Contact us directly", idPrefix, headingLevel = 2 }: DirectEnquiryProps) => {
  const primary = visible(phones.primary);
  const secondary = visible(phones.secondary);
  const afterSales = visible(phones.afterSales);
  const email = visible(emails.general);
  const subject = product ? `${purpose} - ${product}` : purpose;
  const message = `Hello Jolu Machineries, I would like to ${purpose}${product ? ` for: ${product}` : ""}. My name is ____ and I am in ____ (county / town).`;
  const wa = waHref(primary, message);
  const mail = mailHref(email, subject);
  const mailWithBody = mail ? `${mail}&body=${encodeURIComponent(message)}` : undefined;
  const headingId = `${idPrefix}-direct-heading`;

  // Nothing to offer (every channel withheld by the claims registry): render nothing rather than a panel with no links.
  if (!wa && !(primary && telHref(primary)) && !mailWithBody) return null;
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <section aria-labelledby={headingId} className="grid gap-4 text-left" data-testid="direct-enquiry">
      <Heading id={headingId} className="text-2xl font-semibold">{heading}</Heading>
      <p className="text-muted-foreground">
        Online submission is not available yet. Please reach our team by WhatsApp, telephone or email
        {product ? <> and mention <strong>{product}</strong></> : null}. Our team will advise you.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {wa && (
          <Button asChild className="justify-start">
            <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} className="mr-2" aria-hidden="true" /> WhatsApp us{product ? " about this product" : ""}</a>
          </Button>
        )}
        {telHref(primary) && primary && (
          <Button asChild variant="secondary" className="justify-start">
            <a href={telHref(primary)}><Phone size={16} className="mr-2" aria-hidden="true" /> Call {primary.display}</a>
          </Button>
        )}
        {mailWithBody && email && (
          <Button asChild variant="secondary" className="justify-start">
            <a href={mailWithBody}><Mail size={16} className="mr-2" aria-hidden="true" /> Email {email}</a>
          </Button>
        )}
      </div>
      {(secondary || afterSales) && (
        <ul className="text-sm text-muted-foreground space-y-1">
          {secondary && telHref(secondary) && <li>Other line: <a className="underline" href={telHref(secondary)}>{secondary.display}</a></li>}
          {afterSales && telHref(afterSales) && <li>Aftersales: <a className="underline" href={telHref(afterSales)}>{afterSales.display}</a></li>}
        </ul>
      )}
    </section>
  );
};

export default DirectEnquiry;
