DROP POLICY "Visitors read awarded badges" ON public.user_badges;
DROP POLICY "Users read awarded badges" ON public.user_badges;
REVOKE SELECT ON public.user_badges FROM anon;
CREATE POLICY "Users read own badges, admins all" ON public.user_badges FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));