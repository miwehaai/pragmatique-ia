import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { 
  User, 
  Building2, 
  Calendar, 
  Hash, 
  Euro, 
  FileText, 
  Mail, 
  Phone,
  MapPin,
  Percent,
  Clock,
  Briefcase
} from "lucide-react";

interface Variable {
  name: string;
  label: string;
  description: string;
  category: "client" | "document" | "montants" | "dates" | "entreprise";
  icon: React.ReactNode;
}

const allVariables: Variable[] = [
  // Client
  { name: "client_name", label: "Nom client", description: "Nom de l'entreprise cliente", category: "client", icon: <Building2 className="h-3 w-3" /> },
  { name: "client_contact", label: "Contact", description: "Nom du contact principal", category: "client", icon: <User className="h-3 w-3" /> },
  { name: "client_email", label: "Email client", description: "Email du contact", category: "client", icon: <Mail className="h-3 w-3" /> },
  { name: "client_phone", label: "Téléphone", description: "Téléphone du client", category: "client", icon: <Phone className="h-3 w-3" /> },
  { name: "client_address", label: "Adresse", description: "Adresse complète du client", category: "client", icon: <MapPin className="h-3 w-3" /> },
  { name: "client_siret", label: "SIRET client", description: "Numéro SIRET du client", category: "client", icon: <Hash className="h-3 w-3" /> },
  
  // Document
  { name: "document_number", label: "N° document", description: "Numéro unique du document", category: "document", icon: <FileText className="h-3 w-3" /> },
  { name: "document_title", label: "Titre", description: "Titre du document", category: "document", icon: <FileText className="h-3 w-3" /> },
  { name: "project_name", label: "Nom projet", description: "Nom du projet associé", category: "document", icon: <Briefcase className="h-3 w-3" /> },
  
  // Montants
  { name: "montant_ht", label: "Montant HT", description: "Total hors taxes", category: "montants", icon: <Euro className="h-3 w-3" /> },
  { name: "montant_tva", label: "Montant TVA", description: "Montant de la TVA", category: "montants", icon: <Euro className="h-3 w-3" /> },
  { name: "montant_ttc", label: "Montant TTC", description: "Total toutes taxes comprises", category: "montants", icon: <Euro className="h-3 w-3" /> },
  { name: "taux_tva", label: "Taux TVA", description: "Taux de TVA appliqué", category: "montants", icon: <Percent className="h-3 w-3" /> },
  { name: "montant_acompte", label: "Acompte", description: "Montant de l'acompte", category: "montants", icon: <Euro className="h-3 w-3" /> },
  { name: "pourcentage_acompte", label: "% Acompte", description: "Pourcentage d'acompte", category: "montants", icon: <Percent className="h-3 w-3" /> },
  { name: "taux_penalites", label: "Taux pénalités", description: "Taux annuel des pénalités de retard", category: "montants", icon: <Percent className="h-3 w-3" /> },
  
  // Dates
  { name: "date", label: "Date du jour", description: "Date actuelle", category: "dates", icon: <Calendar className="h-3 w-3" /> },
  { name: "date_emission", label: "Date émission", description: "Date d'émission du document", category: "dates", icon: <Calendar className="h-3 w-3" /> },
  { name: "date_echeance", label: "Date échéance", description: "Date limite de paiement", category: "dates", icon: <Calendar className="h-3 w-3" /> },
  { name: "date_validite", label: "Date validité", description: "Date de fin de validité", category: "dates", icon: <Clock className="h-3 w-3" /> },
  { name: "duree_validite", label: "Durée validité", description: "Durée de validité en jours", category: "dates", icon: <Clock className="h-3 w-3" /> },
  { name: "delai_paiement", label: "Délai paiement", description: "Nombre de jours pour le paiement", category: "dates", icon: <Clock className="h-3 w-3" /> },
  
  // Entreprise (IA Partners) - Informations légales complètes
  { name: "entreprise_name", label: "Raison sociale", description: "Nom légal de l'entreprise", category: "entreprise", icon: <Building2 className="h-3 w-3" /> },
  { name: "entreprise_forme", label: "Forme juridique", description: "SAS, SARL, etc.", category: "entreprise", icon: <Building2 className="h-3 w-3" /> },
  { name: "entreprise_siret", label: "SIRET", description: "Numéro SIRET (14 chiffres)", category: "entreprise", icon: <Hash className="h-3 w-3" /> },
  { name: "entreprise_siren", label: "SIREN", description: "Numéro SIREN (9 chiffres)", category: "entreprise", icon: <Hash className="h-3 w-3" /> },
  { name: "entreprise_tva", label: "N° TVA", description: "Numéro TVA intracommunautaire", category: "entreprise", icon: <Hash className="h-3 w-3" /> },
  { name: "entreprise_rcs", label: "RCS", description: "Ville du RCS", category: "entreprise", icon: <Hash className="h-3 w-3" /> },
  { name: "entreprise_capital", label: "Capital social", description: "Montant du capital social", category: "entreprise", icon: <Euro className="h-3 w-3" /> },
  { name: "entreprise_ape", label: "Code APE", description: "Code APE/NAF", category: "entreprise", icon: <Hash className="h-3 w-3" /> },
  { name: "entreprise_address", label: "Adresse", description: "Adresse complète de l'entreprise", category: "entreprise", icon: <MapPin className="h-3 w-3" /> },
  { name: "entreprise_email", label: "Email", description: "Email de contact", category: "entreprise", icon: <Mail className="h-3 w-3" /> },
  { name: "entreprise_phone", label: "Téléphone", description: "Téléphone de l'entreprise", category: "entreprise", icon: <Phone className="h-3 w-3" /> },
  { name: "entreprise_iban", label: "IBAN", description: "Coordonnées bancaires", category: "entreprise", icon: <Euro className="h-3 w-3" /> },
  { name: "mention_penalites", label: "Pénalités retard", description: "Mention légale sur les pénalités", category: "entreprise", icon: <FileText className="h-3 w-3" /> },
  { name: "mention_escompte", label: "Escompte", description: "Mention sur l'escompte", category: "entreprise", icon: <FileText className="h-3 w-3" /> },
];

const categoryLabels: Record<string, string> = {
  client: "Client",
  document: "Document",
  montants: "Montants",
  dates: "Dates",
  entreprise: "Entreprise",
};

const categoryColors: Record<string, string> = {
  client: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  document: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  montants: "bg-green-500/10 text-green-600 border-green-500/20",
  dates: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  entreprise: "bg-slate-500/10 text-slate-600 border-slate-500/20",
};

interface VariableAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export default function VariableAutocomplete({
  value,
  onChange,
  placeholder,
  className,
}: VariableAutocompleteProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<Variable[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const findVariableContext = useCallback((text: string, position: number) => {
    // Look backwards from cursor to find opening {
    let start = position - 1;
    while (start >= 0 && text[start] !== '{' && text[start] !== '}' && text[start] !== '\n') {
      start--;
    }
    
    if (start >= 0 && text[start] === '{') {
      const searchText = text.substring(start + 1, position).toLowerCase();
      return { isInVariable: true, searchText, startPos: start };
    }
    
    return { isInVariable: false, searchText: "", startPos: -1 };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    const newPosition = e.target.selectionStart;
    
    onChange(newValue);
    setCursorPosition(newPosition);
    
    const context = findVariableContext(newValue, newPosition);
    
    if (context.isInVariable) {
      setSearchTerm(context.searchText);
      const filtered = allVariables.filter(v => 
        v.name.toLowerCase().includes(context.searchText) ||
        v.label.toLowerCase().includes(context.searchText) ||
        v.description.toLowerCase().includes(context.searchText)
      );
      setSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
      setSelectedIndex(0);
    } else {
      setShowSuggestions(false);
    }
  };

  const insertVariable = (variable: Variable) => {
    const context = findVariableContext(value, cursorPosition);
    if (context.isInVariable) {
      const before = value.substring(0, context.startPos);
      const after = value.substring(cursorPosition);
      const newValue = `${before}{${variable.name}}${after}`;
      onChange(newValue);
      
      // Set cursor after the inserted variable
      const newPosition = context.startPos + variable.name.length + 2;
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(newPosition, newPosition);
        }
      }, 0);
    }
    setShowSuggestions(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions) {
      // Trigger suggestions on { key
      if (e.key === '{') {
        setTimeout(() => {
          setSuggestions(allVariables);
          setShowSuggestions(true);
          setSelectedIndex(0);
          setSearchTerm("");
        }, 0);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, suggestions.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
        break;
      case 'Enter':
      case 'Tab':
        if (suggestions[selectedIndex]) {
          e.preventDefault();
          insertVariable(suggestions[selectedIndex]);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current && 
        !suggestionsRef.current.contains(e.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Group suggestions by category
  const groupedSuggestions = suggestions.reduce((acc, variable) => {
    if (!acc[variable.category]) {
      acc[variable.category] = [];
    }
    acc[variable.category].push(variable);
    return acc;
  }, {} as Record<string, Variable[]>);

  return (
    <div className="relative">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={cn("min-h-[120px] text-sm font-mono", className)}
      />
      
      {showSuggestions && suggestions.length > 0 && (
        <div 
          ref={suggestionsRef}
          className="absolute z-50 mt-1 w-full bg-popover border rounded-md shadow-lg"
        >
          <div className="p-2 border-b bg-muted/50">
            <p className="text-xs text-muted-foreground">
              Variables disponibles • Utilisez ↑↓ pour naviguer, Entrée pour insérer
            </p>
          </div>
          <ScrollArea className="max-h-[250px]">
            <div className="p-1">
              {Object.entries(groupedSuggestions).map(([category, variables]) => (
                <div key={category} className="mb-2">
                  <div className="px-2 py-1">
                    <Badge 
                      variant="outline" 
                      className={cn("text-[10px]", categoryColors[category])}
                    >
                      {categoryLabels[category]}
                    </Badge>
                  </div>
                  {variables.map((variable, index) => {
                    const globalIndex = suggestions.findIndex(s => s.name === variable.name);
                    return (
                      <button
                        key={variable.name}
                        className={cn(
                          "w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-sm hover:bg-accent",
                          globalIndex === selectedIndex && "bg-accent"
                        )}
                        onClick={() => insertVariable(variable)}
                        onMouseEnter={() => setSelectedIndex(globalIndex)}
                      >
                        <span className="text-muted-foreground">
                          {variable.icon}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <code className="text-xs font-mono text-primary">
                              {`{${variable.name}}`}
                            </code>
                            <span className="text-xs text-muted-foreground truncate">
                              {variable.label}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      )}
      
      {/* Variable reference list */}
      <div className="mt-2 flex flex-wrap gap-1">
        <span className="text-[10px] text-muted-foreground mr-1">Variables rapides:</span>
        {[
          { name: "client_name", label: "Client" },
          { name: "montant_ttc", label: "TTC" },
          { name: "date", label: "Date" },
          { name: "document_number", label: "N°" },
        ].map((v) => (
          <Badge
            key={v.name}
            variant="outline"
            className="text-[10px] cursor-pointer hover:bg-accent px-1.5 py-0"
            onClick={() => {
              const newValue = value + `{${v.name}}`;
              onChange(newValue);
              textareaRef.current?.focus();
            }}
          >
            {v.label}
          </Badge>
        ))}
      </div>
    </div>
  );
}
