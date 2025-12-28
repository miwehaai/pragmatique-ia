import { Link } from "react-router-dom";
import logoIaPartners from "@/assets/logo-ia-partners.png";

const Footer = () => {
  return (
    <footer className="py-12 border-t border-border/50">
      <div className="container mx-auto px-4">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <img src={logoIaPartners} alt="ia-partners logo" className="h-8 w-8 rounded-lg" />
              <span className="font-display font-semibold text-foreground">
                ia-partners
              </span>
            </div>

            {/* Links */}
            <div className="flex items-center gap-6 text-sm">
              <a href="#services" className="text-muted-foreground hover:text-foreground transition-colors">
                Services
              </a>
              <a href="#promesse" className="text-muted-foreground hover:text-foreground transition-colors">
                Promesse
              </a>
              <a href="#contact" className="text-muted-foreground hover:text-foreground transition-colors">
                Contact
              </a>
            </div>
          </div>

          {/* Legal Links & Copyright */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-6 border-t border-border/30">
            <div className="flex items-center gap-6 text-xs">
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
