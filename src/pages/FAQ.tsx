import { useRef } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot, { ChatBotRef } from "@/components/ChatBot";
import ContactForm from "@/components/ContactForm";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle, MessageCircle, Mail } from "lucide-react";
import SEO from "@/components/SEO";

const faqs = [
  {
    question: "Qu'est-ce que l'IA souveraine ?",
    answer: "L'IA souveraine désigne des solutions d'intelligence artificielle hébergées en France, respectant la réglementation européenne (RGPD) et garantissant la confidentialité de vos données. Contrairement aux solutions américaines, vos données restent sur le territoire français et ne sont pas soumises au Cloud Act."
  },
  {
    question: "Quels types d'entreprises accompagnez-vous ?",
    answer: "Nous accompagnons toutes les entreprises, quelle que soit leur taille : entrepreneurs individuels, freelances, TPE, PME, ETI et grands groupes. Notre approche sur-mesure s'adapte à vos besoins spécifiques, que vous soyez seul ou avec plusieurs centaines de collaborateurs."
  },
  {
    question: "Combien de temps dure un diagnostic Data & IA ?",
    answer: "La durée d'un diagnostic varie selon la complexité de votre organisation et vos objectifs. Nous adaptons notre méthodologie à votre contexte pour vous fournir une analyse pertinente et des recommandations actionnables dans les meilleurs délais."
  },
  {
    question: "Quels sont les délais pour déployer une solution IA ?",
    answer: "Chaque projet est unique et les délais dépendent de nombreux facteurs : complexité, périmètre, disponibilité des équipes. Nous privilégions une approche itérative avec des résultats visibles rapidement, tout en construisant des solutions pérennes."
  },
  {
    question: "Mes données sont-elles sécurisées ?",
    answer: "Absolument. Nous déployons des modèles IA en local ou sur des serveurs cloud français. Vos données ne quittent jamais votre infrastructure ou le territoire français. Nous sommes conformes RGPD et appliquons les meilleures pratiques de cybersécurité."
  },
  {
    question: "Faut-il des compétences techniques en interne ?",
    answer: "Non, notre accompagnement inclut la formation de vos équipes. Nous rendons l'IA accessible à tous, des dirigeants aux opérationnels. Nos solutions sont conçues pour être utilisées sans expertise technique particulière."
  },
  {
    question: "Quel est le coût d'un projet IA ?",
    answer: "Le coût d'un projet dépend de vos objectifs, de la complexité et du périmètre souhaité. Nous proposons des solutions adaptées à différents budgets et privilégions toujours une approche orientée retour sur investissement. Contactez-nous pour obtenir une estimation personnalisée."
  },
  {
    question: "Comment mesurez-vous le retour sur investissement ?",
    answer: "Nous définissons ensemble des KPIs clairs dès le départ : temps gagné, réduction des erreurs, augmentation de la productivité, satisfaction client. Nous suivons ces indicateurs tout au long du projet et vous fournissons des rapports réguliers."
  },
  {
    question: "Qu'est-ce que le programme Osez IA ?",
    answer: "Osez IA est un programme de subventions de l'État permettant aux entreprises éligibles de financer jusqu'à 50% de leur projet d'intégration IA. Nous vous accompagnons dans le montage du dossier et la mise en œuvre du projet."
  },
  {
    question: "Proposez-vous un support après le déploiement ?",
    answer: "Oui, nous proposons plusieurs formules de support : maintenance corrective, évolutions fonctionnelles, formation continue des équipes. Notre objectif est de vous rendre autonomes tout en restant disponibles pour vous accompagner."
  }
];

const FAQ = () => {
  const chatBotRef = useRef<ChatBotRef>(null);

  const handleOpenChatBot = () => {
    chatBotRef.current?.open();
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO
        title="FAQ - Questions fréquentes sur l'IA pour entreprises"
        description="Trouvez les réponses à vos questions sur l'IA souveraine, le programme Osez l'IA de BPI France, les délais, coûts et accompagnement proposés par ia-partners."
        canonical="/faq"
        structuredData={faqSchema}
      />
      <Header />
      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4">
          {/* Header */}
          <header className="max-w-3xl mx-auto text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <HelpCircle className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-medium text-primary">
                Questions fréquentes
              </span>
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold mb-6">
              Foire aux <span className="text-gradient">Questions</span>
            </h1>
            <p className="text-lg text-muted-foreground">
              Retrouvez les réponses aux questions les plus fréquentes sur nos services 
              d'accompagnement en intelligence artificielle.
            </p>
          </header>

          {/* FAQ Accordion */}
          <section className="max-w-3xl mx-auto" aria-label="Questions fréquemment posées">
            <Accordion type="single" collapsible className="space-y-4">
              {faqs.map((faq, index) => (
                <AccordionItem 
                  key={index} 
                  value={`item-${index}`}
                  className="bg-card/50 border border-border/50 rounded-xl px-6 data-[state=open]:border-primary/30 transition-colors"
                >
                  <AccordionTrigger className="text-left font-display font-semibold hover:text-primary transition-colors py-6">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pb-6 leading-relaxed">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          {/* Contact CTA */}
          <aside className="max-w-3xl mx-auto mt-16 text-center p-8 bg-secondary/30 rounded-2xl border border-border/50">
            <h2 className="text-xl font-display font-semibold mb-2">
              Vous n'avez pas trouvé la réponse à votre question ?
            </h2>
            <p className="text-muted-foreground mb-6">
              Notre équipe et notre assistant IA sont là pour vous aider.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <button
                onClick={handleOpenChatBot}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Demander à notre agent IA
              </button>
              <ContactForm
                trigger={
                  <button className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-secondary text-secondary-foreground rounded-lg font-medium hover:bg-secondary/80 transition-colors border border-border">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    Contactez-nous
                  </button>
                }
              />
            </div>
          </aside>
        </div>
      </main>
      <Footer />
      <ChatBot ref={chatBotRef} />
    </div>
  );
};

export default FAQ;
