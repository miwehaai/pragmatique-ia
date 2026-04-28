import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Instagram, Linkedin, LogIn, Users, Mail, MapPin, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageContext";
import logoSvg from "@/assets/logo-miweha.svg";

const Footer = forwardRef<HTMLElement>((_, ref) => {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  const navColumns = [
    {
      title: t('common.services'),
      links: [
        { label: t('common.services'), href: "/#services", isRoute: false },
        { label: t('common.promise'), href: "/#promesse", isRoute: false },
        { label: t('common.osezIA'), href: "/osez-ia", isRoute: true },
      ],
    },
    {
      title: t('common.resources') ?? "Ressources",
      links: [
        { label: "Blog", href: "/blog", isRoute: true },
        { label: t('common.faq'), href: "/faq", isRoute: true },
        { label: t('common.becomePartner'), href: "/devenir-partenaire", isRoute: true },
      ],
    },
    {
      title: t('common.legal') ?? "Légal",
      links: [
        { label: t('common.cgv'), href: "/cgv", isRoute: true },
        { label: t('common.privacyPolicy'), href: "/politique-de-confidentialite", isRoute: true },
        { label: t('common.legalNotice'), href: "/mentions-legales", isRoute: true },
      ],
    },
  ];

  const renderLink = (link: { label: string; href: string; isRoute: boolean }) => {
    const className =
      "group inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors py-1";
    return link.isRoute ? (
      <Link key={link.label} to={link.href} className={className}>
        {link.label}
      </Link>
    ) : (
      <a key={link.label} href={link.href} className={className}>
        {link.label}
      </a>
    );
  };

  return (
    <footer
      ref={ref}
      className="relative mt-24 border-t border-border-subtle bg-surface-chrome"
    >
      {/* Subtle tech grid backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-tech-grid opacity-60 pointer-events-none"
      />
      {/* Top hairline glow */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent"
      />

      <div className="container mx-auto px-4 py-16 relative">
        {/* ===== Top: Brand block + nav columns + CTA card ===== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand block */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            <Link to="/" className="flex items-center gap-3 group w-fit">
              <img
                src={logoSvg}
                alt="Miweha.ai logo"
                className="w-10 h-10 logo-glow transition-transform duration-300 group-hover:scale-105"
              />
              <span className="font-display font-semibold text-xl text-foreground">
                Miweha.ai
              </span>
            </Link>

            <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
              {t('footer.tagline') ?? "L'IA souveraine au service de chaque collaborateur. Audit, déploiement et formation pour PME et ETI."}
            </p>

            {/* Contact mini-block */}
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <a
                href="mailto:contact@miweha.ai"
                className="inline-flex items-center gap-2 hover:text-foreground transition-colors w-fit"
              >
                <Mail size={14} className="text-primary" />
                contact@miweha.ai
              </a>
              <p className="inline-flex items-start gap-2">
                <MapPin size={14} className="text-primary mt-0.5 shrink-0" />
                <span>{t('common.address')}</span>
              </p>
            </div>

            {/* Social */}
            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://www.instagram.com/miweha.ai/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-9 h-9 rounded-lg surface-1 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-all"
              >
                <Instagram size={16} />
              </a>
              <a
                href="https://www.linkedin.com/company/miweha-ai"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="w-9 h-9 rounded-lg surface-1 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-all"
              >
                <Linkedin size={16} />
              </a>
            </div>
          </div>

          {/* Nav columns */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {navColumns.map((col) => (
              <div key={col.title} className="flex flex-col gap-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {col.title}
                </h4>
                <nav className="flex flex-col gap-1">
                  {col.links.map(renderLink)}
                </nav>
              </div>
            ))}
          </div>

          {/* CTA card — Espaces */}
          <div className="lg:col-span-3">
            <div className="surface-2 rounded-xl p-5 flex flex-col gap-3">
              <h4 className="text-sm font-semibold text-foreground">
                {t('footer.accessTitle') ?? "Vos espaces"}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('footer.accessDescription') ?? "Connectez-vous pour accéder à votre portail dédié."}
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <Link to="/auth?redirect=portail" className="w-full">
                  <Button size="sm" className="w-full gap-2 glow-sm">
                    <LogIn size={14} />
                    {t('common.clientArea')}
                    <ArrowUpRight size={14} className="ml-auto opacity-70" />
                  </Button>
                </Link>
                <Link to="/auth?redirect=partenaire" className="w-full">
                  <Button size="sm" variant="outline" className="w-full gap-2">
                    <Users size={14} />
                    {t('common.partnerArea')}
                    <ArrowUpRight size={14} className="ml-auto opacity-70" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* ===== Bottom bar ===== */}
        <div className="mt-12 pt-6 border-t border-border-subtle flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground text-center md:text-left">
            © {year} Miweha.ai. {t('common.allRightsReserved')}
          </p>
          <div className="flex items-center gap-4">
            <LanguageSwitcher variant="minimal" />
            <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              {t('footer.madeIn') ?? "Conçu en France"}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = "Footer";

export default Footer;
