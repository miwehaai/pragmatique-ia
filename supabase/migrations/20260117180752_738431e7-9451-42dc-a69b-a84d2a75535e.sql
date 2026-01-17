-- Ajouter ElevenLabs comme fournisseur
INSERT INTO fournisseurs (nom, type, email, notes, actif)
VALUES ('ElevenLabs', 'abonnement', 'support@elevenlabs.io', 'API vocale IA - Speech-to-text et Text-to-speech', true)
ON CONFLICT DO NOTHING;

-- Ajouter ElevenLabs comme source automatique de charges
INSERT INTO charges_auto_sources (source_type, source_id, sync_enabled, config)
VALUES ('elevenlabs', 'usage', true, '{"description": "ElevenLabs - Utilisation API vocale", "pricing": {"starter": 5, "creator": 22, "pro": 99, "scale": 330}}')
ON CONFLICT DO NOTHING;