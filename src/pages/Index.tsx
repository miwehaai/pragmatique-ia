import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import StorySection from "@/components/StorySection";
import ServicesSection from "@/components/ServicesSection";
import PromiseSection from "@/components/PromiseSection";
import OsezIASection from "@/components/OsezIASection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import CookieConsent from "@/components/CookieConsent";
import SEO from "@/components/SEO";

const Index = () => {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Miweha.ai",
    description: "Cabinet de conseil en intelligence artificielle pour PME et ETI",
    url: "https://miweha.ai",
    logo: "https://miweha.ai/logo-miweha.svg",
    sameAs: [],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: ["French"],
    },
    areaServed: "FR",
    serviceType: ["Conseil en IA", "Transformation digitale", "Audit IA", "Formation IA"],
  };

  const servicesSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Conseil en Intelligence Artificielle",
    provider: {
      "@type": "Organization",
      name: "Miweha.ai",
    },
    areaServed: "France",
    description: "Accompagnement des PME et ETI dans leur transformation IA avec des solutions souveraines",
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Miweha.ai - Conseil en Intelligence Artificielle pour PME & ETI"
        description="Miweha.ai accompagne les PME, ETI et cabinets professionnels dans leur transformation digitale grâce à l'IA souveraine. Experts France Num & BPI France. Résultats mesurables dès les premières semaines."
        canonical="/"
        structuredData={[organizationSchema, servicesSchema]}
      />
      <Header />
      <main>
        <HeroSection />
        <StorySection />
        <ServicesSection />
        <PromiseSection />
        <OsezIASection />
        <CTASection />
      </main>
      <Footer />
      <ChatBot />
      <CookieConsent />
    </div>
  );
};

export default Index;
