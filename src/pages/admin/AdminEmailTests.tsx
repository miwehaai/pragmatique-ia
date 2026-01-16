import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import EmailTemplatesEditor from "@/components/admin/EmailTemplatesEditor";
import { 
  Mail, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  User, 
  Building2, 
  FileText,
  Handshake,
  FileSignature,
  TestTube,
  Settings
} from "lucide-react";

const DEFAULT_TEST_EMAIL = "mysecretgroom@gmail.com";

interface TestResult {
  success: boolean;
  message: string;
  timestamp: Date;
}

export default function AdminEmailTests() {
  const { toast } = useToast();
  const [testEmail, setTestEmail] = useState(DEFAULT_TEST_EMAIL);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});

  // Lead Contact Form Data
  const [leadContactData, setLeadContactData] = useState({
    firstName: "Test",
    lastName: "Contact",
    companyName: "TestCorp",
    message: "Ceci est un test d'envoi d'email depuis la page admin."
  });

  // Lead Eligibility Form Data
  const [leadEligibilityData, setLeadEligibilityData] = useState({
    firstName: "Test",
    lastName: "Éligibilité",
    companyName: "EligibleCorp",
    employeeCount: "11-50",
    annualRevenue: "500k-2M",
    isEligible: true
  });

  // Partner Form Data
  const [partnerData, setPartnerData] = useState({
    firstName: "Test",
    lastName: "Partenaire",
    companyName: "PartnerCorp",
    partnerType: "expert_ia",
    expertise: "Intelligence artificielle, Machine Learning",
    message: "Je souhaite devenir partenaire ia-partners."
  });

  const addResult = (key: string, success: boolean, message: string) => {
    setResults(prev => ({
      ...prev,
      [key]: { success, message, timestamp: new Date() }
    }));
  };

  const setLoadingState = (key: string, isLoading: boolean) => {
    setLoading(prev => ({ ...prev, [key]: isLoading }));
  };

  // Test Lead Contact Email
  const testLeadContact = async () => {
    const key = "lead_contact";
    setLoadingState(key, true);
    try {
      const { data, error } = await supabase.functions.invoke("send-lead-notification", {
        body: {
          firstName: leadContactData.firstName,
          lastName: leadContactData.lastName,
          email: testEmail,
          companyName: leadContactData.companyName,
          message: leadContactData.message,
          source: "contact_form",
          skipCaptcha: true
        }
      });

      if (error) throw error;
      addResult(key, true, "Emails envoyés avec succès (équipe + prospect)");
      toast({ title: "Succès", description: "Email lead contact envoyé" });
    } catch (error: any) {
      addResult(key, false, error.message || "Erreur lors de l'envoi");
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoadingState(key, false);
    }
  };

  // Test Lead Eligibility Email
  const testLeadEligibility = async () => {
    const key = "lead_eligibility";
    setLoadingState(key, true);
    try {
      const { data, error } = await supabase.functions.invoke("send-lead-notification", {
        body: {
          firstName: leadEligibilityData.firstName,
          lastName: leadEligibilityData.lastName,
          email: testEmail,
          companyName: leadEligibilityData.companyName,
          employeeCount: leadEligibilityData.employeeCount,
          annualRevenue: leadEligibilityData.annualRevenue,
          source: "eligibility_form",
          isEligible: leadEligibilityData.isEligible,
          skipCaptcha: true
        }
      });

      if (error) throw error;
      addResult(key, true, `Emails envoyés (éligibilité: ${leadEligibilityData.isEligible ? "Oui" : "Non"})`);
      toast({ title: "Succès", description: "Email éligibilité envoyé" });
    } catch (error: any) {
      addResult(key, false, error.message || "Erreur lors de l'envoi");
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoadingState(key, false);
    }
  };

  // Test Partner Email
  const testPartnerEmail = async () => {
    const key = "partner";
    setLoadingState(key, true);
    try {
      const { data, error } = await supabase.functions.invoke("send-partner-notification", {
        body: {
          firstName: partnerData.firstName,
          lastName: partnerData.lastName,
          email: testEmail,
          companyName: partnerData.companyName,
          partnerType: partnerData.partnerType,
          expertise: partnerData.expertise,
          message: partnerData.message,
          skipCaptcha: true
        }
      });

      if (error) throw error;
      addResult(key, true, "Emails envoyés avec succès (équipe + partenaire)");
      toast({ title: "Succès", description: "Email partenaire envoyé" });
    } catch (error: any) {
      addResult(key, false, error.message || "Erreur lors de l'envoi");
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoadingState(key, false);
    }
  };

  // Test Signature Request Email
  const testSignatureRequest = async () => {
    const key = "signature_request";
    setLoadingState(key, true);
    try {
      const { data, error } = await supabase.functions.invoke("send-signature-request", {
        body: {
          testMode: true,
          signataireName: "Test Signataire",
          signataireEmail: testEmail,
          documentTitle: "Document de test",
          demandeurEmail: testEmail,
          signatureUrl: `https://pragmatique-ia.lovable.app/signature/test-token-demo`,
          expirationDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          message: "Merci de bien vouloir signer ce document de test."
        }
      });

      if (error) throw error;
      addResult(key, true, "Email de demande de signature envoyé");
      toast({ title: "Succès", description: "Email demande de signature envoyé" });
    } catch (error: any) {
      addResult(key, false, error.message || "Erreur lors de l'envoi");
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoadingState(key, false);
    }
  };

  // Test Document Send Email
  const testDocumentSend = async () => {
    const key = "document_send";
    setLoadingState(key, true);
    try {
      const { data, error } = await supabase.functions.invoke("send-document", {
        body: {
          recipientEmail: testEmail,
          recipientName: "Test Destinataire",
          documentType: "nda",
          documentTitle: "Accord de confidentialité - Test",
          senderName: "Admin Test",
          pdfBase64: btoa("Test PDF content"), // Contenu fictif
          message: "Veuillez trouver ci-joint le document de test."
        }
      });

      if (error) throw error;
      addResult(key, true, "Email avec document PDF envoyé");
      toast({ title: "Succès", description: "Email document envoyé" });
    } catch (error: any) {
      addResult(key, false, error.message || "Erreur lors de l'envoi");
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoadingState(key, false);
    }
  };

  const ResultBadge = ({ resultKey }: { resultKey: string }) => {
    const result = results[resultKey];
    if (!result) return null;
    
    return (
      <div className="flex items-center gap-2 mt-2">
        {result.success ? (
          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            {result.message}
          </Badge>
        ) : (
          <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30">
            <XCircle className="w-3 h-3 mr-1" />
            {result.message}
          </Badge>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TestTube className="w-6 h-6 text-primary" />
            Tests & Modèles d'emails
          </h1>
          <p className="text-muted-foreground mt-1">
            Testez et gérez tous les emails du système
          </p>
        </div>
        <Badge variant="outline" className="bg-primary/10">
          {Object.values(results).filter(r => r.success).length} / {Object.keys(results).length} tests réussis
        </Badge>
      </div>

      <Tabs defaultValue="tests" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="tests" className="flex items-center gap-2">
            <Send className="w-4 h-4" />
            Tests d'envoi
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Modèles
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tests" className="space-y-6">
          {/* Email de test global */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Email de destination
              </CardTitle>
              <CardDescription>
                Tous les emails de test seront envoyés à cette adresse
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="max-w-md"
                />
                <Button 
                  variant="outline" 
                  onClick={() => setTestEmail(DEFAULT_TEST_EMAIL)}
                >
                  Réinitialiser
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Lead Contact */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-500" />
                  Lead - Formulaire de contact
                </CardTitle>
                <CardDescription>
                  Email envoyé depuis le formulaire de contact public
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Prénom</Label>
                    <Input
                      value={leadContactData.firstName}
                      onChange={(e) => setLeadContactData(prev => ({ ...prev, firstName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Nom</Label>
                    <Input
                      value={leadContactData.lastName}
                      onChange={(e) => setLeadContactData(prev => ({ ...prev, lastName: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <Label>Entreprise</Label>
                  <Input
                    value={leadContactData.companyName}
                    onChange={(e) => setLeadContactData(prev => ({ ...prev, companyName: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Message</Label>
                  <Textarea
                    value={leadContactData.message}
                    onChange={(e) => setLeadContactData(prev => ({ ...prev, message: e.target.value }))}
                    rows={2}
                  />
                </div>
                <Separator />
                <Button 
                  onClick={testLeadContact} 
                  disabled={loading.lead_contact}
                  className="w-full"
                >
                  {loading.lead_contact ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Envoyer email lead contact
                </Button>
                <ResultBadge resultKey="lead_contact" />
              </CardContent>
            </Card>

            {/* Lead Eligibility */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-green-500" />
                  Lead - Test d'éligibilité
                </CardTitle>
                <CardDescription>
                  Email envoyé depuis le test d'éligibilité Osez l'IA
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Prénom</Label>
                    <Input
                      value={leadEligibilityData.firstName}
                      onChange={(e) => setLeadEligibilityData(prev => ({ ...prev, firstName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Nom</Label>
                    <Input
                      value={leadEligibilityData.lastName}
                      onChange={(e) => setLeadEligibilityData(prev => ({ ...prev, lastName: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <Label>Entreprise</Label>
                  <Input
                    value={leadEligibilityData.companyName}
                    onChange={(e) => setLeadEligibilityData(prev => ({ ...prev, companyName: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Effectif</Label>
                    <Select 
                      value={leadEligibilityData.employeeCount}
                      onValueChange={(value) => setLeadEligibilityData(prev => ({ ...prev, employeeCount: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1-10">1-10</SelectItem>
                        <SelectItem value="11-50">11-50</SelectItem>
                        <SelectItem value="51-250">51-250</SelectItem>
                        <SelectItem value="250+">250+</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Éligible</Label>
                    <Select 
                      value={leadEligibilityData.isEligible ? "true" : "false"}
                      onValueChange={(value) => setLeadEligibilityData(prev => ({ ...prev, isEligible: value === "true" }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">✅ Oui</SelectItem>
                        <SelectItem value="false">❌ Non</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Separator />
                <Button 
                  onClick={testLeadEligibility} 
                  disabled={loading.lead_eligibility}
                  className="w-full"
                >
                  {loading.lead_eligibility ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Envoyer email éligibilité
                </Button>
                <ResultBadge resultKey="lead_eligibility" />
              </CardContent>
            </Card>

            {/* Partner */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Handshake className="w-5 h-5 text-purple-500" />
                  Candidature partenaire
                </CardTitle>
                <CardDescription>
                  Email envoyé depuis le formulaire devenir partenaire
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Prénom</Label>
                    <Input
                      value={partnerData.firstName}
                      onChange={(e) => setPartnerData(prev => ({ ...prev, firstName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Nom</Label>
                    <Input
                      value={partnerData.lastName}
                      onChange={(e) => setPartnerData(prev => ({ ...prev, lastName: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <Label>Structure</Label>
                  <Input
                    value={partnerData.companyName}
                    onChange={(e) => setPartnerData(prev => ({ ...prev, companyName: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Type de partenariat</Label>
                  <Select 
                    value={partnerData.partnerType}
                    onValueChange={(value) => setPartnerData(prev => ({ ...prev, partnerType: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="expert_ia">Expert IA agréé</SelectItem>
                      <SelectItem value="developer">Développeur / Intégrateur</SelectItem>
                      <SelectItem value="training_center">Centre de formation</SelectItem>
                      <SelectItem value="business_introducer">Apporteur d'affaires</SelectItem>
                      <SelectItem value="other">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Separator />
                <Button 
                  onClick={testPartnerEmail} 
                  disabled={loading.partner}
                  className="w-full"
                >
                  {loading.partner ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Envoyer email partenaire
                </Button>
                <ResultBadge resultKey="partner" />
              </CardContent>
            </Card>

            {/* Signature Request */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileSignature className="w-5 h-5 text-orange-500" />
                  Demande de signature
                </CardTitle>
                <CardDescription>
                  Email de demande de signature électronique
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Cet email contient un lien de test vers la page de signature.
                  Le lien ne fonctionnera pas car il s'agit d'un token fictif.
                </p>
                <Separator />
                <Button 
                  onClick={testSignatureRequest} 
                  disabled={loading.signature_request}
                  className="w-full"
                >
                  {loading.signature_request ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Envoyer demande de signature
                </Button>
                <ResultBadge resultKey="signature_request" />
              </CardContent>
            </Card>

            {/* Document Send */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-cyan-500" />
                  Envoi de document PDF
                </CardTitle>
                <CardDescription>
                  Email avec pièce jointe PDF (NDA, Devis, Facture, etc.)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  ⚠️ Ce test envoie un PDF fictif. Pour tester avec un vrai document,
                  utilisez la page Documents → Générer un document.
                </p>
                <Separator />
                <Button 
                  onClick={testDocumentSend} 
                  disabled={loading.document_send}
                  className="w-full max-w-md"
                >
                  {loading.document_send ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Envoyer document PDF test
                </Button>
                <ResultBadge resultKey="document_send" />
              </CardContent>
            </Card>
          </div>

          {/* Results Summary */}
          {Object.keys(results).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Historique des tests</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(results).map(([key, result]) => (
                    <div key={key} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div className="flex items-center gap-2">
                        {result.success ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-500" />
                        )}
                        <span className="font-medium capitalize">{key.replace(/_/g, " ")}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground">{result.message}</span>
                        <span className="text-xs text-muted-foreground">
                          {result.timestamp.toLocaleTimeString("fr-FR")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="templates">
          <EmailTemplatesEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
}
