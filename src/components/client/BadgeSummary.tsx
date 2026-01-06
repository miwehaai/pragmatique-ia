import { useBadges } from "@/hooks/useBadges";
import { BadgeCard } from "./BadgeCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function BadgeSummary() {
  const { userBadges, unlockedCount, totalCount, isLoading, badgesByCategory } = useBadges();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Get last 4 unlocked badges
  const recentBadges = userBadges.slice(0, 4);

  // Get next badge to unlock (first locked badge from any category)
  const allBadges = Object.values(badgesByCategory).flat();
  const nextBadge = allBadges.find(b => !b.unlocked);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm font-medium">Badges</CardTitle>
          </div>
          <span className="text-xs text-muted-foreground">
            {unlockedCount}/{totalCount}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {recentBadges.length > 0 ? (
          <div className="flex justify-center gap-3">
            {recentBadges.map((ub) => (
              <BadgeCard
                key={ub.id}
                nom={ub.badge.nom}
                description={ub.badge.description}
                icone={ub.badge.icone}
                couleur={ub.badge.couleur}
                unlocked={true}
                dateObtention={ub.date_obtention}
                size="sm"
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-2">
            Aucun badge débloqué
          </p>
        )}
        
        {nextBadge && (
          <div className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-2">
              <BadgeCard
                nom=""
                description={null}
                icone={nextBadge.icone}
                couleur={nextBadge.couleur}
                unlocked={false}
                size="sm"
              />
              <div>
                <p className="text-xs font-medium">{nextBadge.nom}</p>
                <p className="text-xs text-muted-foreground">Prochain objectif</p>
              </div>
            </div>
          </div>
        )}

        <Link to="/portail/profil">
          <Button variant="ghost" size="sm" className="w-full text-xs">
            Voir tous les badges
            <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
