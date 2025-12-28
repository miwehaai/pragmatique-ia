import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { ArrowRight, CheckCircle, XCircle } from "lucide-react";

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

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nom: "",
      telephone: "",
      raisonSociale: "",
      poste: "",
      secteur: "",
      nombreEmployes: "",
    },
  });

  const checkEligibility = (data: FormValues): boolean => {
    const hasLessThan10Employees = data.nombreEmployes === "moins-10";
    const hasLessThan1MRevenue = data.chiffreAffaires === "inferieur";
    
    // Non éligible si moins de 10 salariés ET/OU moins de 1M€ de CA
    return !(hasLessThan10Employees || hasLessThan1MRevenue);
  };

  const onSubmit = (data: FormValues) => {
    const isEligible = checkEligibility(data);
    setResult(isEligible ? "eligible" : "non-eligible");
  };

  const resetForm = () => {
    form.reset();
    setResult(null);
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
              Nous allons vous recontacter pour finaliser votre dossier et démarrer 
              votre diagnostic Data & IA.
            </DialogDescription>
            <Button onClick={() => setIsOpen(false)} className="glow">
              Fermer
            </Button>
          </div>
        ) : (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-8 h-8 text-destructive" />
            </div>
            <DialogTitle className="font-display text-2xl mb-2">
              Non éligible
            </DialogTitle>
            <DialogDescription className="text-base mb-6">
              Malheureusement, le programme Osez IA de BPI France est réservé aux 
              entreprises de plus de 10 salariés avec un chiffre d'affaires supérieur 
              à 1 000 000 €. Contactez-nous pour découvrir nos autres accompagnements.
            </DialogDescription>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button variant="outline" onClick={resetForm}>
                Refaire le test
              </Button>
              <Button onClick={() => setIsOpen(false)} className="glow">
                Nous contacter
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default EligibilityForm;
