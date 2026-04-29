import { useState, useEffect, forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { X } from "lucide-react";

const COOKIE_CONSENT_KEY = "miweha-cookie-consent";

const CookieConsent = forwardRef<HTMLDivElement>((_, ref) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      // Delay showing the banner for better UX
      const timer = setTimeout(() => setIsVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
    setIsVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, "declined");
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div ref={ref} className="fixed bottom-0 left-0 right-0 z-40 p-2 sm:p-4 animate-in slide-in-from-bottom-4 fade-in duration-500 pointer-events-none">
      <div className="container mx-auto">
        <div className="relative bg-card/95 backdrop-blur-md border border-border rounded-xl sm:rounded-2xl p-3 sm:p-6 shadow-2xl max-w-4xl mx-auto pointer-events-auto">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-3 sm:gap-4">
            <div className="flex-1 pr-6 md:pr-0">
              <h3 className="font-display font-semibold text-foreground mb-0.5 sm:mb-1 text-sm sm:text-base">
                🍪 Nous utilisons des cookies
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-snug">
                <span className="hidden sm:inline">
                  Nous utilisons des cookies pour améliorer votre expérience sur notre site et analyser notre trafic.
                  En continuant, vous acceptez notre{" "}
                </span>
                <span className="sm:hidden">
                  Cookies pour améliorer votre expérience. Voir notre{" "}
                </span>
                <Link
                  to="/politique-de-confidentialite"
                  className="text-primary hover:underline"
                >
                  politique de confidentialité
                </Link>.
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 w-full md:w-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDecline}
                className="text-muted-foreground hover:text-foreground flex-1 md:flex-none"
              >
                Refuser
              </Button>
              <Button
                size="sm"
                onClick={handleAccept}
                className="flex-1 md:flex-none"
              >
                Accepter
              </Button>
            </div>
            <button
              onClick={handleDecline}
              className="absolute top-2 right-2 md:hidden p-1 text-muted-foreground hover:text-foreground"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

CookieConsent.displayName = "CookieConsent";

export default CookieConsent;
