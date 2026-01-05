-- Create notifications table for client portal
CREATE TABLE public.notifications_client (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  utilisateur_id UUID REFERENCES public.utilisateurs_client(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('document', 'ticket', 'agent', 'projet', 'general')),
  titre TEXT NOT NULL,
  message TEXT,
  lien TEXT,
  lu BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications_client ENABLE ROW LEVEL SECURITY;

-- Clients can view their notifications
CREATE POLICY "Clients can view their notifications"
ON public.notifications_client
FOR SELECT
USING (client_id = get_user_client_id());

-- Clients can update their notifications (mark as read)
CREATE POLICY "Clients can update their notifications"
ON public.notifications_client
FOR UPDATE
USING (client_id = get_user_client_id());

-- Admins can manage all notifications
CREATE POLICY "Admins can manage notifications"
ON public.notifications_client
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster queries
CREATE INDEX idx_notifications_client_id ON public.notifications_client(client_id);
CREATE INDEX idx_notifications_lu ON public.notifications_client(lu);
CREATE INDEX idx_notifications_created_at ON public.notifications_client(created_at DESC);

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications_client;