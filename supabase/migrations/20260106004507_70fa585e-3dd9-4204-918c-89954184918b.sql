-- Add new onboarding steps for workflow, monitoring, and KPIs
INSERT INTO etapes_onboarding (code, libelle, ordre) VALUES
  ('workflow_ia', 'Explorer les workflows IA', 7),
  ('monitoring_ia', 'Comprendre le monitoring IA', 8),
  ('kpis_ia', 'Consulter vos KPIs IA', 9),
  ('sandbox', 'Tester la sandbox', 10)
ON CONFLICT (code) DO NOTHING;

-- Update the ordre of existing steps to fit the new flow
UPDATE etapes_onboarding SET ordre = 6 WHERE code = 'decouverte_agents';
UPDATE etapes_onboarding SET ordre = 11 WHERE code = 'premier_test';
UPDATE etapes_onboarding SET ordre = 12 WHERE code = 'feedback';