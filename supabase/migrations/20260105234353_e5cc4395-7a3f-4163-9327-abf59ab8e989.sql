-- Add INSERT policy for users to create their own onboarding states
CREATE POLICY "Users can insert their onboarding"
ON public.etats_onboarding
FOR INSERT
WITH CHECK (
  utilisateur_id IN (
    SELECT id FROM utilisateurs_client WHERE user_id = auth.uid()
  )
);