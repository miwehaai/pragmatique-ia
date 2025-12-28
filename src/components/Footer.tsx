import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="py-12 border-t border-border/50">
      <div className="container mx-auto px-4">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-black flex items-center justify-center shadow-lg shadow-primary/20 border border-primary/30">
                <span className="text-primary font-bold tracking-tight" style={{ fontFamily: "'Noto Serif', serif" }}><span className="text-xl">α</span><sup className="text-[9px] italic ml-0.5">i</sup></span>
              </div>
              <span className="font-display font-semibold text-foreground">
                iα-partners
              </span>
            </div>

            {/* Links */}
            <div className="flex items-center gap-6 text-sm">
              <a href="/#services" className="text-muted-foreground hover:text-foreground transition-colors">
                Services
              </a>
              <a href="/#promesse" className="text-muted-foreground hover:text-foreground transition-colors">
                Promesse
              </a>
              <a href="/#contact" className="text-muted-foreground hover:text-foreground transition-colors">
                Contact
              </a>
            </div>
          </div>

          {/* Legal Links & Copyright */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-6 border-t border-border/30">
            <div className="flex items-center gap-6 text-xs">
              <Link to="/faq" className="text-muted-foreground hover:text-foreground transition-colors">
                FAQ
              </Link>
              <Link to="/cgv" className="text-muted-foreground hover:text-foreground transition-colors">
                Conditions Générales de Vente
              </Link>
              <Link to="/politique-de-confidentialite" className="text-muted-foreground hover:text-foreground transition-colors">
                Politique de Confidentialité
              </Link>
            </div>
            <p className="text-xs text-muted-foreground">
              © 2024 ia-partners. Tous droits réservés.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
