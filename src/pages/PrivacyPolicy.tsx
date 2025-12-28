import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEO from "@/components/SEO";

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Politique de Confidentialité - Protection des données RGPD"
        description="Découvrez comment ia-partners protège vos données personnelles conformément au RGPD. Informations sur la collecte, l'utilisation et vos droits sur vos données."
        canonical="/politique-de-confidentialite"
      />
      <Header />
      <main className="container mx-auto px-4 py-24">
        <article className="max-w-3xl mx-auto">
          <h1 className="font-display text-4xl font-bold text-foreground mb-8">
            Politique de Confidentialité
          </h1>
          
          <div className="prose prose-invert max-w-none space-y-8 text-muted-foreground">
            <p className="text-sm">Dernière mise à jour : {new Date().toLocaleDateString('fr-FR')}</p>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">1. Introduction</h2>
              <p>
                ia-partners s'engage à protéger la vie privée de ses utilisateurs. Cette politique de confidentialité 
                explique comment nous collectons, utilisons et protégeons vos données personnelles conformément 
                au Règlement Général sur la Protection des Données (RGPD).
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">2. Responsable du traitement</h2>
              <p>
                Le responsable du traitement des données personnelles est ia-partners.
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Adresse :</strong> 50 avenue des Champs Élysées, 75008 Paris</li>
                <li><strong>Email :</strong> <a href="mailto:contact@i-a.partners" className="text-primary hover:underline">contact@i-a.partners</a></li>
                <li><strong>Site web :</strong> <a href="https://i-a.partners" className="text-primary hover:underline">i-a.partners</a></li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">3. Données collectées</h2>
              <p>Nous collectons les données suivantes :</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Données d'identification :</strong> nom, prénom, email, téléphone</li>
                <li><strong>Données professionnelles :</strong> nom de l'entreprise, poste, secteur d'activité</li>
                <li><strong>Données de navigation :</strong> adresse IP, cookies, pages visitées</li>
                <li><strong>Données de communication :</strong> messages envoyés via nos formulaires ou chatbot</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">4. Finalités du traitement</h2>
              <p>Vos données sont utilisées pour :</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Répondre à vos demandes de contact et d'information</li>
                <li>Établir et gérer la relation commerciale</li>
                <li>Améliorer nos services et notre site web</li>
                <li>Vous envoyer des communications commerciales (avec votre consentement)</li>
                <li>Respecter nos obligations légales</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">5. Base légale</h2>
              <p>Le traitement de vos données est fondé sur :</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Votre consentement pour les communications marketing</li>
                <li>L'exécution d'un contrat ou de mesures précontractuelles</li>
                <li>Notre intérêt légitime à améliorer nos services</li>
                <li>Le respect de nos obligations légales</li>
              </ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">6. Durée de conservation</h2>
              <p>
                Vos données sont conservées pendant la durée nécessaire aux finalités pour lesquelles elles ont été 
                collectées, puis archivées conformément aux obligations légales (généralement 5 ans après la fin 
                de la relation commerciale).
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">7. Partage des données</h2>
              <p>
                Vos données peuvent être partagées avec nos prestataires techniques (hébergement, emailing) 
                dans le respect du RGPD. Nous ne vendons jamais vos données à des tiers. En cas de transfert 
                hors UE, nous veillons à mettre en place des garanties appropriées.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">8. Sécurité</h2>
              <p>
                Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger 
                vos données contre tout accès non autorisé, modification, divulgation ou destruction.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">9. Vos droits</h2>
              <p>Conformément au RGPD, vous disposez des droits suivants :</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Droit d'accès :</strong> obtenir une copie de vos données</li>
                <li><strong>Droit de rectification :</strong> corriger vos données inexactes</li>
                <li><strong>Droit à l'effacement :</strong> demander la suppression de vos données</li>
                <li><strong>Droit à la limitation :</strong> limiter le traitement de vos données</li>
                <li><strong>Droit à la portabilité :</strong> recevoir vos données dans un format structuré</li>
                <li><strong>Droit d'opposition :</strong> vous opposer au traitement de vos données</li>
              </ul>
              <p>
                Pour exercer ces droits, contactez-nous via notre formulaire de contact. Vous pouvez également 
                introduire une réclamation auprès de la CNIL.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">10. Cookies</h2>
              <p>
                Notre site utilise des cookies pour améliorer votre expérience de navigation et analyser 
                le trafic. Vous pouvez gérer vos préférences de cookies via les paramètres de votre navigateur.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">11. Modifications</h2>
              <p>
                Nous nous réservons le droit de modifier cette politique de confidentialité à tout moment. 
                Les modifications seront publiées sur cette page avec la date de mise à jour.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">12. Contact</h2>
              <p>
                Pour toute question concernant cette politique ou vos données personnelles :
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

export default PrivacyPolicy;
