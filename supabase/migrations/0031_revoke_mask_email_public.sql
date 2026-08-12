-- =====================================================================
-- 0031: hygiene — mask_email_address is an internal helper only.
-- get_nim_registration_info (SECURITY DEFINER) can still call it; the
-- helper itself must not be executable by anon/authenticated.
-- =====================================================================

revoke execute on function public.mask_email_address(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
