import { useMemo } from "react";
import { Check, X } from "lucide-react";

interface PasswordStrengthIndicatorProps {
  password: string;
}

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const requirements: PasswordRequirement[] = [
  { label: "Au moins 8 caractères", test: (p) => p.length >= 8 },
  { label: "Une lettre majuscule", test: (p) => /[A-Z]/.test(p) },
  { label: "Une lettre minuscule", test: (p) => /[a-z]/.test(p) },
  { label: "Un chiffre", test: (p) => /[0-9]/.test(p) },
  { label: "Un caractère spécial (!@#$%...)", test: (p) => /[!@#$%^&*(),.?":{}|<>]/.test(p) },
];

export const getPasswordStrength = (password: string): number => {
  return requirements.filter((req) => req.test(password)).length;
};

export const isPasswordStrong = (password: string): boolean => {
  return getPasswordStrength(password) >= 4;
};

export const PasswordStrengthIndicator = ({ password }: PasswordStrengthIndicatorProps) => {
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  
  const strengthLabel = useMemo(() => {
    if (strength === 0) return "";
    if (strength <= 2) return "Faible";
    if (strength <= 3) return "Moyen";
    if (strength <= 4) return "Fort";
    return "Très fort";
  }, [strength]);

  const strengthColor = useMemo(() => {
    if (strength <= 2) return "bg-destructive";
    if (strength <= 3) return "bg-yellow-500";
    return "bg-green-500";
  }, [strength]);

  if (!password) return null;

  return (
    <div className="space-y-3 mt-2">
      {/* Strength bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">Force du mot de passe</span>
          <span className={strength <= 2 ? "text-destructive" : strength <= 3 ? "text-yellow-500" : "text-green-500"}>
            {strengthLabel}
          </span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${strengthColor}`}
            style={{ width: `${(strength / requirements.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Requirements checklist */}
      <ul className="space-y-1">
        {requirements.map((req, index) => {
          const isMet = req.test(password);
          return (
            <li
              key={index}
              className={`flex items-center gap-2 text-xs transition-colors ${
                isMet ? "text-green-500" : "text-muted-foreground"
              }`}
            >
              {isMet ? (
                <Check className="w-3 h-3" />
              ) : (
                <X className="w-3 h-3" />
              )}
              {req.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
