import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEO from "@/components/SEO";

const MentionsLegales = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Mentions Légales - Miweha.ai"
        description="Mentions légales de Miweha.ai : éditeur du site, hébergement, propriété intellectuelle et coordonnées de contact."
        canonical="/mentions-legales"
      />
      <Header />
      <main className="container mx-auto px-4 py-24">
        <article className="max-w-3xl mx-auto">
          <h1 className="font-display text-4xl font-bold text-foreground mb-8">
            Mentions Légales
          </h1>

          <div className="prose prose-invert max-w-none space-y-8 text-muted-foreground">
            <p className="text-sm">Dernière mise à jour : {new Date().toLocaleDateString('fr-FR')}</p>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">1. Éditeur du site</h2>
              <p>
                Le présent site <a href="https://miweha.ai" className="text-primary hover:underline">miweha.ai</a> est édité par Miweha.ai.
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Dénomination :</strong> Miweha.ai</li>
                <li><strong>Adresse :</strong> 50 avenue des Champs Élysées, 75008 Paris, France</li>
                <li><strong>Email :</strong> <a href="mailto:contact@miweha.ai" className="text-primary hover:underline">contact@miweha.ai</a></li>
                <li><strong>Site web :</strong> <a href="https://miweha.ai" className="text-primary hover:underline">https://miweha.ai</a></li>
              </ul>
              <p className="text-sm italic">
                Les informations légales complètes (forme juridique, capital social, RCS, numéro TVA, directeur de la publication) seront mises à jour dès finalisation du dossier juridique.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">2. Hébergement</h2>
              <p>
                Le site est hébergé par des prestataires d'infrastructure cloud situés en Union européenne, garantissant un niveau approprié de protection des données conformément au RGPD.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">3. Propriété intellectuelle</h2>
              <p>
                L'ensemble du contenu présent sur ce site (textes, images, logos, marques, vidéos, code, design) est la propriété exclusive de Miweha.ai ou de ses partenaires et est protégé par le droit de la propriété intellectuelle.
              </p>
              <p>
                Toute reproduction, représentation, modification, publication ou adaptation de tout ou partie des éléments du site, quel que soit le moyen ou le procédé utilisé, est interdite sans l'autorisation écrite préalable de Miweha.ai.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">4. Marque</h2>
              <p>
                « Miweha.ai » et son logo sont des marques utilisées par l'éditeur. Toute utilisation non autorisée est susceptible de constituer une contrefaçon sanctionnée par le Code de la propriété intellectuelle.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">5. Liens hypertextes</h2>
              <p>
                Le site peut contenir des liens vers des sites tiers. Miweha.ai n'exerce aucun contrôle sur ces sites et décline toute responsabilité quant à leur contenu et à l'usage qui pourrait en être fait.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">6. Responsabilité</h2>
              <p>
                Miweha.ai s'efforce d'assurer l'exactitude et la mise à jour des informations diffusées sur ce site, mais ne peut garantir l'absence d'erreurs ou d'omissions. L'éditeur ne saurait être tenu responsable d'éventuels dommages directs ou indirects résultant de l'utilisation du site.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">7. Données personnelles</h2>
              <p>
                Le traitement des données personnelles est détaillé dans notre{" "}
                <a href="/politique-de-confidentialite" className="text-primary hover:underline">
                  Politique de Confidentialité
                </a>.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">8. Droit applicable</h2>
              <p>
                Les présentes mentions légales sont régies par le droit français. En cas de litige, et à défaut de résolution amiable, les tribunaux français seront seuls compétents.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-display font-semibold text-foreground">9. Contact</h2>
              <p>
                Pour toute question relative au site ou aux présentes mentions :
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Email :</strong> <a href="mailto:contact@miweha.ai" className="text-primary hover:underline">contact@miweha.ai</a></li>
                <li><strong>Adresse :</strong> 50 avenue des Champs Élysées, 75008 Paris, France</li>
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

export default MentionsLegales;
