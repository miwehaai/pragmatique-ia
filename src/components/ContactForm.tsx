import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const HCAPTCHA_SITE_KEY = "15e4533e-f53c-4ea8-9a54-7b1ea6c4496a";

const contactSchema = z.object({
  // Contact info
  firstName: z.string().trim().min(1, "Prénom requis").max(50),
  lastName: z.string().trim().min(1, "Nom requis").max(50),
  email: z.string().trim().email("Email invalide").max(255),
  phone: z.string().trim().min(10, "Téléphone invalide").max(20),
  position: z.string().trim().min(1, "Poste requis").max(100),
  // Company info
  companyName: z.string().trim().min(1, "Raison sociale requise").max(100),
  siret: z.string().trim().min(14, "SIRET invalide (14 chiffres)").max(14),
  sector: z.string().min(1, "Secteur requis"),
  employees: z.string().min(1, "Nombre d'employés requis"),
  revenue: z.string().min(1, "Chiffre d'affaires requis"),
  // Message
  message: z.string().trim().max(1000).optional(),
});

type ContactFormData = z.infer<typeof contactSchema>;

interface ContactFormProps {
  trigger: React.ReactNode;
}

const sectors = [
  "Agriculture",
  "Industrie / Manufacture",
  "BTP / Construction",
  "Commerce / Distribution",
  "Transport / Logistique",
  "Hôtellerie / Restauration",
  "Information / Communication",
  "Finance / Assurance",
  "Immobilier",
  "Services aux entreprises",
  "Santé / Action sociale",
  "Éducation / Formation",
  "Autre",
];

const employeeRanges = [
  { value: "1-9", label: "1 à 9 salariés" },
  { value: "10-49", label: "10 à 49 salariés" },
  { value: "50-249", label: "50 à 249 salariés" },
  { value: "250-499", label: "250 à 499 salariés" },
  { value: "500+", label: "500 salariés et plus" },
];

const revenueRanges = [
  { value: "0-500k", label: "Moins de 500 000 €" },
  { value: "500k-1m", label: "500 000 € à 1 M€" },
  { value: "1m-5m", label: "1 M€ à 5 M€" },
  { value: "5m-10m", label: "5 M€ à 10 M€" },
  { value: "10m-50m", label: "10 M€ à 50 M€" },
  { value: "50m+", label: "Plus de 50 M€" },
];

const ContactForm = ({ trigger }: ContactFormProps) => {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const captchaRef = useRef<HCaptcha>(null);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onCaptchaVerify = (token: string) => {
    setCaptchaToken(token);
    setCaptchaError(null);
  };

  const onCaptchaExpire = () => {
    setCaptchaToken(null);
  };

  const onSubmit = async (data: ContactFormData) => {
    if (!captchaToken) {
      setCaptchaError("Veuillez compléter le captcha");
      return;
    }

    setIsSubmitting(true);
    
    try {
      // Save lead to database
      const { error: insertError } = await supabase.from("leads").insert({
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone,
        position: data.position,
        company_name: data.companyName,
        siret: data.siret,
        sector: data.sector,
        employee_count: data.employees,
        annual_revenue: data.revenue,
        message: data.message || null,
        source: "contact_form",
      });

      if (insertError) {
        console.error("Error saving lead:", insertError);
        throw new Error("Erreur lors de l'enregistrement");
      }

      // Send notification emails with captcha token
      const { error: functionError } = await supabase.functions.invoke("send-lead-notification", {
        body: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          position: data.position,
          companyName: data.companyName,
          sector: data.sector,
          employeeCount: data.employees,
          annualRevenue: data.revenue,
          message: data.message,
          source: "contact_form",
          captchaToken,
        },
      });

      if (functionError) {
        console.error("Error sending notification:", functionError);
        // Don't throw - the lead is saved, notification is secondary
      }

      setIsSuccess(true);
      
      toast({
        title: "Demande envoyée !",
        description: "Nous vous recontacterons dans les plus brefs délais.",
      });

      setTimeout(() => {
        setOpen(false);
        setIsSuccess(false);
        reset();
        setCaptchaToken(null);
        captchaRef.current?.resetCaptcha();
      }, 2000);
    } catch (error) {
      console.error("Form submission error:", error);
      toast({
        title: "Erreur",
        description: "Une erreur est survenue. Veuillez réessayer.",
        variant: "destructive",
      });
      captchaRef.current?.resetCaptcha();
      setCaptchaToken(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto mx-4 sm:mx-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display">
            Contactez-nous
          </DialogTitle>
          <p className="text-muted-foreground">
            Transformez votre entreprise avec l'IA. Remplissez ce formulaire et nous vous recontacterons rapidement.
          </p>
        </DialogHeader>

        {isSuccess ? (
          <div className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Merci pour votre demande !</h3>
            <p className="text-muted-foreground">
              Notre équipe vous contactera très prochainement.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 mt-4">
            {/* Contact Info Section */}
            <div>
              <h3 className="text-lg font-semibold mb-4 text-primary">Vos coordonnées</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">Prénom *</Label>
                  <Input
                    id="firstName"
                    {...register("firstName")}
                    placeholder="Jean"
                  />
                  {errors.firstName && (
                    <p className="text-sm text-destructive">{errors.firstName.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Nom *</Label>
                  <Input
                    id="lastName"
                    {...register("lastName")}
                    placeholder="Dupont"
                  />
                  {errors.lastName && (
                    <p className="text-sm text-destructive">{errors.lastName.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email professionnel *</Label>
                  <Input
                    id="email"
                    type="email"
                    {...register("email")}
                    placeholder="jean.dupont@entreprise.fr"
                  />
                  {errors.email && (
                    <p className="text-sm text-destructive">{errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Téléphone *</Label>
                  <Input
                    id="phone"
                    type="tel"
                    {...register("phone")}
                    placeholder="06 12 34 56 78"
                  />
                  {errors.phone && (
                    <p className="text-sm text-destructive">{errors.phone.message}</p>
                  )}
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="position">Poste / Fonction *</Label>
                  <Input
                    id="position"
                    {...register("position")}
                    placeholder="Directeur Général, DSI, Responsable Innovation..."
                  />
                  {errors.position && (
                    <p className="text-sm text-destructive">{errors.position.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Company Info Section */}
            <div>
              <h3 className="text-lg font-semibold mb-4 text-primary">Votre entreprise</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Raison sociale *</Label>
                  <Input
                    id="companyName"
                    {...register("companyName")}
                    placeholder="Nom de l'entreprise"
                  />
                  {errors.companyName && (
                    <p className="text-sm text-destructive">{errors.companyName.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="siret">SIRET *</Label>
                  <Input
                    id="siret"
                    {...register("siret")}
                    placeholder="12345678901234"
                    maxLength={14}
                  />
                  {errors.siret && (
                    <p className="text-sm text-destructive">{errors.siret.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Secteur d'activité *</Label>
                  <Select onValueChange={(value) => setValue("sector", value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez un secteur" />
                    </SelectTrigger>
                    <SelectContent>
                      {sectors.map((sector) => (
                        <SelectItem key={sector} value={sector}>
                          {sector}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.sector && (
                    <p className="text-sm text-destructive">{errors.sector.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Nombre d'employés *</Label>
                  <Select onValueChange={(value) => setValue("employees", value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez une tranche" />
                    </SelectTrigger>
                    <SelectContent>
                      {employeeRanges.map((range) => (
                        <SelectItem key={range.value} value={range.value}>
                          {range.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.employees && (
                    <p className="text-sm text-destructive">{errors.employees.message}</p>
                  )}
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Chiffre d'affaires annuel *</Label>
                  <Select onValueChange={(value) => setValue("revenue", value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez une tranche" />
                    </SelectTrigger>
                    <SelectContent>
                      {revenueRanges.map((range) => (
                        <SelectItem key={range.value} value={range.value}>
                          {range.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.revenue && (
                    <p className="text-sm text-destructive">{errors.revenue.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Message Section */}
            <div className="space-y-2">
              <Label htmlFor="message">Message (optionnel)</Label>
              <Textarea
                id="message"
                {...register("message")}
                placeholder="Décrivez brièvement votre projet ou vos besoins en IA..."
                rows={3}
              />
              {errors.message && (
                <p className="text-sm text-destructive">{errors.message.message}</p>
              )}
            </div>

            {/* hCaptcha */}
            <div className="flex flex-col items-center space-y-2">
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

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Envoi en cours...
                </>
              ) : (
                "Envoyer ma demande"
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ContactForm;
