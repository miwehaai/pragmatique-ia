import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import ServicesSection from "@/components/ServicesSection";
import PromiseSection from "@/components/PromiseSection";
import OsezIASection from "@/components/OsezIASection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import CookieConsent from "@/components/CookieConsent";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <HeroSection />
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
