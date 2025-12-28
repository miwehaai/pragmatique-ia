import { Button } from "@/components/ui/button";
import { ArrowRight, Award } from "lucide-react";
import { Link } from "react-router-dom";
import EligibilityForm from "./EligibilityForm";

const OsezIASection = () => {
  return (
    <section className="py-20 bg-secondary/30">
      <div className="container mx-auto px-4">
        <div className="max-w-5xl mx-auto">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            {/* Content */}
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-4">
                <Award className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-primary">
                  Programme BPI France
                </span>
              </div>
              <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
                Éligible au programme{" "}
                <span className="text-gradient">Osez l'IA</span> ?
              </h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Nos experts IA, reconnus et qualifiés France Num et BPI France, vous accompagnent 
                dans votre diagnostic IA et audit en entreprise (10 jours). 
                Bénéficiez d'aides pour financer votre transformation digitale.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <EligibilityForm 
                  trigger={
                    <Button variant="outline" className="border-primary/30 hover:bg-primary/10">
                      Tester mon éligibilité
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  }
                />
                <Link to="/osez-ia">
                  <Button variant="ghost" className="text-muted-foreground hover:text-foreground">
                    En savoir plus
                  </Button>
                </Link>
              </div>
            </div>

            {/* Visual */}
            <div className="relative">
              <div className="bg-card border border-border/50 rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Award className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">Programme Osez l'IA</p>
                    <p className="text-sm text-muted-foreground">BPI France</p>
                  </div>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Financement jusqu'à 50%
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Experts qualifiés France Num & BPI France
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    Diagnostic IA complet (10 jours)
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default OsezIASection;
