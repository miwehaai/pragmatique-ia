import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import EligibilityForm from "@/components/EligibilityForm";
import { Badge } from "@/components/ui/badge";
import { Euro, Users, TrendingUp, ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";

const OsezIA = () => {
  const advantages = [
    {
      icon: Euro,
      title: "Financement jusqu'à 50%",
      description: "Bénéficiez d'aides BPI France pour financer votre transformation IA"
    },
    {
      icon: Users,
      title: "Experts France Num & BPI France",
      description: "Nos experts IA sont reconnus et qualifiés par France Num et BPI France"
    },
    {
      icon: TrendingUp,
      title: "Diagnostic IA complet (10 jours)",
      description: "Audit approfondi de votre entreprise pour identifier les opportunités IA"
    }
  ];

  const programSchema = {
    "@context": "https://schema.org",
    "@type": "GovernmentService",
    name: "Programme Osez l'IA",
    description: "Programme BPI France d'accompagnement des PME et ETI dans leur transformation IA avec financement jusqu'à 50%",
    provider: {
      "@type": "Organization",
      name: "ia-partners",
    },
    areaServed: "France",
    serviceType: "Diagnostic IA",
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Programme Osez l'IA - Financement BPI France jusqu'à 50%"
        description="Bénéficiez du programme Osez l'IA de BPI France. Nos experts qualifiés France Num réalisent votre diagnostic IA en 10 jours. Financement jusqu'à 50%. Testez votre éligibilité gratuitement."
        canonical="/osez-ia"
        structuredData={programSchema}
      />
      <Header />
      <main>
        {/* Hero Section */}
        <section className="pt-32 pb-16 relative overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/10 rounded-full blur-3xl animate-pulse delay-1000" />
          </div>

          <div className="container mx-auto px-4 relative z-10">
            <div className="max-w-4xl mx-auto text-center">
              <Badge variant="outline" className="mb-6 border-primary/30 text-primary">
                Programme BPI France
              </Badge>
              <h1 className="text-4xl md:text-6xl font-display font-bold leading-tight mb-6">
                Programme{" "}
                <span className="text-gradient">Osez l'IA</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
                Nos experts IA, reconnus et qualifiés France Num et BPI France, vous accompagnent 
                dans votre diagnostic IA et audit en entreprise (10 jours) pour accélérer votre transformation digitale.
              </p>
            </div>
          </div>
        </section>

        {/* Advantages Section */}
        <section className="py-16 bg-secondary/30">
          <div className="container mx-auto px-4">
            <h2 className="sr-only">Avantages du programme Osez l'IA</h2>
            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {advantages.map((advantage, index) => (
                <article 
                  key={index}
                  className="bg-card border border-border/50 rounded-xl p-6 text-center"
                >
                  <div className="w-14 h-14 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
                    <advantage.icon className="w-7 h-7 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-display font-semibold mb-2">
                    {advantage.title}
                  </h3>
                  <p className="text-muted-foreground">
                    {advantage.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Eligibility Section */}
        <section className="py-20" aria-labelledby="eligibility-title">
          <div className="container mx-auto px-4">
            <div className="max-w-xl mx-auto">
              {/* Form Card */}
              <div className="bg-card border border-border/50 rounded-2xl p-8 text-center">
                <h2 id="eligibility-title" className="text-2xl font-display font-semibold mb-4">
                  Testez votre éligibilité
                </h2>
                <p className="text-muted-foreground mb-6">
                  Répondez à quelques questions pour savoir si vous pouvez 
                  bénéficier du programme.
                </p>
                <EligibilityForm 
                  trigger={
                    <button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-4 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors">
                      Faire le test d'éligibilité
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  }
                />
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-20 bg-secondary/30" aria-labelledby="process-title">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center">
              <h2 id="process-title" className="text-3xl font-display font-bold mb-12">
                Notre accompagnement
              </h2>
              <div className="grid md:grid-cols-3 gap-8">
                <article className="relative">
                  <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-display font-bold text-xl flex items-center justify-center mx-auto mb-4" aria-hidden="true">
                    1
                  </div>
                  <h3 className="font-semibold mb-2">Test d'éligibilité</h3>
                  <p className="text-muted-foreground text-sm">
                    Vérifiez en quelques clics si votre entreprise peut bénéficier du programme
                  </p>
                </article>
                <article className="relative">
                  <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-display font-bold text-xl flex items-center justify-center mx-auto mb-4" aria-hidden="true">
                    2
                  </div>
                  <h3 className="font-semibold mb-2">Audit & Diagnostic IA (10 jours)</h3>
                  <p className="text-muted-foreground text-sm">
                    Nos experts qualifiés France Num et BPI France analysent vos besoins et opportunités
                  </p>
                </article>
                <article className="relative">
                  <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground font-display font-bold text-xl flex items-center justify-center mx-auto mb-4" aria-hidden="true">
                    3
                  </div>
                  <h3 className="font-semibold mb-2">Accompagnement sur mesure</h3>
                  <p className="text-muted-foreground text-sm">
                    Montage du dossier de financement et déploiement de solutions IA adaptées
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <ChatBot />
    </div>
  );
};

export default OsezIA;
