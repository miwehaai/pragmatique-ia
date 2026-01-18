-- Create audit log table for agents and teams
CREATE TABLE public.entity_audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('agent', 'crew')),
  entity_id UUID NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'restore')),
  changed_fields JSONB,
  previous_values JSONB,
  new_values JSONB,
  full_snapshot JSONB,
  performed_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notes TEXT
);

-- Create index for efficient querying
CREATE INDEX idx_entity_audit_logs_entity ON public.entity_audit_logs(entity_type, entity_id);
CREATE INDEX idx_entity_audit_logs_created_at ON public.entity_audit_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.entity_audit_logs ENABLE ROW LEVEL SECURITY;

-- Admin can do everything
CREATE POLICY "Admins can manage audit logs"
ON public.entity_audit_logs
FOR ALL
USING (true)
WITH CHECK (true);

-- Create function to automatically log changes on agents table
CREATE OR REPLACE FUNCTION public.log_agent_changes()
RETURNS TRIGGER AS $$
DECLARE
  changed JSONB := '{}';
  old_vals JSONB := '{}';
  new_vals JSONB := '{}';
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, new_values, full_snapshot)
    VALUES ('agent', NEW.id, 'create', to_jsonb(NEW), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Compare fields and build changed fields object
    IF OLD.nom IS DISTINCT FROM NEW.nom THEN
      changed := changed || jsonb_build_object('nom', true);
      old_vals := old_vals || jsonb_build_object('nom', OLD.nom);
      new_vals := new_vals || jsonb_build_object('nom', NEW.nom);
    END IF;
    IF OLD.description IS DISTINCT FROM NEW.description THEN
      changed := changed || jsonb_build_object('description', true);
      old_vals := old_vals || jsonb_build_object('description', OLD.description);
      new_vals := new_vals || jsonb_build_object('description', NEW.description);
    END IF;
    IF OLD.categorie IS DISTINCT FROM NEW.categorie THEN
      changed := changed || jsonb_build_object('categorie', true);
      old_vals := old_vals || jsonb_build_object('categorie', OLD.categorie);
      new_vals := new_vals || jsonb_build_object('categorie', NEW.categorie);
    END IF;
    IF OLD.actif IS DISTINCT FROM NEW.actif THEN
      changed := changed || jsonb_build_object('actif', true);
      old_vals := old_vals || jsonb_build_object('actif', OLD.actif);
      new_vals := new_vals || jsonb_build_object('actif', NEW.actif);
    END IF;
    IF OLD.usage_type IS DISTINCT FROM NEW.usage_type THEN
      changed := changed || jsonb_build_object('usage_type', true);
      old_vals := old_vals || jsonb_build_object('usage_type', OLD.usage_type);
      new_vals := new_vals || jsonb_build_object('usage_type', NEW.usage_type);
    END IF;
    IF OLD.instructions IS DISTINCT FROM NEW.instructions THEN
      changed := changed || jsonb_build_object('instructions', true);
      old_vals := old_vals || jsonb_build_object('instructions', OLD.instructions);
      new_vals := new_vals || jsonb_build_object('instructions', NEW.instructions);
    END IF;
    IF OLD.mission IS DISTINCT FROM NEW.mission THEN
      changed := changed || jsonb_build_object('mission', true);
      old_vals := old_vals || jsonb_build_object('mission', OLD.mission);
      new_vals := new_vals || jsonb_build_object('mission', NEW.mission);
    END IF;
    
    -- Only log if something actually changed
    IF changed != '{}' THEN
      INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, changed_fields, previous_values, new_values, full_snapshot)
      VALUES ('agent', NEW.id, 'update', changed, old_vals, new_vals, to_jsonb(NEW));
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, previous_values, full_snapshot)
    VALUES ('agent', OLD.id, 'delete', to_jsonb(OLD), to_jsonb(OLD));
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create function to automatically log changes on crews table
CREATE OR REPLACE FUNCTION public.log_crew_changes()
RETURNS TRIGGER AS $$
DECLARE
  changed JSONB := '{}';
  old_vals JSONB := '{}';
  new_vals JSONB := '{}';
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, new_values, full_snapshot)
    VALUES ('crew', NEW.id, 'create', to_jsonb(NEW), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.nom IS DISTINCT FROM NEW.nom THEN
      changed := changed || jsonb_build_object('nom', true);
      old_vals := old_vals || jsonb_build_object('nom', OLD.nom);
      new_vals := new_vals || jsonb_build_object('nom', NEW.nom);
    END IF;
    IF OLD.description IS DISTINCT FROM NEW.description THEN
      changed := changed || jsonb_build_object('description', true);
      old_vals := old_vals || jsonb_build_object('description', OLD.description);
      new_vals := new_vals || jsonb_build_object('description', NEW.description);
    END IF;
    IF OLD.actif IS DISTINCT FROM NEW.actif THEN
      changed := changed || jsonb_build_object('actif', true);
      old_vals := old_vals || jsonb_build_object('actif', OLD.actif);
      new_vals := new_vals || jsonb_build_object('actif', NEW.actif);
    END IF;
    IF OLD.usage_type IS DISTINCT FROM NEW.usage_type THEN
      changed := changed || jsonb_build_object('usage_type', true);
      old_vals := old_vals || jsonb_build_object('usage_type', OLD.usage_type);
      new_vals := new_vals || jsonb_build_object('usage_type', NEW.usage_type);
    END IF;
    IF OLD.process IS DISTINCT FROM NEW.process THEN
      changed := changed || jsonb_build_object('process', true);
      old_vals := old_vals || jsonb_build_object('process', OLD.process);
      new_vals := new_vals || jsonb_build_object('process', NEW.process);
    END IF;
    
    IF changed != '{}' THEN
      INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, changed_fields, previous_values, new_values, full_snapshot)
      VALUES ('crew', NEW.id, 'update', changed, old_vals, new_vals, to_jsonb(NEW));
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.entity_audit_logs (entity_type, entity_id, action, previous_values, full_snapshot)
    VALUES ('crew', OLD.id, 'delete', to_jsonb(OLD), to_jsonb(OLD));
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create triggers
CREATE TRIGGER audit_agents_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.log_agent_changes();

CREATE TRIGGER audit_crews_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.crews
  FOR EACH ROW EXECUTE FUNCTION public.log_crew_changes();