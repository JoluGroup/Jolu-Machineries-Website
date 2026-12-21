import { useState, useEffect, useRef } from "react";
import { emails, phones, visible } from "@/config/business";
import { Menu, X, Phone, Mail, MapPin, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import QuoteDrawer from "@/components/QuoteDrawer";
import { cn } from "@/lib/utils";

const headerPhones = [visible(phones.primary)?.display, visible(phones.secondary)?.display].filter((n): n is string => Boolean(n));

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Lightweight scroll state: deepen the glass + add a glow border past 20px.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Mobile menu is a non-modal disclosure (no focus trap): Escape closes it and returns focus to its toggle.
  // An open dialog (the quote drawer lives inside this menu) handles its own Escape first.
  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMenuOpen]);

  const navItems = [
    { name: "Home", href: "/#home" },
    { name: "Products", href: "/#products" },
    { name: "Catalogue", href: "/products" },
    { name: "Spare Parts", href: "/spare-parts" },
    {
      name: "About",
      dropdown: true,
      items: [
        { name: "About Us", href: "/#about" },
      ],
    },
    {
      name: "Media & Events",
      dropdown: true,
      items: [
        {
          name: "Events",
          dropdown: true,
          items: [
            { name: "Nakuru Regional Office & Showroom Grand Launch", href: "/showroom-launch", new: true},
            { name: "Mud4Fun 4x4 Challenge", href: "/mud4fun", hot: true }, // ✅ NEW
            { name: "Head Office - Nairobi Business Launch", href: "/news#grand-launch", hot: true }, // HOT
            { name: "KTN Interview", href: "/ktn-interview", hot: true }, // HOT
          ],
        },
        { name: "Gallery", href: "/gallery" },
      ],
    },
    { name: "Schedule", href: "/schedule" },
    { name: "Careers", href: "/careers" }, // ✅ Added Careers page
  ];

  return (
    <>
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
    >
      Skip to main content
    </a>
    <header
      className={cn(
        "sticky top-0 z-50 backdrop-blur-md transition-[background-color,box-shadow,border-color] duration-300",
        scrolled
          ? "bg-slate-900/95 border-b border-emerald-500/50 shadow-lg shadow-emerald-500/20"
          : "bg-slate-900/80 border-b border-transparent shadow-none"
      )}
    >
      {/* Top Bar */}
      <div className="bg-primary text-primary-foreground text-xs py-2">
        <div className="container mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {headerPhones.length > 0 && (
              <div className="flex items-center space-x-2">
                <Phone size={14} />
                <span>{headerPhones.map((n, i) => (<span key={n}>{i > 0 ? " | " : ""}<span className="whitespace-nowrap">{n}</span></span>))}</span>
              </div>
            )}
            {visible(emails.general) && (
              <div className="flex items-center space-x-2">
                <Mail size={14} />
                <span>{visible(emails.general)}</span>
              </div>
            )}
          </div>
          <div className="hidden md:flex items-center space-x-2">
            <MapPin size={14} />
            <span>Agricultural Equipment Specialists</span>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Brand with Logo */}
          <Link to="/" className="flex items-center space-x-3">
            <img
              src="/lovable-uploads/jolu-machinery-logo.jpg"
              alt="Jolu Logo"
              className="h-12 w-15 object-contain"
            />
            <div className="text-3xl font-bold text-white">JOLU</div>
          </Link>

          {/* Desktop Menu. The full nav needs about 1120px (measured: below that the brand is squeezed and
              the Request a Quote button overflows the viewport), so it only appears from 1140px (24px of
              breathing room). Below that the mobile menu is used. Keep this breakpoint in sync with the
              two other min-[1140px] classes below and with tests/responsive-nav.test.mjs. */}
          <nav className="hidden min-[1140px]:flex items-center space-x-6">
            {navItems.map((item) =>
              "dropdown" in item ? (
                <div key={item.name} className="relative group">
                  <button className="text-white/90 hover:text-primary-glow transition-colors">{item.name}</button>
                  <div className="absolute left-0 mt-2 w-72 rounded-lg border border-primary-glow/30 bg-primary text-primary-foreground shadow-[0_16px_40px_-12px_hsl(var(--primary)/0.6)] opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-200 z-50 overflow-hidden py-1">
                    {(() => {
                      const hasSection = item.items.some((s) => "dropdown" in s);
                      return item.items.map((sub) =>
                      "dropdown" in sub ? (
                        <div key={sub.name}>
                          <p className="px-4 pt-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary-glow">
                            {sub.name}
                          </p>
                          <ul>
                            {sub.items.map((nested) => (
                              <li key={nested.name}>
                                <Link
                                  to={nested.href}
                                  className="flex items-start gap-2 px-4 py-2 hover:bg-primary-glow/15 transition-colors"
                                >
                                  <span className="flex-1 min-w-0 text-sm leading-snug line-clamp-2">
                                    {nested.name}
                                  </span>
                                  {nested.hot && (
                                    <span className="shrink-0 mt-0.5 text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded-full">
                                      HOT
                                    </span>
                                  )}
                                  {nested.new && (
                                    <span className="shrink-0 mt-0.5 text-[10px] font-bold bg-accent text-primary px-2 py-0.5 rounded-full">
                                      NEW
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <Link
                          key={sub.name}
                          to={sub.href}
                          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium hover:bg-primary-glow/15 transition-colors ${
                            hasSection ? "mt-1 border-t border-primary-glow/20" : ""
                          }`}
                        >
                          <ChevronRight size={14} className="text-primary-glow" />
                          {sub.name}
                        </Link>
                      )
                    );
                    })()}
                  </div>
                </div>
              ) : (
                <Link
                  key={item.name}
                  to={item.href}
                  className="text-white/90 hover:text-primary-glow transition-colors"
                >
                  {item.name}
                </Link>
              )
            )}
            <QuoteDrawer trigger={<Button size="sm">Request a Quote</Button>} />
          </nav>

          {/* Mobile Menu Button */}
          <button
            ref={menuButtonRef}
            className="min-[1140px]:hidden text-white"
            onClick={() => setIsMenuOpen((s) => !s)}
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? "mobile-menu" : undefined}
          >
            {isMenuOpen ? <X /> : <Menu />}
          </button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div id="mobile-menu" className="min-[1140px]:hidden mt-4 space-y-2 text-white">
            {navItems.map((item) =>
              "dropdown" in item ? (
                <details
                  key={item.name}
                  className="bg-white/10 rounded-lg p-2"
                >
                  <summary className="cursor-pointer">{item.name}</summary>
                  <ul className="pl-4 mt-2 space-y-1">
                    {item.items.map((sub) =>
                      "dropdown" in sub ? (
                        <li key={sub.name}>
                          <p className="pt-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                            {sub.name}
                          </p>
                          <ul className="pl-2 space-y-1">
                            {sub.items.map((nested) => (
                              <li key={nested.name}>
                                <Link
                                  to={nested.href}
                                  onClick={() => setIsMenuOpen(false)}
                                  className="flex items-start gap-2 py-1"
                                >
                                  <span className="flex-1 min-w-0 text-sm leading-snug">
                                    {nested.name}
                                  </span>
                                  {nested.hot && (
                                    <span className="shrink-0 mt-0.5 text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded-full">
                                      HOT
                                    </span>
                                  )}
                                  {nested.new && (
                                    <span className="shrink-0 mt-0.5 text-[10px] font-bold bg-accent text-primary px-2 py-0.5 rounded-full">
                                      NEW
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </li>
                      ) : (
                        <li key={sub.name}>
                          <Link
                            to={sub.href}
                            onClick={() => setIsMenuOpen(false)}
                            className="block py-1 text-sm font-medium"
                          >
                            {sub.name}
                          </Link>
                        </li>
                      )
                    )}
                  </ul>
                </details>
              ) : (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className="block text-white/90"
                >
                  {item.name}
                </Link>
              )
            )}
            <QuoteDrawer
              trigger={
                // Do not close the menu on click: this trigger lives inside the menu, so unmounting the menu
                // would unmount the drawer before it could open (the quote form never appeared on mobile).
                <Button className="w-full mt-2">Request a Quote</Button>
              }
            />
          </div>
        )}
      </div>
    </header>
    </>
  );
};

export default Header;
