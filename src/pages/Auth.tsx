import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mail, Lock, ArrowLeft, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { PasswordStrengthIndicator, isPasswordStrong } from "@/components/PasswordStrengthIndicator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import SEO from "@/components/SEO";

const emailSchema = z.string().email("Email invalide");
const passwordSchema = z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères");

interface LoginCheckResult {
  blocked: boolean;
  remainingSeconds?: number;
  remainingMinutes?: number;
  message?: string;
  attemptsRemaining?: number;
}

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirmPassword?: string }>({});
  const [loginBlocked, setLoginBlocked] = useState<{ blocked: boolean; message?: string; remainingSeconds?: number }>({ blocked: false });
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "admin";
  const { toast } = useToast();
  const navigate = useNavigate();

  // Countdown timer for blocked state
  useEffect(() => {
    if (loginBlocked.blocked && loginBlocked.remainingSeconds && loginBlocked.remainingSeconds > 0) {
      const timer = setInterval(() => {
        setLoginBlocked(prev => {
          const newSeconds = (prev.remainingSeconds || 0) - 1;
          if (newSeconds <= 0) {
            return { blocked: false };
          }
          const newMinutes = Math.ceil(newSeconds / 60);
          return {
            ...prev,
            remainingSeconds: newSeconds,
            message: `Compte temporairement bloqué. Réessayez dans ${newMinutes} minute${newMinutes > 1 ? 's' : ''}.`
          };
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [loginBlocked.blocked, loginBlocked.remainingSeconds]);

  const checkLoginAttempt = async (emailToCheck: string): Promise<LoginCheckResult | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('check-login-attempt', {
        body: { email: emailToCheck }
      });
      
      if (error) {
        console.error('Error checking login attempt:', error);
        return null;
      }
      
      return data as LoginCheckResult;
    } catch (error) {
      console.error('Error checking login attempt:', error);
      return null;
    }
  };

  const recordLoginAttempt = async (emailToRecord: string, success: boolean) => {
    try {
      await supabase.functions.invoke('check-login-attempt', {
        body: { email: emailToRecord, success, record: true }
      });
    } catch (error) {
      console.error('Error recording login attempt:', error);
    }
  };

  // Check if user is already logged in
  useEffect(() => {
    const targetPath = redirectTo === "portail" ? "/portail" : "/admin";
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        navigate(targetPath);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate(targetPath);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, redirectTo]);

  const validateForm = () => {
    const newErrors: { email?: string; password?: string; confirmPassword?: string } = {};

    try {
      emailSchema.parse(email);
    } catch (e) {
      if (e instanceof z.ZodError) {
        newErrors.email = e.errors[0].message;
      }
    }

    try {
      passwordSchema.parse(password);
      // Additional strength check for signup (only for admin, not portal)
      if (!isLogin && redirectTo !== "portail" && !isPasswordStrong(password)) {
        newErrors.password = "Le mot de passe n'est pas assez fort";
      }
    } catch (e) {
      // Skip password validation for portal login
      if (redirectTo !== "portail" || !isLogin) {
        if (e instanceof z.ZodError) {
          newErrors.password = e.errors[0].message;
        }
      }
    }

    if (!isLogin && password !== confirmPassword) {
      newErrors.confirmPassword = "Les mots de passe ne correspondent pas";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      emailSchema.parse(email);
    } catch (err) {
      if (err instanceof z.ZodError) {
        setErrors({ email: err.errors[0].message });
        return;
      }
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?reset=true`,
      });

      if (error) {
        toast({
          title: "Erreur",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Email envoyé",
        description: "Vérifiez votre boîte de réception pour réinitialiser votre mot de passe.",
      });
      setIsForgotPassword(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsLoading(true);

    try {
      if (isLogin) {
        // Check if login is blocked before attempting
        const checkResult = await checkLoginAttempt(email);
        
        if (checkResult?.blocked) {
          setLoginBlocked({
            blocked: true,
            message: checkResult.message,
            remainingSeconds: checkResult.remainingSeconds
          });
          setIsLoading(false);
          return;
        }

        setAttemptsRemaining(checkResult?.attemptsRemaining ?? null);

        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          // Record failed attempt
          await recordLoginAttempt(email, false);
          
          // Re-check if now blocked
          const recheck = await checkLoginAttempt(email);
          if (recheck?.blocked) {
            setLoginBlocked({
              blocked: true,
              message: recheck.message,
              remainingSeconds: recheck.remainingSeconds
            });
          } else {
            setAttemptsRemaining(recheck?.attemptsRemaining ?? null);
          }

          if (error.message.includes("Invalid login credentials")) {
            const remaining = recheck?.attemptsRemaining ?? 0;
            toast({
              title: "Erreur de connexion",
              description: remaining > 0 
                ? `Email ou mot de passe incorrect. ${remaining} tentative${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}.`
                : "Email ou mot de passe incorrect.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Erreur",
              description: error.message,
              variant: "destructive",
            });
          }
          return;
        }

        // Record successful login
        await recordLoginAttempt(email, true);
        setLoginBlocked({ blocked: false });
        setAttemptsRemaining(null);

        toast({
          title: "Connexion réussie",
          description: "Bienvenue !",
        });
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/${redirectTo === "portail" ? "portail" : "admin"}`,
          },
        });

        if (error) {
          if (error.message.includes("already registered")) {
            toast({
              title: "Compte existant",
              description: "Un compte existe déjà avec cet email. Connectez-vous.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Erreur",
              description: error.message,
              variant: "destructive",
            });
          }
          return;
        }

        toast({
          title: "Compte créé",
          description: "Votre compte a été créé avec succès. Vous pouvez maintenant vous connecter.",
        });
        setIsLogin(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <SEO
        title={redirectTo === "portail" ? "Connexion Espace Client" : "Connexion Admin"}
        description={redirectTo === "portail" ? "Connectez-vous à votre espace client ia-partners." : "Espace de connexion réservé aux administrateurs ia-partners."}
        noindex={true}
      />
      <div className="w-full max-w-md space-y-6">
        <Link to="/" className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
          Retour au site
        </Link>

        <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-display">
              {isForgotPassword 
                ? "Mot de passe oublié" 
                : isLogin 
                  ? (redirectTo === "portail" ? "Espace Client" : "Connexion Admin")
                  : "Créer un compte"}
            </CardTitle>
            <CardDescription>
              {isForgotPassword
                ? "Entrez votre email pour recevoir un lien de réinitialisation"
                : isLogin
                  ? (redirectTo === "portail" ? "Connectez-vous à votre espace client" : "Connectez-vous pour accéder au tableau de bord")
                  : "Créez un compte pour accéder au tableau de bord"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isForgotPassword ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="admin@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      disabled={isLoading}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-sm text-destructive">{errors.email}</p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />}
                  Envoyer le lien de réinitialisation
                </Button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setErrors({});
                    }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    Retour à la connexion
                  </button>
                </div>
              </form>
            ) : (
              <>
                {loginBlocked.blocked && isLogin && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <AlertDescription>
                      {loginBlocked.message}
                    </AlertDescription>
                  </Alert>
                )}
                
                {attemptsRemaining !== null && attemptsRemaining <= 2 && !loginBlocked.blocked && isLogin && (
                  <Alert className="mb-4 border-yellow-500/50 bg-yellow-500/10">
                    <AlertTriangle className="h-4 w-4 text-yellow-500" aria-hidden="true" />
                    <AlertDescription className="text-yellow-600 dark:text-yellow-400">
                      Attention : {attemptsRemaining} tentative{attemptsRemaining > 1 ? 's' : ''} restante{attemptsRemaining > 1 ? 's' : ''} avant blocage temporaire.
                    </AlertDescription>
                  </Alert>
                )}
                
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="admin@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-10"
                        disabled={isLoading}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-sm text-destructive">{errors.email}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-10 pr-10"
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-sm text-destructive">{errors.password}</p>
                    )}
                    {!isLogin && <PasswordStrengthIndicator password={password} />}
                  </div>

                  {!isLogin && (
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          placeholder="••••••••"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="pl-10 pr-10"
                          disabled={isLoading}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {errors.confirmPassword && (
                        <p className="text-sm text-destructive">{errors.confirmPassword}</p>
                      )}
                    </div>
                  )}

                  <Button type="submit" className="w-full" disabled={isLoading || loginBlocked.blocked}>
                    {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />}
                    {loginBlocked.blocked && isLogin ? "Connexion bloquée" : isLogin ? "Se connecter" : "Créer un compte"}
                  </Button>
                </form>

                {isLogin && (
                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(true);
                        setErrors({});
                      }}
                      className="text-sm text-muted-foreground hover:text-primary transition-colors"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>
                )}

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(!isLogin);
                      setErrors({});
                      setLoginBlocked({ blocked: false });
                      setAttemptsRemaining(null);
                    }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {isLogin
                      ? "Pas encore de compte ? Créez-en un"
                      : "Déjà un compte ? Connectez-vous"}
                  </button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Accès réservé aux administrateurs autorisés.
        </p>
      </div>
    </div>
  );
};

export default Auth;
