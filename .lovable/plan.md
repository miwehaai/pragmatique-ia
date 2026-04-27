# Nouvelle charte graphique — Soft Tech (clair) + Cyan Tech (sombre)

## Palette retenue

**Clair — Soft Tech (défaut)**
- Fond : gris perle `#F7F8FB`
- Surfaces / cartes : blanc pur `#FFFFFF`
- Texte : ardoise `#131826`
- Primaire : indigo `#4F46E5`
- Accent (succès, ROI, confirmations) : menthe `#10B981`
- Bordures : gris bleuté `#DEE2EB`

**Sombre — Cyan Tech (conservé)**
- Charte actuelle inchangée : fond `#0A0E14`, primaire cyan `#0BC2E8`, accent bleu électrique. Garantit la continuité pour les utilisateurs habitués.

**Bascule** : auto selon `prefers-color-scheme` au premier chargement, toggle soleil/lune dans le header (sauvegarde en `localStorage`), s'applique partout (public + admin + portail client).

## Modifications fichiers

### 1. `src/index.css` — refonte des tokens
- `:root` : 100 % nouveaux tokens clairs (gris perle / indigo / menthe) + `color-scheme: light`.
- `.dark` : tokens cyan d'origine intégralement conservés + `color-scheme: dark`.
- Tokens custom : `--glow-primary`, `--glow-accent`, `--gradient-start`, `--gradient-end` adaptés à chaque mode.
- Aucune classe Tailwind dans les composants ne change : tout passe par les tokens sémantiques (`bg-background`, `text-foreground`, `border-border`, `bg-primary`, etc.) — donc un seul fichier touché pour 95 % du visuel.

### 2. `src/hooks/useTheme.ts` — nouveau hook
- Lit `localStorage.theme` ; sinon `prefers-color-scheme`.
- Pose/retire la classe `.dark` sur `<html>`.
- Écoute les changements de l'OS si l'utilisateur n'a pas forcé un mode.
- Expose `theme` ('light' | 'dark' | 'system') et `setTheme(next)`.

### 3. `src/main.tsx` — bootstrap anti-flash
- Ajout d'un petit script inline qui pose `.dark` **avant** le rendu React si nécessaire (évite le flash blanc en mode sombre).

### 4. `src/components/ThemeToggle.tsx` — nouveau composant
- Bouton soleil/lune (lucide `Sun` / `Moon`) avec animation de rotation.
- 3 états cyclés : Clair → Sombre → Système.
- Tooltip explicatif.

### 5. `src/components/Header.tsx` — intégration du toggle
- Insertion de `<ThemeToggle />` à côté du `<LanguageSwitcher />` (desktop + mobile).

### 6. `src/components/PublicBackground.tsx` — adaptation Jarvis
- Le fond 3D Jarvis (cyan) reste superbe en sombre. En clair, on baisse fortement son opacité (`0.08` max au lieu de `0.55`) pour qu'il devienne une signature subtile sans écraser la lisibilité du texte foncé sur fond clair.
- Le vignettage radial s'inverse en clair (centre transparent → bords légèrement teintés blanc).

### 7. `src/components/JarvisCursor.tsx` — couleurs adaptées
- Le curseur utilise déjà `hsl(var(--primary))` — il devient automatiquement indigo en clair, cyan en sombre. Aucun changement de logique, juste ajustement de `mix-blend-mode` (passer de `screen` à `multiply` en clair pour qu'il reste visible sur fond blanc).

## Ce qui ne bouge pas
- Aucun composant fonctionnel modifié (boutons, cartes, formulaires, tableaux, dashboards admin/client).
- Tous les composants shadcn restent identiques (ils consomment déjà les tokens sémantiques).
- Logo, polices (Space Grotesk + Inter), icônes, animations, carrousel, tout est préservé.
- Charte sombre actuelle 100 % conservée pour les utilisateurs qui la préfèrent.

## Résultat attendu
- Site public : clair, lumineux, professionnel par défaut — image rassurante pour dirigeants PME/ETI.
- Espace client / admin : même charte cohérente.
- Bascule fluide en sombre via le toggle pour ceux qui préfèrent (ou auto-détection nuit).
- Zéro flash de thème au chargement.
- Aucune régression sur les composants existants grâce aux tokens sémantiques.

Validez pour que j'applique.
