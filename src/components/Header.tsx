import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ContactForm from "./ContactForm";

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  // Close menu on route change
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMenuOpen]);

  const navLinks = [
    { label: "Services", href: "/#services" },
    { label: "Promesse", href: "/#promesse" },
    { label: "Osez IA", href: "/osez-ia", isRoute: true },
    { label: "FAQ", href: "/faq", isRoute: true },
    { label: "Contact", href: "/#contact" },
  ];

  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-b border-border/50">
      <div className="container mx-auto px-4 py-4">
        <nav className="flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2" onClick={handleLinkClick}>
            <div className="w-10 h-10 rounded-lg bg-black flex items-center justify-center shadow-lg shadow-primary/20 border border-primary/30">
              <span className="text-primary font-bold tracking-tight" style={{ fontFamily: "'Noto Serif', serif" }}>
                <span className="text-2xl">α</span>
                <sup className="text-[11px] italic ml-0.5">i</sup>
              </span>
            </div>
            <span className="font-display font-semibold text-xl text-foreground">
              iα-partners
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              link.isRoute ? (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-muted-foreground hover:text-foreground transition-colors duration-200 font-medium"
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-muted-foreground hover:text-foreground transition-colors duration-200 font-medium"
                >
                  {link.label}
                </a>
              )
            ))}
            <ContactForm
              trigger={<Button className="glow-sm">Nous contacter</Button>}
            />
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden text-foreground p-2 -mr-2 hover:bg-secondary/50 rounded-lg transition-colors"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </nav>
      </div>

      {/* Mobile Navigation Overlay */}
      <div 
        className={`md:hidden fixed inset-0 top-[73px] bg-background/98 backdrop-blur-lg transition-all duration-300 ${
          isMenuOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
      >
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col gap-2">
            {navLinks.map((link, index) => (
              link.isRoute ? (
                <Link
                  key={link.label}
                  to={link.href}
                  className={`text-lg py-3 px-4 rounded-lg text-foreground hover:bg-secondary/50 transition-all duration-300 font-medium ${
                    isMenuOpen ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"
                  }`}
                  style={{ transitionDelay: isMenuOpen ? `${index * 50}ms` : "0ms" }}
                  onClick={handleLinkClick}
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  className={`text-lg py-3 px-4 rounded-lg text-foreground hover:bg-secondary/50 transition-all duration-300 font-medium ${
                    isMenuOpen ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"
                  }`}
                  style={{ transitionDelay: isMenuOpen ? `${index * 50}ms` : "0ms" }}
                  onClick={handleLinkClick}
                >
                  {link.label}
                </a>
              )
            ))}
            <div 
              className={`mt-4 transition-all duration-300 ${
                isMenuOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: isMenuOpen ? "250ms" : "0ms" }}
            >
              <ContactForm
                trigger={<Button className="w-full glow-sm text-lg py-6">Nous contacter</Button>}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
