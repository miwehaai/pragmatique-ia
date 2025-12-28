import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ArrowRight, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const HCAPTCHA_SITE_KEY = "15e4533e-f53c-4ea8-9a54-7b1ea6c4496a";

const secteurs = [
  "Agriculture / Agroalimentaire",
  "BTP / Construction",
  "Commerce / Distribution",
  "Industrie / Manufacturing",
  "Santé / Médical",
  "Services aux entreprises",
  "Tech / Digital",
  "Transport / Logistique",
  "Autre",
];

const employeesOptions = [
  { value: "moins-10", label: "Moins de 10 salariés" },
  { value: "10-49", label: "10 à 49 salariés" },
  { value: "50-249", label: "50 à 249 salariés" },
  { value: "250-plus", label: "250 salariés et plus" },
];

const formSchema = z.object({
  nom: z.string().min(2, "Le nom doit contenir au moins 2 caractères").max(100),
  email: z.string().email("Email invalide").max(255),
  telephone: z.string().min(10, "Numéro de téléphone invalide").max(20),
  raisonSociale: z.string().min(2, "La raison sociale est requise").max(200),
  poste: z.string().min(2, "Le poste est requis").max(100),
  secteur: z.string().min(1, "Veuillez sélectionner un secteur"),
  nombreEmployes: z.string().min(1, "Veuillez sélectionner le nombre d'employés"),
  chiffreAffaires: z.enum(["superieur", "inferieur"], {
    required_error: "Veuillez indiquer votre chiffre d'affaires",
  }),
});

type FormValues = z.infer<typeof formSchema>;

interface EligibilityFormProps {
  trigger?: React.ReactNode;
}

const EligibilityForm = ({ trigger }: EligibilityFormProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [result, setResult] = useState<"eligible" | "non-eligible" | null>(null);
  const [showContactOption, setShowContactOption] = useState(false);
  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [formData, setFormData] = useState<FormValues | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const captchaRef = useRef<HCaptcha>(null);
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nom: "",
      email: "",
      telephone: "",
      raisonSociale: "",
      poste: "",
      secteur: "",
      nombreEmployes: "",
    },
  });

  const onCaptchaVerify = (token: string) => {
    setCaptchaToken(token);
    setCaptchaError(null);
  };

  const onCaptchaExpire = () => {
    setCaptchaToken(null);
  };

  const checkEligibility = (data: FormValues): boolean => {
    const hasLessThan10Employees = data.nombreEmployes === "moins-10";
    const hasLessThan1MRevenue = data.chiffreAffaires === "inferieur";
    
    // Non éligible si moins de 10 salariés ET/OU moins de 1M€ de CA
    return !(hasLessThan10Employees || hasLessThan1MRevenue);
  };

  const onSubmit = (data: FormValues) => {
    if (!captchaToken) {
      setCaptchaError("Veuillez compléter le captcha");
      return;
    }

    const isEligible = checkEligibility(data);
    setFormData(data);
    setResult(isEligible ? "eligible" : "non-eligible");
    setShowContactOption(true);
  };

  const handleContactRequest = async (wantsContact: boolean) => {
    if (!formData || !wantsContact) {
      setIsOpen(false);
      resetForm();
      return;
    }

    setIsSubmittingContact(true);
    const isEligible = result === "eligible";

    try {
      // Parse name into first and last
      const nameParts = formData.nom.trim().split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ") || "";

      // Save lead to database
      const { error: insertError } = await supabase.from("leads").insert({
        first_name: firstName,
        last_name: lastName,
        email: formData.email,
        phone: formData.telephone,
        position: formData.poste,
        company_name: formData.raisonSociale,
        sector: formData.secteur,
        employee_count: formData.nombreEmployes,
        annual_revenue: formData.chiffreAffaires === "superieur" ? "1m+" : "0-1m",
        source: "eligibility_form",
        is_eligible: isEligible,
        wants_contact: true,
      });

      if (insertError) {
        console.error("Error saving lead:", insertError);
        throw new Error("Erreur lors de l'enregistrement");
      }

      // Send notification emails with captcha token
      const { error: functionError } = await supabase.functions.invoke("send-lead-notification", {
        body: {
          firstName,
          lastName,
          email: formData.email,
          phone: formData.telephone,
          position: formData.poste,
          companyName: formData.raisonSociale,
          sector: formData.secteur,
          employeeCount: formData.nombreEmployes,
          annualRevenue: formData.chiffreAffaires === "superieur" ? "Supérieur à 1M€" : "Inférieur à 1M€",
          source: "eligibility_form",
          isEligible,
          captchaToken,
        },
      });

      if (functionError) {
        console.error("Error sending notification:", functionError);
      }

      toast({
        title: "Demande enregistrée !",
        description: "Nous vous recontacterons dans les plus brefs délais.",
      });

      setTimeout(() => {
        setIsOpen(false);
        resetForm();
      }, 1500);
    } catch (error) {
      console.error("Form submission error:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingContact(false);
    }
  };

  const resetForm = () => {
    form.reset();
    setResult(null);
    setShowContactOption(false);
    setFormData(null);
    setCaptchaToken(null);
    captchaRef.current?.resetCaptcha();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      setIsOpen(open);
      if (!open) resetForm();
    }}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="lg" className="glow text-lg px-8 py-6 group">
            Tester mon éligibilité
            <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        {result === null ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">
                Test d'éligibilité Osez IA
              </DialogTitle>
              <DialogDescription>
                Vérifiez si votre entreprise peut bénéficier du programme BPI France.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-4">
                <FormField
                  control={form.control}
                  name="nom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom complet</FormLabel>
                      <FormControl>
                        <Input placeholder="Jean Dupont" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email professionnel</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="jean.dupont@entreprise.fr" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="telephone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone</FormLabel>
                      <FormControl>
                        <Input placeholder="06 12 34 56 78" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="raisonSociale"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Raison sociale</FormLabel>
                      <FormControl>
                        <Input placeholder="Ma Société SAS" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="poste"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Poste occupé</FormLabel>
                      <FormControl>
                        <Input placeholder="Directeur Général" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="secteur"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Secteur d'activité</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionnez votre secteur" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {secteurs.map((secteur) => (
                            <SelectItem key={secteur} value={secteur}>
                              {secteur}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="nombreEmployes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre d'employés</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionnez" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {employeesOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="chiffreAffaires"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Chiffre d'affaires annuel</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex flex-col space-y-2"
                        >
                          <div className="flex items-center space-x-3">
                            <RadioGroupItem value="superieur" id="ca-sup" />
                            <Label htmlFor="ca-sup" className="cursor-pointer">
                              Supérieur à 1 000 000 €
                            </Label>
                          </div>
                          <div className="flex items-center space-x-3">
                            <RadioGroupItem value="inferieur" id="ca-inf" />
                            <Label htmlFor="ca-inf" className="cursor-pointer">
                              Inférieur à 1 000 000 €
                            </Label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* hCaptcha */}
                <div className="flex flex-col items-center space-y-2 pt-2">
                  <HCaptcha
                    ref={captchaRef}
                    sitekey={HCAPTCHA_SITE_KEY}
                    onVerify={onCaptchaVerify}
                    onExpire={onCaptchaExpire}
                  />
                  {captchaError && (
                    <p className="text-sm text-destructive">{captchaError}</p>
                  )}
                </div>

                <Button type="submit" className="w-full glow mt-6">
                  Vérifier mon éligibilité
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </form>
            </Form>
          </>
        ) : result === "eligible" ? (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
            <DialogTitle className="font-display text-2xl mb-2">
              Félicitations !
            </DialogTitle>
            <DialogDescription className="text-base mb-6">
              Votre entreprise semble éligible au programme Osez IA de BPI France. 
              {showContactOption && " Souhaitez-vous être recontacté pour finaliser votre dossier ?"}
            </DialogDescription>
            {showContactOption && (
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button 
                  variant="outline" 
                  onClick={() => handleContactRequest(false)}
                  disabled={isSubmittingContact}
                >
                  Non merci
                </Button>
                <Button 
                  onClick={() => handleContactRequest(true)} 
                  className="glow"
                  disabled={isSubmittingContact}
                >
                  {isSubmittingContact ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Envoi...
                    </>
                  ) : (
                    "Oui, recontactez-moi"
                  )}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-8 h-8 text-destructive" />
            </div>
            <DialogTitle className="font-display text-2xl mb-2">
              Non éligible au programme Osez IA
            </DialogTitle>
            <DialogDescription className="text-base mb-6">
              Le programme BPI France est réservé aux entreprises de plus de 10 salariés 
              avec un CA supérieur à 1M€. Mais nous pouvons vous accompagner autrement !
              {showContactOption && " Souhaitez-vous être recontacté pour découvrir nos autres solutions ?"}
            </DialogDescription>
            {showContactOption && (
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button 
                  variant="outline" 
                  onClick={resetForm}
                  disabled={isSubmittingContact}
                >
                  Refaire le test
                </Button>
                <Button 
                  onClick={() => handleContactRequest(true)} 
                  className="glow"
                  disabled={isSubmittingContact}
                >
                  {isSubmittingContact ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Envoi...
                    </>
                  ) : (
                    "Être recontacté"
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default EligibilityForm;
