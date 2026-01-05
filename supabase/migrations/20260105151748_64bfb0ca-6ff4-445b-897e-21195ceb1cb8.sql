-- Function to create a notification for a client
CREATE OR REPLACE FUNCTION public.create_client_notification(
  p_client_id UUID,
  p_type TEXT,
  p_titre TEXT,
  p_message TEXT DEFAULT NULL,
  p_lien TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO notifications_client (client_id, type, titre, message, lien)
  VALUES (p_client_id, p_type, p_titre, p_message, p_lien);
END;
$$;

-- Trigger function for document validation
CREATE OR REPLACE FUNCTION public.notify_on_document_validated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only trigger when statut changes to 'valide'
  IF NEW.statut = 'valide' AND (OLD.statut IS NULL OR OLD.statut != 'valide') THEN
    PERFORM create_client_notification(
      NEW.client_id,
      'document',
      'Document validé : ' || NEW.titre_affiche,
      'Votre document a été validé et est maintenant disponible.',
      '/portail/documents'
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger for documents
CREATE TRIGGER trigger_document_validated
AFTER INSERT OR UPDATE ON public.documents
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_document_validated();

-- Trigger function for ticket updates
CREATE OR REPLACE FUNCTION public.notify_on_ticket_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_message TEXT;
BEGIN
  -- Only notify on status change
  IF OLD.statut IS DISTINCT FROM NEW.statut THEN
    CASE NEW.statut
      WHEN 'en_cours' THEN v_message := 'Votre ticket est maintenant en cours de traitement.';
      WHEN 'en_attente_client' THEN v_message := 'Une réponse vous a été envoyée, merci de vérifier votre ticket.';
      WHEN 'resolu' THEN v_message := 'Votre ticket a été résolu.';
      ELSE v_message := 'Le statut de votre ticket a été mis à jour.';
    END CASE;
    
    PERFORM create_client_notification(
      NEW.client_id,
      'ticket',
      'Ticket mis à jour : ' || NEW.titre,
      v_message,
      '/portail/support'
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger for tickets
CREATE TRIGGER trigger_ticket_updated
AFTER UPDATE ON public.tickets_support
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_ticket_updated();

-- Trigger function for agent IA activation
CREATE OR REPLACE FUNCTION public.notify_on_agent_activated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_id UUID;
BEGIN
  -- Only trigger when agent becomes active
  IF NEW.actif = true AND (OLD.actif IS NULL OR OLD.actif = false) THEN
    -- Get client_id from projet
    SELECT client_id INTO v_client_id
    FROM projets
    WHERE id = NEW.projet_id;
    
    IF v_client_id IS NOT NULL THEN
      PERFORM create_client_notification(
        v_client_id,
        'agent',
        'Agent IA activé : ' || NEW.nom_agent,
        'Votre agent IA est maintenant opérationnel et prêt à être utilisé.',
        '/portail/agents'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger for agents_ia
CREATE TRIGGER trigger_agent_activated
AFTER INSERT OR UPDATE ON public.agents_ia
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_agent_activated();

-- Trigger function for new project
CREATE OR REPLACE FUNCTION public.notify_on_project_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM create_client_notification(
    NEW.client_id,
    'projet',
    'Nouveau projet créé : ' || NEW.nom_projet,
    'Un nouveau projet a été ajouté à votre espace.',
    '/portail/projets'
  );
  RETURN NEW;
END;
$$;

-- Trigger for new projects
CREATE TRIGGER trigger_project_created
AFTER INSERT ON public.projets
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_project_created();