## Problème

Sur le viewport actuel (~960 px) le header desktop affiche en ligne : 7 liens de navigation + sélecteur de langue + toggle de thème + bouton "Nous contacter" + bouton "Espace client". L'ensemble dépasse la largeur disponible et certains éléments deviennent illisibles ou sont écrasés.

## Solution proposée

Remplacer la liste de liens à plat par un **menu déroulant unique** dans le header desktop, en utilisant le composant `NavigationMenu` (shadcn) déjà présent dans le projet. Les actions principales (CTA "Nous contacter", "Espace client", langue, thème) restent visibles directement.

### Comportement

Header desktop (md et plus) après modification :

```text
[Logo Miweha.ai]   [Menu ▾]   [FR/EN]  [☼]  [Nous contacter]  [Espace client]
```

Au survol / clic sur "Menu", un panneau déroulant s'ouvre avec deux groupes :

- **Découvrir** : Notre histoire, Services, Notre promesse, Osez l'IA
- **Ressources** : Blog, FAQ, Contact

Chaque entrée a son libellé + une courte description (1 ligne) pour donner du contexte premium B2B.

Sur mobile, l'overlay plein écran existant est conservé tel quel (il fonctionne déjà bien).

## Détails techniques

Fichier modifié : `src/components/Header.tsx`

- Importer `NavigationMenu`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuTrigger`, `NavigationMenuContent`, `NavigationMenuLink` depuis `@/components/ui/navigation-menu`.
- Remplacer le bloc `Desktop Navigation` (lignes 64–95) par :
  - Un `NavigationMenu` avec un seul `NavigationMenuTrigger` libellé "Menu" (icône chevron déjà fournie par shadcn).
  - Un `NavigationMenuContent` contenant une grille 2 colonnes (`grid grid-cols-2 gap-3 p-4 w-[480px]`) listant les 7 liens regroupés.
  - Chaque item utilise `NavigationMenuLink asChild` enveloppant un `Link` (routes internes) ou `<a>` (ancres `#`), avec titre + description en `text-sm text-muted-foreground`.
  - Conserver à droite, hors du menu : `LanguageSwitcher`, `ThemeToggle`, `ContactForm` (CTA), bouton "Espace client".
- Aucun changement sur le bloc mobile (lignes 109–174).
- Styles conformes à la charte : tokens sémantiques uniquement (`bg-popover`, `text-foreground`, `hover:bg-accent`, etc.), pas de couleurs en dur.

### Liste des entrées du menu déroulant

| Groupe | Label | Cible | Description courte |
|---|---|---|---|
| Découvrir | Notre histoire | `/#story` | Pourquoi nous existons |
| Découvrir | Services | `/#services` | Nos offres IA pour PME/ETI |
| Découvrir | Notre promesse | `/#promesse` | Engagement et résultats |
| Découvrir | Osez l'IA | `/osez-ia` | Programme d'accompagnement |
| Ressources | Blog | `/blog` | Articles et insights |
| Ressources | FAQ | `/faq` | Questions fréquentes |
| Ressources | Contact | `/#contact` | Nous écrire |

Libellés tirés de `t('common.*')` comme aujourd'hui.

## Hors périmètre

- Pas de modification du menu mobile.
- Pas de modification des routes ni du contenu des pages cibles.
- Pas de changement du thème ni des couleurs.
