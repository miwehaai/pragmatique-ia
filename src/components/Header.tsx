import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Menu, X, LogIn } from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import ContactForm from "./ContactForm";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeToggle from "./ThemeToggle";
import logoSvg from "@/assets/logo-miweha.svg";
import { useLanguage } from "@/i18n/LanguageContext";

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuId = "mobile-nav-panel";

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

  // Helper: collect focusable elements within the mobile panel
  const getFocusable = useCallback((): HTMLElement[] => {
    const root = panelRef.current;
    if (!root) return [];
    return Array.from(
      root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input, select, textarea'
      )
    ).filter(
      (el) =>
        !el.hasAttribute("disabled") &&
        el.getAttribute("aria-hidden") !== "true" &&
        el.offsetParent !== null
    );
  }, []);

  // Focus management + focus trap + Escape to close
  useEffect(() => {
    if (!isMenuOpen) return;

    // Move focus to first focusable element in the panel
    const focusables = getFocusable();
    const first = focusables[0];
    // Defer to ensure transition has applied visibility
    const t1 = window.setTimeout(() => first?.focus(), 60);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsMenuOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = getFocusable();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (active === firstEl || !panelRef.current?.contains(active)) {
          e.preventDefault();
          lastEl.focus();
        }
      } else {
        if (active === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(t1);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen, getFocusable]);

  // Restore focus to trigger when menu closes
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !isMenuOpen) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  const navLinks = [
    { label: t('common.story'), href: "/#story" },
    { label: t('common.services'), href: "/#services" },
    { label: t('common.promise'), href: "/#promesse" },
    { label: t('common.osezIA'), href: "/osez-ia", isRoute: true },
    { label: "Blog", href: "/blog", isRoute: true },
    { label: t('common.faq'), href: "/faq", isRoute: true },
    { label: t('common.contact'), href: "/#contact" },
  ];

  // Groupes pour le menu déroulant desktop (NavigationMenu)
  type MenuEntry = { label: string; href: string; description: string; isRoute?: boolean };
  const discoverGroup: MenuEntry[] = [
    { label: t('common.story'), href: "/#story", description: "Pourquoi nous existons" },
    { label: t('common.services'), href: "/#services", description: "Nos offres IA pour PME et ETI" },
    { label: t('common.promise'), href: "/#promesse", description: "Engagement et résultats" },
    { label: t('common.osezIA'), href: "/osez-ia", description: "Programme d'accompagnement", isRoute: true },
  ];
  const resourcesGroup: MenuEntry[] = [
    { label: "Blog", href: "/blog", description: "Articles et insights", isRoute: true },
    { label: t('common.faq'), href: "/faq", description: "Questions fréquentes", isRoute: true },
    { label: t('common.contact'), href: "/#contact", description: "Nous écrire" },
  ];

  const renderMenuEntry = (entry: MenuEntry) => {
    const content = (
      <div className="text-sm font-medium leading-none text-foreground">{entry.label}</div>
    );
    const description = (
      <p className="line-clamp-2 text-xs leading-snug text-muted-foreground mt-1">
        {entry.description}
      </p>
    );
    const className =
      "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground";
    return (
      <li key={entry.label}>
        <NavigationMenuLink asChild>
          {entry.isRoute ? (
            <Link to={entry.href} className={className} onClick={handleLinkClick}>
              {content}
              {description}
            </Link>
          ) : (
            <a href={entry.href} className={className} onClick={handleLinkClick}>
              {content}
              {description}
            </a>
          )}
        </NavigationMenuLink>
      </li>
    );
  };

  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/95 md:bg-background/85 backdrop-blur-lg md:backdrop-blur-xl border-b border-border/70 shadow-[0_1px_0_0_hsl(var(--border)/0.4),0_4px_20px_-12px_hsl(222_40%_11%/0.08)]">
      <div className="container mx-auto px-4 py-4">
        <nav className="flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group" onClick={handleLinkClick}>
            <img 
              src={logoSvg} 
              alt="Miweha.ai logo" 
              className="w-10 h-10 logo-glow transition-all duration-300 group-hover:scale-105"
            />
            <span className="font-display font-semibold text-xl text-foreground">
              Miweha.ai
            </span>
          </Link>

          {/* Desktop Navigation — menu déroulant + espace client + langue + thème */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3">
            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="bg-transparent text-muted-foreground hover:text-foreground data-[state=open]:text-foreground">
                    Menu
                  </NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <div className="grid grid-cols-2 gap-4 p-4 w-[520px]">
                      <div>
                        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Découvrir
                        </p>
                        <ul className="space-y-1">
                          {discoverGroup.map(renderMenuEntry)}
                        </ul>
                      </div>
                      <div>
                        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Ressources
                        </p>
                        <ul className="space-y-1">
                          {resourcesGroup.map(renderMenuEntry)}
                        </ul>
                      </div>
                      <div className="col-span-2 border-t border-border/50 pt-3 mt-1">
                        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Actions
                        </p>
                        <div className="px-1">
                          <ContactForm
                            trigger={
                              <Button className="w-full glow-sm">{t('common.contactUs')}</Button>
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>

            {/* Espace Client — visible directement dans la barre */}
            <Link to="/auth?redirect=portail" aria-label={t('common.clientArea')}>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 border-primary/30 hover:border-primary/60 hover:bg-primary/5 transition-all"
              >
                <LogIn size={15} />
                <span className="hidden lg:inline">{t('common.clientArea')}</span>
              </Button>
            </Link>

            <div className="w-px h-6 bg-border/60 mx-1" aria-hidden="true" />

            <LanguageSwitcher variant="minimal" />
            <ThemeToggle />
          </div>

          {/* Mobile actions: language + theme + burger */}
          <div className="md:hidden flex items-center gap-1">
            <LanguageSwitcher variant="minimal" />
            <ThemeToggle />
            <button
              ref={triggerRef}
              type="button"
              className="text-foreground p-2 -mr-2 hover:bg-secondary/50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label={isMenuOpen ? t('header.closeMenu') : t('header.openMenu')}
              aria-expanded={isMenuOpen}
              aria-controls={mobileMenuId}
              aria-haspopup="dialog"
            >
              {isMenuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Navigation Overlay */}
      <div
        ref={panelRef}
        id={mobileMenuId}
        role="dialog"
        aria-modal="true"
        aria-label={t('header.openMenu')}
        aria-hidden={!isMenuOpen}
        {...(!isMenuOpen ? { inert: "" as unknown as boolean } : {})}
        className={`md:hidden fixed inset-0 top-[73px] bg-background/98 backdrop-blur-xl border-t border-border/60 shadow-2xl transition-all duration-300 ease-out ${
          isMenuOpen ? "opacity-100 visible translate-y-0" : "opacity-0 invisible -translate-y-4 pointer-events-none"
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
            
            {/* Language & theme already in header bar on mobile */}

            <div 
              className={`mt-4 flex flex-col gap-3 transition-all duration-300 ${
                isMenuOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: isMenuOpen ? "300ms" : "0ms" }}
            >
              <ContactForm
                trigger={<Button className="w-full glow-sm text-lg py-6">{t('common.contactUs')}</Button>}
              />
              <Link to="/auth?redirect=portail" onClick={handleLinkClick}>
                <Button variant="outline" className="w-full gap-2 text-lg py-6">
                  <LogIn size={20} />
                  {t('common.clientArea')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
