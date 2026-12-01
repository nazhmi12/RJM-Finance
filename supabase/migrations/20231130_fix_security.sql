ALTER FUNCTION public.current_company_id() SECURITY INVOKER;
ALTER FUNCTION public.current_user_role() SECURITY INVOKER;
ALTER FUNCTION public.handle_new_user() SECURITY INVOKER;
ALTER FUNCTION public.record_receivable_payment(p_receivable_id uuid, p_amount numeric, p_payment_date date, p_payment_method text) SECURITY INVOKER;

REVOKE EXECUTE ON FUNCTION public.current_company_id() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_receivable_payment(p_receivable_id uuid, p_amount numeric, p_payment_date date, p_payment_method text) FROM anon, authenticated;
