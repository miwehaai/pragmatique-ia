import { useBadges } from "@/hooks/useBadges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BadgeCard } from "@/components/client/BadgeCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Target, Flame, Award, TrendingUp, Calendar } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export default function ClientAccomplissements() {
  const { allBadges, userBadges, badgesByCategory, unlockedCount, totalCount, isLoading } = useBadges();

  const progressPercentage = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  // Calculate category stats
  const categoryStats = Object.entries(badgesByCategory).map(([category, badges]) => {
    const unlocked = badges.filter(b => b.unlocked).length;
    const total = badges.length;
    const percentage = total > 0 ? Math.round((unlocked / total) * 100) : 0;
    return { category, unlocked, total, percentage, badges };
  });

  // Get recent badges (last 5)
  const recentBadges = userBadges.slice(0, 5);

  // Get next badges to unlock
  const nextBadges = allBadges
    .filter(badge => !userBadges.some(ub => ub.badge_id === badge.id))
    .slice(0, 3);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "onboarding": return Target;
      case "formation": return Award;
      case "agents": return Flame;
      case "contribution": return TrendingUp;
      default: return Trophy;
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case "onboarding": return "Intégration";
      case "formation": return "Formation";
      case "agents": return "Agents IA";
      case "contribution": return "Contribution";
      default: return category;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Trophy className="w-8 h-8 text-primary" />
          Mes Accomplissements
        </h1>
        <p className="text-muted-foreground mt-2">
          Suivez votre progression et débloquez des badges en explorant le portail
        </p>
      </div>

      {/* Global Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Badges débloqués</p>
                <p className="text-3xl font-bold">{unlockedCount}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
            </div>
            <Progress value={progressPercentage} className="mt-4 h-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {progressPercentage}% de complétion ({unlockedCount}/{totalCount})
            </p>
          </CardContent>
        </Card>

        {categoryStats.slice(0, 3).map(({ category, unlocked, total, percentage }) => {
          const Icon = getCategoryIcon(category);
          return (
            <Card key={category}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{getCategoryLabel(category)}</p>
                    <p className="text-2xl font-bold">{unlocked}/{total}</p>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                </div>
                <Progress value={percentage} className="mt-4 h-1.5" />
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Badges & Next Badges */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Badges */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Badges récents
            </CardTitle>
            <CardDescription>
              Vos derniers accomplissements
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentBadges.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-6">
                Aucun badge débloqué pour l'instant. Explorez le portail pour commencer !
              </p>
            ) : (
              <div className="space-y-3">
                {recentBadges.map((userBadge) => (
                  <div 
                    key={userBadge.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                  >
                    <div 
                      className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                      style={{ backgroundColor: `${userBadge.badge.couleur}20` }}
                    >
                      {userBadge.badge.icone}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{userBadge.badge.nom}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(userBadge.date_obtention), "d MMMM yyyy", { locale: fr })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Next Badges */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5" />
              Prochains badges
            </CardTitle>
            <CardDescription>
              Badges à débloquer
            </CardDescription>
          </CardHeader>
          <CardContent>
            {nextBadges.length === 0 ? (
              <div className="text-center py-6">
                <Trophy className="w-12 h-12 mx-auto text-primary mb-3" />
                <p className="font-medium">Félicitations !</p>
                <p className="text-muted-foreground text-sm">
                  Vous avez débloqué tous les badges disponibles.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {nextBadges.map((badge) => (
                  <div 
                    key={badge.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-dashed"
                  >
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-xl opacity-50">
                      {badge.icone}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-muted-foreground">{badge.nom}</p>
                      <p className="text-xs text-muted-foreground">
                        {badge.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* All Badges by Category */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Tous les badges</h2>
        
        {categoryStats.map(({ category, unlocked, total, percentage, badges }) => {
          const Icon = getCategoryIcon(category);
          return (
            <Card key={category}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{getCategoryLabel(category)}</CardTitle>
                      <CardDescription>
                        {unlocked} sur {total} badges débloqués
                      </CardDescription>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-primary">{percentage}%</span>
                  </div>
                </div>
                <Progress value={percentage} className="mt-4 h-2" />
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {badges.map((badge) => (
                    <BadgeCard
                      key={badge.id}
                      nom={badge.nom}
                      description={badge.description}
                      icone={badge.icone}
                      couleur={badge.couleur}
                      unlocked={badge.unlocked}
                      dateObtention={badge.dateObtention}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
