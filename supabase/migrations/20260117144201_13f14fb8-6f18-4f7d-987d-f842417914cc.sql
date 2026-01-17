-- Ajouter les colonnes de remise à la table documents
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS remise_type text CHECK (remise_type IN ('percentage', 'amount')),
ADD COLUMN IF NOT EXISTS remise_valeur numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS montant_remise numeric DEFAULT 0;