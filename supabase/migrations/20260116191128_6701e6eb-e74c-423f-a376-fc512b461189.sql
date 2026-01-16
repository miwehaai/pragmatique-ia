-- Fix RLS policy for email_notification_queue - restrict to service role only
DROP POLICY IF EXISTS "Admins can manage email queue" ON public.email_notification_queue;

-- Only service role (edge functions) can access this table
CREATE POLICY "Service role only"
  ON public.email_notification_queue
  FOR ALL
  USING (auth.role() = 'service_role');