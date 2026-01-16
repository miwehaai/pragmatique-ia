-- Add aides_subventions block to existing quote templates
UPDATE modeles_pdf
SET blocs = blocs || jsonb_build_array(
  jsonb_build_object(
    'id', 'aides_subventions',
    'type', 'aides_subventions',
    'label', 'Aides & Subventions',
    'order', 6,
    'visible', true,
    'locked', false,
    'customContent', ''
  )
)
WHERE type_document = 'quote' 
AND NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements(blocs) AS elem 
  WHERE elem->>'type' = 'aides_subventions'
);