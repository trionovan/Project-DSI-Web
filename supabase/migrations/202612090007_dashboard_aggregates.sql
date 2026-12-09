create or replace view public.dashboard_project_status_counts
with (security_invoker = true)
as
select status, count(*)::bigint as total
from public.projects
group by status;

create or replace view public.dashboard_invoice_status_counts
with (security_invoker = true)
as
select status, count(*)::bigint as total
from public.invoices
group by status;

create or replace view public.dashboard_support_status_priority_counts
with (security_invoker = true)
as
select status, priority, count(*)::bigint as total
from public.support_tickets
group by status, priority;

create or replace view public.dashboard_consultation_daily_counts
with (security_invoker = true)
as
select created_at::date as activity_date, count(*)::bigint as total
from public.consultation_requests
where created_at >= current_date - interval '29 days'
group by created_at::date;

grant select on public.dashboard_project_status_counts to authenticated;
grant select on public.dashboard_invoice_status_counts to authenticated;
grant select on public.dashboard_support_status_priority_counts to authenticated;
grant select on public.dashboard_consultation_daily_counts to authenticated;
