import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEO from "@/components/SEO";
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
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Loader2, Users, Briefcase, GraduationCap, Handshake, Mail, Building } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const HCAPTCHA_SITE_KEY = "15e4533e-f53c-4ea8-9a54-7b1ea6c4496a";

const partnerSchema = z.object({
  firstName: z.string().trim().min(1, "Prénom requis").max(50),
  lastName: z.string().trim().min(1, "Nom requis").max(50),
  email: z.string().trim().email("Email invalide").max(255),
  phone: z.string().trim().min(10, "Téléphone invalide").max(20),
  companyName: z.string().trim().min(1, "Nom de structure requis").max(100),
  partnerType: z.string().min(1, "Type de partenariat requis"),
  expertise: z.string().trim().max(500).optional(),
  website: z.string().trim().url("URL invalide").max(255).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional(),
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: "Vous devez accepter les conditions",
  }),
});

type PartnerFormData = z.infer<typeof partnerSchema>;

const partnerTypes = [
  { value: "apporteur_affaires", label: "Apporteur d'affaires", icon: Handshake },
  { value: "consultant_bpi", label: "Consultant BPI", icon: Building },
  { value: "expert_ia", label: "Expert IA agréé", icon: Users },
  { value: "formateur", label: "Formateur / Centre de formation", icon: GraduationCap },
];

const BecomePartner = () => {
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
    watch,
    reset,
    formState: { errors },
  } = useForm<PartnerFormData>({
    resolver: zodResolver(partnerSchema),
    defaultValues: {
      acceptTerms: false,
    },
  });

  const selectedPartnerType = watch("partnerType");

  const onCaptchaVerify = (token: string) => {
    setCaptchaToken(token);
    setCaptchaError(null);
  };

  const onCaptchaExpire = () => {
    setCaptchaToken(null);
  };

  const onSubmit = async (data: PartnerFormData) => {
    if (!captchaToken) {
      setCaptchaError("Veuillez compléter le captcha");
      return;
    }

    setIsSubmitting(true);

    try {
      const { error: functionError } = await supabase.functions.invoke("send-partner-notification", {
        body: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          companyName: data.companyName,
          partnerType: data.partnerType,
          expertise: data.expertise,
          website: data.website,
          message: data.message,
          captchaToken,
        },
      });

      if (functionError) {
        console.error("Error sending notification:", functionError);
        throw new Error("Erreur lors de l'envoi");
      }

      setIsSuccess(true);

      toast({
        title: "Candidature envoyée !",
        description: "Nous étudierons votre demande et vous recontacterons rapidement.",
      });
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

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Devenir Partenaire - ia-partners",
    description: "Rejoignez le réseau ia-partners : experts IA, développeurs, centres de formation, apporteurs d'affaires.",
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Devenir Partenaire | ia-partners"
        description="Rejoignez le réseau ia-partners : experts IA agréés, développeurs, centres de formation, apporteurs d'affaires. Collaborons ensemble."
        structuredData={structuredData}
      />
      <Header />

      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4">
          {/* Hero Section */}
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h1 className="text-4xl md:text-5xl font-display font-bold mb-6">
              Devenir <span className="text-primary">Partenaire</span>
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              Rejoignez notre réseau de partenaires et participez à la transformation IA des entreprises françaises.
              Experts IA, développeurs, centres de formation, apporteurs d'affaires... nous cherchons des talents complémentaires.
            </p>

            {/* Partner Types Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {partnerTypes.slice(0, 4).map((type) => (
                <div
                  key={type.value}
                  className="p-4 rounded-xl bg-card border border-border/50 hover:border-primary/50 transition-colors"
                >
                  <type.icon className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-sm font-medium">{type.label}</p>
                </div>
              ))}
            </div>

            {/* Contact Email */}
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <Mail className="w-5 h-5 text-primary" />
              <span>Contact : </span>
              <a
                href="mailto:partners@i-a.partners"
                className="text-primary hover:underline font-medium"
              >
                partners@i-a.partners
              </a>
            </div>
          </div>

          {/* Form Section */}
          <div className="max-w-2xl mx-auto">
            <div className="bg-card border border-border/50 rounded-2xl p-6 md:p-8">
              {isSuccess ? (
                <div className="py-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Merci pour votre candidature !</h3>
                  <p className="text-muted-foreground mb-6">
                    Notre équipe étudiera votre demande et vous recontactera rapidement.
                  </p>
                  <Button
                    onClick={() => {
                      setIsSuccess(false);
                      reset();
                      setCaptchaToken(null);
                      captchaRef.current?.resetCaptcha();
                    }}
                  >
                    Nouvelle candidature
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                  <h2 className="text-2xl font-display font-semibold mb-6">
                    Candidature Partenaire
                  </h2>

                  {/* Contact Info */}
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
                        <Label htmlFor="email">Email *</Label>
                        <Input
                          id="email"
                          type="email"
                          {...register("email")}
                          placeholder="jean.dupont@exemple.fr"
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
                    </div>
                  </div>

                  {/* Company Info */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4 text-primary">Votre structure</h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="companyName">Nom de la structure *</Label>
                        <Input
                          id="companyName"
                          {...register("companyName")}
                          placeholder="Nom de votre entreprise"
                        />
                        {errors.companyName && (
                          <p className="text-sm text-destructive">{errors.companyName.message}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>Type de partenariat *</Label>
                        <Select onValueChange={(value) => setValue("partnerType", value)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionnez un type" />
                          </SelectTrigger>
                          <SelectContent>
                            {partnerTypes.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.partnerType && (
                          <p className="text-sm text-destructive">{errors.partnerType.message}</p>
                        )}
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="website">Site web (optionnel)</Label>
                        <Input
                          id="website"
                          type="url"
                          {...register("website")}
                          placeholder="https://www.exemple.fr"
                        />
                        {errors.website && (
                          <p className="text-sm text-destructive">{errors.website.message}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expertise */}
                  <div className="space-y-2">
                    <Label htmlFor="expertise">Domaines d'expertise (optionnel)</Label>
                    <Textarea
                      id="expertise"
                      {...register("expertise")}
                      placeholder="Décrivez vos domaines d'expertise, certifications, technologies maîtrisées..."
                      rows={3}
                    />
                    {errors.expertise && (
                      <p className="text-sm text-destructive">{errors.expertise.message}</p>
                    )}
                  </div>

                  {/* Message */}
                  <div className="space-y-2">
                    <Label htmlFor="message">Message / Motivation (optionnel)</Label>
                    <Textarea
                      id="message"
                      {...register("message")}
                      placeholder="Expliquez-nous pourquoi vous souhaitez devenir partenaire..."
                      rows={4}
                    />
                    {errors.message && (
                      <p className="text-sm text-destructive">{errors.message.message}</p>
                    )}
                  </div>

                  {/* Terms */}
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="acceptTerms"
                      onCheckedChange={(checked) => setValue("acceptTerms", checked === true)}
                    />
                    <div>
                      <Label htmlFor="acceptTerms" className="cursor-pointer">
                        J'accepte que mes données soient traitées dans le cadre de cette candidature *
                      </Label>
                      {errors.acceptTerms && (
                        <p className="text-sm text-destructive mt-1">{errors.acceptTerms.message}</p>
                      )}
                    </div>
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
                      "Envoyer ma candidature"
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ChatBot />
    </div>
  );
};

export default BecomePartner;
