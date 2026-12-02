DROP POLICY "signed-in users read flags" ON public.feature_flags;
CREATE POLICY "platform admins read flags" ON public.feature_flags
FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'support_admin'::public.app_role)
  OR public.has_role(auth.uid(), 'content_admin'::public.app_role)
);