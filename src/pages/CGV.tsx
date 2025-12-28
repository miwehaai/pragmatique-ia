import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEO from "@/components/SEO";

const CGV = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Conditions Générales de Vente - CGV"
        description="Consultez les conditions générales de vente d'ia-partners : tarifs, délais, propriété intellectuelle, confidentialité et responsabilité pour nos services de conseil en IA."
        canonical="/cgv"
      />
      <Header />
      <main className="container mx-auto px-4 py-24">
        <article className="max-w-3xl mx-auto">
          <h1 className="font-display text-4xl font-bold text-foreground mb-8">
            Conditions Générales de Vente
          </h1>
          
          <div className="prose prose-invert max-w-none space-y-8 text-muted-foreground">
            <p className="text-sm">Dernière mise à jour : {new Date().toLocaleDateString('fr-FR')}</p>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">1. Objet</h2>
              <p>
                Les présentes Conditions Générales de Vente (CGV) régissent les relations contractuelles entre ia-partners 
                et ses clients dans le cadre de la fourniture de services de conseil et d'accompagnement en intelligence artificielle.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">2. Services proposés</h2>
              <p>ia-partners propose les services suivants :</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Audit IA : Analyse des processus et identification des opportunités d'automatisation</li>
                <li>Automatisation : Mise en place de workflows automatisés avec l'IA</li>
                <li>Agents IA personnalisés : Création d'assistants virtuels sur mesure</li>
                <li>Formation : Accompagnement des équipes dans l'adoption de l'IA</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">3. Devis et commandes</h2>
              <p>
                Tout engagement de prestation fait l'objet d'un devis préalable détaillé. Le devis est valable 30 jours 
                à compter de sa date d'émission. La commande devient ferme et définitive après signature du devis par le client.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">4. Tarifs et paiement</h2>
              <p>
                Les prix sont indiqués en euros hors taxes. Le paiement s'effectue selon les modalités définies dans le devis, 
                généralement 30% à la commande et le solde à la livraison. Tout retard de paiement entraîne l'application 
                de pénalités de retard.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">5. Délais de réalisation</h2>
              <p>
                Les délais de réalisation sont donnés à titre indicatif. ia-partners s'engage à mettre en œuvre tous les moyens 
                nécessaires pour respecter les délais convenus. Tout retard significatif sera communiqué au client.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">6. Propriété intellectuelle</h2>
              <p>
                Sauf accord contraire, les livrables produits dans le cadre des prestations deviennent la propriété du client 
                après paiement intégral. ia-partners conserve la propriété de ses méthodes, outils et savoir-faire.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">7. Confidentialité</h2>
              <p>
                Les parties s'engagent à maintenir confidentielles toutes les informations échangées dans le cadre 
                de leur collaboration. Cette obligation perdure après la fin de la relation contractuelle.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">8. Responsabilité</h2>
              <p>
                ia-partners s'engage à exécuter ses prestations avec diligence et professionnalisme. Sa responsabilité 
                est limitée au montant des prestations facturées. ia-partners ne peut être tenue responsable des dommages 
                indirects ou consécutifs.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">9. Résiliation</h2>
              <p>
                Chaque partie peut résilier le contrat en cas de manquement grave de l'autre partie, après mise en demeure 
                restée sans effet pendant 15 jours. En cas de résiliation anticipée, les prestations réalisées restent dues.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">10. Droit applicable</h2>
              <p>
                Les présentes CGV sont soumises au droit français. Tout litige sera soumis à la compétence exclusive 
                des tribunaux compétents.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">11. Contact</h2>
              <p>
                Pour toute question relative aux présentes CGV, vous pouvez nous contacter :
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Adresse :</strong> 50 avenue des Champs Élysées, 75008 Paris</li>
                <li><strong>Email :</strong> <a href="mailto:contact@i-a.partners" className="text-primary hover:underline">contact@i-a.partners</a></li>
                <li><strong>Site web :</strong> <a href="https://i-a.partners" className="text-primary hover:underline">i-a.partners</a></li>
              </ul>
            </section>
          </div>
        </article>
      </main>
      <Footer />
      <ChatBot />
    </div>
  );
};

export default CGV;
