import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Instagram, Linkedin, LogIn, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageContext";

const Footer = forwardRef<HTMLElement>((_, ref) => {
  const { t } = useLanguage();
  
  return (
    <footer ref={ref} className="py-12 border-t border-border/50">
      <div className="container mx-auto px-4">
        <div className="flex flex-col gap-8">
          {/* Top section */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Logo + Social */}
            <div className="flex items-center gap-4">
              <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-black flex items-center justify-center shadow-lg shadow-primary/20 border border-primary/30">
                  <span className="text-primary font-bold tracking-tight" style={{ fontFamily: "'Noto Serif', serif" }}>
                    <span className="text-xl">α</span>
                    <sup className="text-[9px] italic ml-0.5">i</sup>
                  </span>
                </div>
                <span className="font-display font-semibold text-foreground">
                  iα-partners
                </span>
              </Link>
              <div className="flex items-center gap-3 ml-2">
                <a 
                  href="https://www.instagram.com/mypartners.ai/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Instagram"
                >
                  <Instagram size={20} />
                </a>
                <a 
                  href="https://www.linkedin.com/company/i-a-partners" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="LinkedIn"
                >
                  <Linkedin size={20} />
                </a>
              </div>
            </div>

            {/* Main Links */}
            <nav className="flex flex-wrap items-center justify-center gap-4 md:gap-6 text-sm">
              <a href="/#services" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.services')}
              </a>
              <a href="/#promesse" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.promise')}
              </a>
              <Link to="/osez-ia" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.osezIA')}
              </Link>
              <Link to="/faq" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.faq')}
              </Link>
              <Link to="/devenir-partenaire" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.becomePartner')}
              </Link>
              <a href="/#contact" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.contact')}
              </a>
              <LanguageSwitcher variant="minimal" />
              <Link to="/auth?redirect=portail">
                <Button variant="outline" size="sm" className="gap-2">
                  <LogIn size={14} />
                  {t('common.clientArea')}
                </Button>
              </Link>
              <Link to="/auth?redirect=partenaire">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
                  <Users size={14} />
                  {t('common.partnerArea')}
                </Button>
              </Link>
            </nav>
          </div>

          {/* Address */}
          <div className="text-center text-sm text-muted-foreground">
            <p>{t('common.address')}</p>
            <p className="mt-1">
              <a href="mailto:contact@miweha.ai" className="hover:text-foreground transition-colors">
                contact@miweha.ai
              </a>
            </p>
          </div>

          {/* Legal Links & Copyright */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-6 border-t border-border/30">
            <nav className="flex flex-wrap items-center justify-center gap-4 md:gap-6 text-xs">
              <Link to="/cgv" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.cgv')}
              </Link>
              <Link to="/politique-de-confidentialite" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.privacyPolicy')}
              </Link>
              <Link to="/mentions-legales" className="text-muted-foreground hover:text-foreground transition-colors py-1">
                {t('common.legalNotice')}
              </Link>
            </nav>
            <p className="text-xs text-muted-foreground text-center">
              © {new Date().getFullYear()} Miweha.ai. {t('common.allRightsReserved')}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = "Footer";

export default Footer;
