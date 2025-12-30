import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const documentTypeLabels: Record<string, string> = {
  nda: "Accord de confidentialité (NDA)",
  subcontract: "Contrat de sous-traitance",
  quote: "Devis",
  invoice: "Facture",
  support_contract: "Contrat d'accompagnement",
  bpi_file: "Dossier BPI",
};

interface DocumentRequest {
  documentType: string;
  recipientName: string;
  recipientEmail: string;
  recipientCompany?: string;
  // NDA specific fields
  recipientLegalForm?: string;
  recipientAddress?: string;
  recipientRepresentative?: string;
  recipientFunction?: string;
  nonSolicitationAmount?: string;
  // Shared fields
  projectDescription?: string;
  confidentialityDuration?: string;
  // Quote/Invoice fields
  description?: string;
  amount?: string;
  paymentTerms?: string;
  validityDays?: string;
  // Contract fields
  serviceDescription?: string;
  startDate?: string;
  endDate?: string;
  paymentSchedule?: string;
  // BPI fields
  projectName?: string;
  fundingAmount?: string;
  projectDuration?: string;
  objectives?: string;
}

function generateNDAContent(data: DocumentRequest): string {
  const nonSolicitationAmount = data.nonSolicitationAmount || "30000";
  const formattedAmount = parseFloat(nonSolicitationAmount).toLocaleString("fr-FR");
  const today = new Date().toLocaleDateString("fr-FR");

  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; background: linear-gradient(180deg, #0a0f14 0%, #0d1117 100%); color: #e6e9ed;">
      
      <!-- En-tête -->
      <div style="border-bottom: 2px solid #00b4b4; padding-bottom: 20px; margin-bottom: 30px;">
        <h1 style="color: #00b4b4; margin: 0; font-size: 28px; font-weight: 700;">IA-Partners</h1>
        <p style="color: #9ca3af; margin: 5px 0;">50 avenue des Champs-Élysées, 75008 Paris</p>
        <p style="color: #9ca3af; margin: 5px 0;">SIREN en cours d'obtention</p>
        <p style="color: #9ca3af; margin: 5px 0;">Représentée par Mimouni Rubens, en qualité de Directeur commercial</p>
      </div>

      <!-- Titre -->
      <div style="text-align: center; margin: 40px 0;">
        <h2 style="color: #00b4b4; font-size: 24px; margin: 0; letter-spacing: 1px;">ACCORD DE CONFIDENTIALITÉ</h2>
      </div>

      <!-- Parties -->
      <div style="margin-bottom: 30px;">
        <p style="font-weight: 600; color: #fff;">Entre les soussignés :</p>
        
        <div style="background: rgba(0, 180, 180, 0.1); border-left: 3px solid #00b4b4; padding: 15px; margin: 15px 0;">
          <p style="margin: 0 0 10px 0;"><strong style="color: #00b4b4;">1. IA-Partners,</strong></p>
          <p style="margin: 0; color: #d1d5db;">Société SAS, située 50 avenue des Champs-Élysées, 75008 Paris, en cours d'immatriculation au RCS de Paris, représentée par Mimouni Rubens, en qualité de Directeur commercial,</p>
          <p style="margin: 10px 0 0 0; font-style: italic; color: #9ca3af;">(ci-après dénommée « la Partie Divulgatrice » ou « IA-Partners »),</p>
        </div>

        <div style="background: rgba(0, 180, 180, 0.1); border-left: 3px solid #00b4b4; padding: 15px; margin: 15px 0;">
          <p style="margin: 0 0 10px 0;"><strong style="color: #00b4b4;">2. ${data.recipientCompany || data.recipientName},</strong></p>
          <p style="margin: 0; color: #d1d5db;">${data.recipientLegalForm || "Société"}, dont le siège / domicile est situé ${data.recipientAddress || "[Adresse]"}, représentée par ${data.recipientRepresentative || data.recipientName}, en qualité de ${data.recipientFunction || "[Fonction]"},</p>
          <p style="margin: 10px 0 0 0; font-style: italic; color: #9ca3af;">(ci-après dénommée « la Partie Réceptrice »),</p>
        </div>

        <p style="color: #d1d5db;">Ensemble désignées les Parties.</p>
      </div>

      <!-- Article 1 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">1. Objet du présent accord</h3>
        <p style="color: #d1d5db;">Le présent accord a pour objet de définir les conditions dans lesquelles IA-Partners communique des informations confidentielles dans le cadre de :</p>
        <div style="background: #1f2937; padding: 15px; border-radius: 8px; margin: 10px 0;">
          <p style="margin: 0; color: #fff; font-style: italic;">${data.projectDescription || "[Finalité de l'accord]"}</p>
        </div>
        <p style="color: #d1d5db;">Les Parties reconnaissent que cet échange nécessite un niveau élevé de protection et d'engagement.</p>
      </div>

      <!-- Article 2 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">2. Définition des Informations Confidentielles</h3>
        <p style="color: #d1d5db;">Sont considérées comme Informations Confidentielles toutes données, quelle qu'en soit la forme (orale, écrite, électronique, visuelle), notamment et sans limitation :</p>
        <ul style="color: #d1d5db; padding-left: 20px;">
          <li>données techniques, algorithmes, modèles IA, prompts, scripts, architectures logicielles ;</li>
          <li>documents internes, process métier, roadmaps, schémas, présentations ;</li>
          <li>informations commerciales, stratégiques, financières, marketing ;</li>
          <li>données relatives aux clients, prospects, partenaires, prix, conditions commerciales ;</li>
          <li>identifiants, accès, environnements de test, API keys, tokens ;</li>
          <li>informations juridiques, contractuelles, RH ;</li>
          <li>toute donnée personnelle au sens du RGPD ;</li>
          <li>toute information désignée comme confidentielle par la Partie Divulgatrice.</li>
        </ul>
        <p style="color: #d1d5db;"><strong>L'ensemble des échanges, y compris oraux, est présumé confidentiel.</strong></p>
      </div>

      <!-- Article 3 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">3. Obligations de la Partie Réceptrice</h3>
        
        <h4 style="color: #fff; margin: 15px 0 10px 0;">3.1. Confidentialité stricte</h4>
        <ul style="color: #d1d5db; padding-left: 20px;">
          <li>ne divulguer aucune Information Confidentielle à des tiers, sauf autorisation écrite d'IA-Partners ;</li>
          <li>n'utiliser ces informations qu'aux fins strictes du présent accord : ${data.projectDescription || "[Finalité]"} ;</li>
          <li>ne pas exploiter ces informations pour son propre compte ou celui d'un tiers.</li>
        </ul>

        <h4 style="color: #fff; margin: 15px 0 10px 0;">3.2. Sécurité et protection</h4>
        <p style="color: #d1d5db;">La Partie Réceptrice mettra en œuvre toutes les mesures techniques et organisationnelles nécessaires, incluant :</p>
        <ul style="color: #d1d5db; padding-left: 20px;">
          <li>stockage sécurisé, limitation d'accès, chiffrement, mots de passe complexes, systèmes MFA ;</li>
          <li>protection physique des documents ;</li>
          <li>prévention contre la perte, la fuite ou l'accès non autorisé.</li>
        </ul>

        <h4 style="color: #fff; margin: 15px 0 10px 0;">3.3. Accès limité</h4>
        <p style="color: #d1d5db;">L'information ne peut être communiquée qu'aux collaborateurs strictement nécessaires, tenus à une obligation équivalente de confidentialité.</p>

        <h4 style="color: #fff; margin: 15px 0 10px 0;">3.4. Prévention des usages dérivés</h4>
        <p style="color: #d1d5db;">Sont notamment interdits : l'ingénierie inversée, le scraping, l'analyse de performance non autorisée, l'entraînement de modèles IA utilisant les données d'IA-Partners (clause de protection IA).</p>
      </div>

      <!-- Article 4 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">4. Exceptions</h3>
        <p style="color: #d1d5db;">Les informations ne sont pas considérées comme confidentielles lorsqu'elles :</p>
        <ul style="color: #d1d5db; padding-left: 20px;">
          <li>sont déjà publiques au moment de leur divulgation ;</li>
          <li>deviennent publiques sans violation du présent accord ;</li>
          <li>étaient légitimement connues de la Partie Réceptrice avant la divulgation ;</li>
          <li>sont obtenues légalement d'un tiers non tenu à une obligation de confidentialité ;</li>
          <li>ont été développées indépendamment sans utilisation d'informations confidentielles.</li>
        </ul>
        <p style="color: #d1d5db;">La charge de la preuve incombe à la Partie Réceptrice.</p>
      </div>

      <!-- Article 5 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">5. Durée de l'obligation de confidentialité</h3>
        <p style="color: #d1d5db;">La présente obligation commence à la date de signature et demeure en vigueur pendant <strong>10 ans</strong> après la fin de la relation ou des échanges entre les Parties.</p>
        <p style="color: #d1d5db;">Les données qualifiées de secrets d'affaires sont protégées <strong>sans limite de durée</strong>.</p>
      </div>

      <!-- Article 6 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">6. Propriété intellectuelle</h3>
        <p style="color: #d1d5db;">La divulgation d'Informations Confidentielles ne transfère aucun droit de propriété intellectuelle, n'accorde aucune licence, n'autorise aucune reproduction, adaptation, diffusion ou création dérivée. Tous les droits restent intégralement la propriété d'IA-Partners.</p>
      </div>

      <!-- Article 7 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">7. Données personnelles – RGPD</h3>
        <p style="color: #d1d5db;">Si des données personnelles sont transmises, la Partie Réceptrice s'engage à respecter le RGPD et la loi Informatique & Libertés, traiter les données uniquement dans le cadre strict de l'objectif du NDA, garantir la sécurité et la confidentialité, et supprimer les données sur simple demande.</p>
        <p style="color: #d1d5db;">Aucune sous-traitance de données personnelles n'est autorisée sans accord écrit.</p>
      </div>

      <!-- Article 8 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">8. Non-sollicitation</h3>
        <p style="color: #d1d5db;">Pendant la durée du présent accord et 12 mois après, la Partie Réceptrice s'interdit de solliciter, débaucher ou tenter de recruter tout salarié, consultant ou partenaire d'IA-Partners.</p>
        <p style="color: #fff; background: rgba(239, 68, 68, 0.2); padding: 10px; border-radius: 5px;"><strong>Indemnité forfaitaire en cas de violation : ${formattedAmount} €</strong></p>
      </div>

      <!-- Article 9 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">9. Restitution et destruction des informations</h3>
        <p style="color: #d1d5db;">À première demande écrite d'IA-Partners, la Partie Réceptrice devra restituer tous documents, supprimer toutes données numériques et fournir une attestation écrite de destruction.</p>
      </div>

      <!-- Article 10 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">10. Responsabilité</h3>
        <p style="color: #d1d5db;">La Partie Réceptrice assume toute conséquence résultant d'une violation (pertes financières, atteinte à l'image, fuite de données, divulgation de secrets d'affaires). IA-Partners peut réclamer réparation intégrale.</p>
      </div>

      <!-- Articles 11-14 -->
      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">11. Audit et vérification</h3>
        <p style="color: #d1d5db;">IA-Partners se réserve le droit de demander toute information permettant de vérifier le respect du NDA et d'exiger des mesures correctives immédiates en cas de risque.</p>
      </div>

      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">12. Résiliation</h3>
        <p style="color: #d1d5db;">Le présent accord peut être résilié unilatéralement par IA-Partners en cas de manquement grave. Les obligations de confidentialité survivent à la résiliation.</p>
      </div>

      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">13. Droit applicable – Tribunal compétent</h3>
        <p style="color: #d1d5db;">Le présent accord est soumis au droit français. Tout litige sera porté devant les tribunaux compétents de Paris.</p>
      </div>

      <div style="margin-bottom: 25px;">
        <h3 style="color: #00b4b4; border-bottom: 1px solid #1f2937; padding-bottom: 10px;">14. Intégralité de l'accord</h3>
        <p style="color: #d1d5db;">Le présent accord constitue l'intégralité de l'entente entre les Parties et remplace tout document antérieur portant sur le même objet.</p>
      </div>

      <!-- Signatures -->
      <div style="margin-top: 40px; border-top: 2px solid #00b4b4; padding-top: 30px;">
        <h3 style="color: #fff; text-align: center; margin-bottom: 20px;">Signature</h3>
        <p style="color: #d1d5db; text-align: center;">Fait à Paris, le ${today}</p>
        
        <div style="display: flex; justify-content: space-between; margin-top: 30px;">
          <div style="width: 45%; padding: 20px; background: #1f2937; border-radius: 8px;">
            <p style="color: #00b4b4; font-weight: 600; margin: 0 0 10px 0;">IA-Partners</p>
            <p style="color: #d1d5db; margin: 5px 0;">Nom : Mimouni Rubens</p>
            <p style="color: #9ca3af; margin: 20px 0 5px 0;">Signature :</p>
            <div style="border-bottom: 1px solid #4b5563; height: 40px;"></div>
          </div>
          <div style="width: 45%; padding: 20px; background: #1f2937; border-radius: 8px;">
            <p style="color: #00b4b4; font-weight: 600; margin: 0 0 10px 0;">Partie Réceptrice</p>
            <p style="color: #d1d5db; margin: 5px 0;">Nom : ${data.recipientRepresentative || data.recipientName}</p>
            <p style="color: #9ca3af; margin: 20px 0 5px 0;">Signature :</p>
            <div style="border-bottom: 1px solid #4b5563; height: 40px;"></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function generateQuoteInvoiceContent(data: DocumentRequest, isInvoice: boolean): string {
  const title = isInvoice ? "FACTURE" : "DEVIS";
  const today = new Date();
  const validUntil = data.validityDays 
    ? new Date(today.getTime() + parseInt(data.validityDays) * 24 * 60 * 60 * 1000)
    : null;
  
  const amountHT = parseFloat(data.amount || "0");
  const tva = amountHT * 0.20;
  const totalTTC = amountHT + tva;

  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 40px;">
        <div>
          <h1 style="color: #0066cc; margin: 0;">I.A. Partners</h1>
          <p style="color: #666; margin: 5px 0;">Experts en Intelligence Artificielle</p>
        </div>
        <div style="text-align: right;">
          <h2 style="color: #1a1a1a; margin: 0;">${title}</h2>
          <p style="color: #666; margin: 5px 0;">Date : ${today.toLocaleDateString('fr-FR')}</p>
          ${validUntil ? `<p style="color: #666; margin: 5px 0;">Valide jusqu'au : ${validUntil.toLocaleDateString('fr-FR')}</p>` : ""}
        </div>
      </div>
      
      <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; margin-bottom: 30px;">
        <p style="margin: 0;"><strong>Destinataire :</strong></p>
        <p style="margin: 5px 0;">${data.recipientName}</p>
        ${data.recipientCompany ? `<p style="margin: 5px 0;">${data.recipientCompany}</p>` : ""}
        <p style="margin: 5px 0;">${data.recipientEmail}</p>
      </div>
      
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
        <thead>
          <tr style="background: #0066cc; color: white;">
            <th style="padding: 15px; text-align: left;">Description</th>
            <th style="padding: 15px; text-align: right; width: 150px;">Montant HT</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom: 1px solid #ddd;">
            <td style="padding: 15px;">${data.description}</td>
            <td style="padding: 15px; text-align: right;">${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td style="padding: 10px; text-align: right;"><strong>Total HT</strong></td>
            <td style="padding: 10px; text-align: right;">${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
          <tr>
            <td style="padding: 10px; text-align: right;">TVA (20%)</td>
            <td style="padding: 10px; text-align: right;">${tva.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</td>
          </tr>
          <tr style="background: #f5f5f5;">
            <td style="padding: 15px; text-align: right;"><strong>Total TTC</strong></td>
            <td style="padding: 15px; text-align: right;"><strong>${totalTTC.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</strong></td>
          </tr>
        </tfoot>
      </table>
      
      <div style="background: #e8f4fc; padding: 15px; border-radius: 5px;">
        <p style="margin: 0;"><strong>Conditions de paiement :</strong> ${data.paymentTerms}</p>
      </div>
    </div>
  `;
}

function generateContractContent(data: DocumentRequest, isSupport: boolean): string {
  const title = isSupport ? "CONTRAT D'ACCOMPAGNEMENT" : "CONTRAT DE SOUS-TRAITANCE";
  const amountHT = parseFloat(data.amount || "0");

  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="text-align: center; margin-bottom: 40px;">
        <h1 style="color: #1a1a1a; margin: 0;">${title}</h1>
      </div>
      
      <div style="margin-bottom: 30px;">
        <p><strong>Entre les soussignés :</strong></p>
        <p><strong>I.A. Partners</strong>, ci-après dénommée "Le Prestataire"</p>
        <p style="margin-top: 15px;"><strong>Et :</strong></p>
        <p><strong>${data.recipientName}</strong>${data.recipientCompany ? ` (${data.recipientCompany})` : ""}</p>
        <p>Ci-après dénommée "Le Client"</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 1 - Objet</h2>
        <p>Le présent contrat a pour objet les prestations suivantes :</p>
        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px;">
          ${data.serviceDescription}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 2 - Durée</h2>
        <p><strong>Date de début :</strong> ${data.startDate}</p>
        ${data.endDate ? `<p><strong>Date de fin :</strong> ${data.endDate}</p>` : "<p><strong>Durée :</strong> Indéterminée</p>"}
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px;">Article 3 - Rémunération</h2>
        <p><strong>Montant HT :</strong> ${amountHT.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €</p>
        <p><strong>Échéancier de paiement :</strong> ${data.paymentSchedule}</p>
      </div>
      
      <div style="margin-top: 50px; display: flex; justify-content: space-between;">
        <div style="width: 45%;">
          <p><strong>Le Prestataire :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
        <div style="width: 45%;">
          <p><strong>Le Client :</strong></p>
          <p style="margin-top: 50px; border-top: 1px solid #333; padding-top: 10px;">Date et signature</p>
        </div>
      </div>
    </div>
  `;
}

function generateBPIContent(data: DocumentRequest): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px;">
      <div style="text-align: center; margin-bottom: 40px; background: linear-gradient(135deg, #0066cc 0%, #004499 100%); color: white; padding: 30px; border-radius: 10px;">
        <h1 style="margin: 0;">DOSSIER DE DEMANDE DE FINANCEMENT</h1>
        <p style="margin: 10px 0 0 0; opacity: 0.9;">BPI France - Innovation</p>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">1. Identification du projet</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 10px; background: #f5f5f5; width: 200px;"><strong>Nom du projet</strong></td>
            <td style="padding: 10px;">${data.projectName}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Porteur du projet</strong></td>
            <td style="padding: 10px;">${data.recipientName}${data.recipientCompany ? ` - ${data.recipientCompany}` : ""}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Montant demandé</strong></td>
            <td style="padding: 10px;">${parseFloat(data.fundingAmount || "0").toLocaleString('fr-FR')} €</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f5f5f5;"><strong>Durée du projet</strong></td>
            <td style="padding: 10px;">${data.projectDuration}</td>
          </tr>
        </table>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">2. Description du projet</h2>
        <div style="background: #f9f9f9; padding: 20px; border-left: 4px solid #0066cc;">
          ${data.projectDescription}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">3. Objectifs</h2>
        <div style="background: #f9f9f9; padding: 20px; border-left: 4px solid #0066cc;">
          ${data.objectives}
        </div>
      </div>
      
      <div style="margin-bottom: 30px;">
        <h2 style="color: #0066cc;">4. Accompagnement I.A. Partners</h2>
        <p>Ce dossier est préparé avec l'accompagnement de I.A. Partners, expert en solutions d'Intelligence Artificielle pour les entreprises.</p>
        <p><strong>Contact :</strong> ${data.recipientEmail}</p>
      </div>
      
      <div style="text-align: center; margin-top: 40px; padding: 20px; background: #f5f5f5; border-radius: 5px;">
        <p style="margin: 0; color: #666;">Document généré le ${new Date().toLocaleDateString('fr-FR')}</p>
      </div>
    </div>
  `;
}

function generateDocumentHTML(data: DocumentRequest): string {
  switch (data.documentType) {
    case "nda":
      return generateNDAContent(data);
    case "quote":
      return generateQuoteInvoiceContent(data, false);
    case "invoice":
      return generateQuoteInvoiceContent(data, true);
    case "subcontract":
      return generateContractContent(data, false);
    case "support_contract":
      return generateContractContent(data, true);
    case "bpi_file":
      return generateBPIContent(data);
    default:
      return "<p>Type de document non reconnu</p>";
  }
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Non autorisé");
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user is admin
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      throw new Error("Non autorisé");
    }

    const { data: roleData } = await supabase
      .rpc("has_role", { _user_id: user.id, _role: "admin" });

    if (!roleData) {
      throw new Error("Droits d'administration requis");
    }

    const documentData: DocumentRequest = await req.json();
    console.log("Generating document:", documentData.documentType, "for:", documentData.recipientEmail);

    // Generate HTML content
    const htmlContent = generateDocumentHTML(documentData);
    const documentLabel = documentTypeLabels[documentData.documentType] || documentData.documentType;

    // Send email using Resend API
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "I.A. Partners <onboarding@resend.dev>",
        to: [documentData.recipientEmail],
        subject: `${documentLabel} - I.A. Partners`,
        html: `
          <div style="font-family: Arial, sans-serif;">
            <p>Bonjour ${documentData.recipientName},</p>
            <p>Veuillez trouver ci-dessous votre ${documentLabel.toLowerCase()} :</p>
            <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;" />
            ${htmlContent}
            <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;" />
            <p style="color: #666; font-size: 12px;">
              Ce document a été généré automatiquement par I.A. Partners.<br />
              Pour toute question, contactez-nous à contact@ia-partners.fr
            </p>
          </div>
        `,
      }),
    });

    if (!emailRes.ok) {
      const errorText = await emailRes.text();
      console.error("Resend API error:", errorText);
      throw new Error("Erreur lors de l'envoi de l'email");
    }

    const emailResponse = await emailRes.json();
    console.log("Email sent successfully:", emailResponse);

    // Save to database
    const { error: dbError } = await supabase
      .from("generated_documents")
      .insert({
        document_type: documentData.documentType,
        recipient_name: documentData.recipientName,
        recipient_email: documentData.recipientEmail,
        recipient_company: documentData.recipientCompany || null,
        document_data: documentData,
        created_by: user.id,
      });

    if (dbError) {
      console.error("Error saving document to database:", dbError);
      // Don't throw - email was already sent successfully
    }

    return new Response(
      JSON.stringify({ success: true, message: "Document envoyé avec succès" }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-document function:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Erreur lors de l'envoi du document" }),
      {
        status: error.message === "Non autorisé" || error.message === "Droits d'administration requis" ? 401 : 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
