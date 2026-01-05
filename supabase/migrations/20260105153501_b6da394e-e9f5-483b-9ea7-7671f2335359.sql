-- Update function to also notify on step start
CREATE OR REPLACE FUNCTION public.notify_on_step_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_client_id UUID;
  v_etape_libelle TEXT;
  v_projet_nom TEXT;
BEGIN
  -- Get client_id and project name from projet
  SELECT p.client_id, p.nom_projet INTO v_client_id, v_projet_nom
  FROM projets p
  WHERE p.id = NEW.projet_id;
  
  -- Get step name
  SELECT libelle INTO v_etape_libelle
  FROM etapes_accompagnement
  WHERE id = NEW.etape_id;
  
  IF v_client_id IS NOT NULL AND v_etape_libelle IS NOT NULL THEN
    -- Notify when step starts (en_cours)
    IF NEW.statut = 'en_cours' AND (OLD.statut IS NULL OR OLD.statut != 'en_cours') THEN
      PERFORM create_client_notification(
        v_client_id,
        'projet',
        'Nouvelle étape démarrée : ' || v_etape_libelle,
        'L''étape "' || v_etape_libelle || '" du projet "' || v_projet_nom || '" vient de démarrer.',
        '/portail'
      );
    END IF;
    
    -- Notify when step is completed (terminee)
    IF NEW.statut = 'terminee' AND (OLD.statut IS NULL OR OLD.statut != 'terminee') THEN
      PERFORM create_client_notification(
        v_client_id,
        'projet',
        'Étape terminée : ' || v_etape_libelle,
        'L''étape "' || v_etape_libelle || '" du projet "' || v_projet_nom || '" est maintenant terminée.',
        '/portail'
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;