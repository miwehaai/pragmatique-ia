-- Ajouter des contraintes d'unicité pour éviter les doublons
ALTER TABLE clients 
ADD CONSTRAINT clients_email_contact_unique UNIQUE (email_contact);

-- Pour le SIRET, on ne veut pas bloquer les valeurs NULL mais éviter les doublons non-null
CREATE UNIQUE INDEX clients_siret_unique 
ON clients (siret) 
WHERE siret IS NOT NULL AND siret != '';