import { useBadges } from "@/hooks/useBadges";
import { BadgeCard } from "./BadgeCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Trophy, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const categoryLabels: Record<string, string> = {
  onboarding: "Découverte",
  formation: "Formation",
  agents: "Agents IA",
  feedback: "Contribution",
  general: "Général",
};

export function BadgesSection() {
  const { badgesByCategory, unlockedCount, totalCount, isLoading } = useBadges();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const progressPercentage = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;
  const categories = Object.keys(badgesByCategory);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Mes Badges</CardTitle>
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold text-primary">{unlockedCount}</span>
            <span className="mx-1">/</span>
            <span>{totalCount}</span>
          </div>
        </div>
        <Progress value={progressPercentage} className="h-2 mt-2" />
      </CardHeader>
      <CardContent>
        <Tabs defaultValue={categories[0] || "onboarding"} className="w-full">
          <TabsList className="w-full justify-start mb-4 flex-wrap h-auto gap-1">
            {categories.map((category) => (
              <TabsTrigger
                key={category}
                value={category}
                className="text-xs"
              >
                {categoryLabels[category] || category}
                <span className="ml-1 text-muted-foreground">
                  ({badgesByCategory[category].filter(b => b.unlocked).length}/{badgesByCategory[category].length})
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          {categories.map((category) => (
            <TabsContent key={category} value={category}>
              <div className="flex flex-wrap gap-6 justify-center sm:justify-start">
                {badgesByCategory[category].map((badge) => (
                  <BadgeCard
                    key={badge.id}
                    nom={badge.nom}
                    description={badge.description}
                    icone={badge.icone}
                    couleur={badge.couleur}
                    unlocked={badge.unlocked}
                    dateObtention={badge.dateObtention}
                    size="md"
                  />
                ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
