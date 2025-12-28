import { Button } from "@/components/ui/button";
import { Mail, ArrowRight, Rocket } from "lucide-react";
import ContactForm from "./ContactForm";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";

const CTASection = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.2 });

  return (
    <section id="contact" className="py-24 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto">
          {/* Main CTA Card */}
          <div 
            ref={ref}
            className={`relative rounded-2xl border border-primary/20 bg-card/80 backdrop-blur-sm p-6 sm:p-8 md:p-12 text-center glow transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-12 scale-95"
            }`}
          >
            <div 
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6 transition-all duration-500 delay-200 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
              }`}
            >
              <Rocket className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                Prêt à transformer votre entreprise ?
              </span>
            </div>

            <h2 
              className={`text-2xl sm:text-3xl md:text-5xl font-display font-bold mb-4 transition-all duration-500 delay-300 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
            >
              Boostez votre{" "}
              <span className="text-gradient">rentabilité</span>{" "}
              avec l'IA
            </h2>
            <p 
              className={`text-lg text-muted-foreground max-w-2xl mx-auto mb-8 transition-all duration-500 delay-400 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
            >
              Discutons de votre projet et découvrez comment l'intelligence artificielle 
              peut transformer vos processus et accélérer votre croissance.
            </p>

            <div 
              className={`flex flex-col sm:flex-row items-center justify-center gap-4 mb-10 transition-all duration-500 delay-500 ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
            >
              <ContactForm
                trigger={
                  <Button size="lg" className="glow-sm text-lg px-8 py-6">
                    Parlons de votre projet
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                }
              />
            </div>

            {/* Contact Info */}
            <div 
              className={`flex items-center justify-center pt-8 border-t border-border/50 transition-all duration-500 delay-600 ${
                isVisible ? "opacity-100" : "opacity-0"
              }`}
            >
              <a 
                href="mailto:contact@i-a.partners" 
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Mail className="w-5 h-5 text-primary" />
                contact@i-a.partners
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTASection;
