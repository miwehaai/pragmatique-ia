-- Create badges table
CREATE TABLE public.badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  description TEXT,
  icone TEXT NOT NULL DEFAULT 'trophy',
  couleur TEXT NOT NULL DEFAULT 'primary',
  categorie TEXT NOT NULL DEFAULT 'general',
  points_requis INTEGER,
  condition_type TEXT NOT NULL,
  condition_value INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user badges table (unlocked badges)
CREATE TABLE public.badges_utilisateur (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  utilisateur_id UUID NOT NULL REFERENCES public.utilisateurs_client(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  date_obtention TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(utilisateur_id, badge_id)
);

-- Enable RLS
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges_utilisateur ENABLE ROW LEVEL SECURITY;

-- RLS policies for badges (everyone can read)
CREATE POLICY "Badges are viewable by everyone"
  ON public.badges FOR SELECT
  USING (true);

-- RLS policies for user badges
CREATE POLICY "Users can view their own badges"
  ON public.badges_utilisateur FOR SELECT
  USING (utilisateur_id IN (
    SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid()
  ));

CREATE POLICY "System can insert badges for users"
  ON public.badges_utilisateur FOR INSERT
  WITH CHECK (utilisateur_id IN (
    SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid()
  ));

-- Insert default badges
INSERT INTO public.badges (code, nom, description, icone, couleur, categorie, condition_type, condition_value) VALUES
-- Onboarding badges
('onboarding_start', 'Premier pas', 'Bienvenue sur le portail AI-Partners !', 'rocket', 'blue', 'onboarding', 'onboarding_steps', 1),
('onboarding_profile', 'Profil complet', 'Vous avez complété votre profil', 'user-check', 'green', 'onboarding', 'onboarding_steps', 2),
('onboarding_explorer', 'Explorateur', 'Vous avez découvert toutes les sections du portail', 'compass', 'purple', 'onboarding', 'onboarding_steps', 5),
('onboarding_master', 'Maître du portail', 'Onboarding 100% complété', 'crown', 'yellow', 'onboarding', 'onboarding_complete', 1),

-- Formation badges
('formation_first', 'Apprenti', 'Premier module de formation complété', 'book-open', 'blue', 'formation', 'formations_completed', 1),
('formation_intermediate', 'Étudiant assidu', '5 modules de formation complétés', 'graduation-cap', 'green', 'formation', 'formations_completed', 5),
('formation_expert', 'Expert certifié', '10 modules de formation complétés', 'award', 'gold', 'formation', 'formations_completed', 10),

-- Agent IA badges
('agent_first_use', 'Pionnier IA', 'Première utilisation d''un agent IA', 'bot', 'blue', 'agents', 'agent_uses', 1),
('agent_power_user', 'Power User', '50 interactions avec les agents IA', 'zap', 'yellow', 'agents', 'agent_uses', 50),
('agent_master', 'Maître de l''IA', '100 interactions avec les agents IA', 'sparkles', 'purple', 'agents', 'agent_uses', 100),

-- Feedback badges
('feedback_first', 'Contributeur', 'Premier feedback envoyé', 'message-circle', 'green', 'feedback', 'feedbacks_sent', 1),
('feedback_active', 'Voix active', '10 feedbacks envoyés', 'megaphone', 'orange', 'feedback', 'feedbacks_sent', 10);

-- Create index for faster lookups
CREATE INDEX idx_badges_utilisateur_user ON public.badges_utilisateur(utilisateur_id);
CREATE INDEX idx_badges_categorie ON public.badges(categorie);