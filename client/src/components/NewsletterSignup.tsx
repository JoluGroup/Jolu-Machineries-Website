// DORMANT (M2-PRIVACY-HARDEN-01): newsletter collection is disabled in M2. This component is intentionally NOT imported
// anywhere and the backend refuses /api/subscribe. Kept for future authorised development only; see
// docs/m2-privacy/DISCLOSURES-DRAFT.md "Newsletter reactivation requirements" before any reuse.
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useRef } from "react";
import { api } from "@/lib/api";

const NewsletterSignup = () => {
  const [email, setEmail] = useState("");
  const subscribing = useRef(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    if (!email) return setMessage("⚠️ Please enter an email address.");
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return setMessage("⚠️ Please enter a valid email.");

    if (subscribing.current) return;
    subscribing.current = true;
    setLoading(true);
    setMessage("");
    let outcome: Awaited<ReturnType<typeof api.subscribe>>;
    try {
      outcome = await api.subscribe({ email });
    } finally {
      subscribing.current = false;
      setLoading(false);
    }
    switch (outcome.kind) {
      case "received":
        setMessage("✅ Thank you for subscribing!");
        setEmail("");
        break;
      case "duplicate":
        setMessage("ℹ️ You’re already subscribed with this email.");
        setEmail("");
        break;
      case "invalid":
        setMessage("⚠️ Please enter a valid email.");
        break;
      case "rate_limited":
        setMessage("⚠️ Too many attempts. Please wait a minute and try again.");
        break;
      case "network":
        setMessage("⚠️ We couldn't reach our server. Please check your connection and try again.");
        break;
      default:
        setMessage("⚠️ Could not subscribe right now. Please try again later.");
    }
  };

  return (
    <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:space-x-2 space-y-2 sm:space-y-0">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="bg-white text-primary-dark border border-white placeholder:text-primary-dark/50 focus-visible:ring-primary-glow"
                  disabled={loading}
                />
                <Button
                  onClick={handleSubscribe}
                  className="bg-primary hover:bg-primary-glow px-6"
                  disabled={loading}
                >
                  {loading ? "Subscribing..." : "Subscribe"}
                </Button>
              </div>
              {message && (
                <p
                  className={`text-sm mt-2 ${
                    message.startsWith("⚠️")
                      ? "text-yellow-400"
                      : message.startsWith("ℹ️")
                      ? "text-blue-400"
                      : "text-green-400"
                  }`}
                >
                  {message}
                </p>
              )}
    </div>
  );
};

export default NewsletterSignup;
