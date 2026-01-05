-- Supprimer les étapes en doublon (série majuscules)
DELETE FROM etapes_accompagnement 
WHERE code IN ('DEVIS', 'PAIEMENT', 'DIAGNOSTIC', 'AUDIT', 'ROADMAP', 
               'FORMATION', 'WORKFLOWS', 'AGENTS', 'LIVRAISON', 'SUIVI');

-- Supprimer les étapes redondantes
DELETE FROM etapes_accompagnement 
WHERE code IN ('accompagnement', 'optimisation');

-- Mettre à jour les ordres et descriptions
UPDATE etapes_accompagnement 
SET ordre = 1, 
    libelle = 'Cadrage',
    description = 'Définition du périmètre, des objectifs, du planning et des KPIs de succès'
WHERE code = 'cadrage';

UPDATE etapes_accompagnement 
SET ordre = 2,
    libelle = 'Diagnostic', 
    description = 'Analyse des besoins, des processus existants et identification des opportunités IA'
WHERE code = 'diagnostic';

UPDATE etapes_accompagnement 
SET ordre = 3,
    libelle = 'Conception',
    description = 'Design de l''architecture technique, choix des outils et modèles IA adaptés'
WHERE code = 'conception';

UPDATE etapes_accompagnement 
SET ordre = 4,
    libelle = 'Développement',
    description = 'Développement des agents IA, workflows et intégrations selon les spécifications'
WHERE code = 'developpement';

UPDATE etapes_accompagnement 
SET ordre = 5,
    libelle = 'Tests',
    description = 'Phase de tests en environnement sandbox, corrections et optimisations'
WHERE code = 'tests';

UPDATE etapes_accompagnement 
SET ordre = 6,
    libelle = 'Formation',
    description = 'Formation des utilisateurs finaux et des référents IA internes'
WHERE code = 'formation';

UPDATE etapes_accompagnement 
SET ordre = 7,
    libelle = 'Mise en production',
    description = 'Déploiement de la solution en environnement de production'
WHERE code = 'deploiement';

UPDATE etapes_accompagnement 
SET ordre = 8,
    libelle = 'Suivi',
    description = 'Monitoring des agents IA, maintenance préventive, support et améliorations continues'
WHERE code = 'suivi';