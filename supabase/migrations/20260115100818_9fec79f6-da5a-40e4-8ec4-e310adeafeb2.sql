-- Fix update_numerotation_updated_at with search_path
DROP FUNCTION IF EXISTS public.update_numerotation_updated_at() CASCADE;

CREATE OR REPLACE FUNCTION public.update_numerotation_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

-- Recreate the trigger that was dropped with CASCADE
CREATE TRIGGER update_numerotation_config_updated_at
  BEFORE UPDATE ON public.numerotation_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_numerotation_updated_at();