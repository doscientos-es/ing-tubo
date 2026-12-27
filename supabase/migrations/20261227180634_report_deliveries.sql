create table public.report_deliveries (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  report_id uuid not null references public.reports(id) on delete cascade,
  publication_token uuid not null references public.publications(token) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  payload jsonb not null,
  status text not null check(status in ('queued','sent','failed','unknown')),
  provider_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.report_deliveries enable row level security;
create policy delivery_read on public.report_deliveries for select to authenticated using (
  exists(select 1 from public.memberships m where m.organization_id = report_deliveries.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','reviewer'))
);
grant select on public.report_deliveries to authenticated;
grant all on public.report_deliveries to service_role;
create index deliveries_organization_created_idx on public.report_deliveries(organization_id,created_at desc);
create index deliveries_report_idx on public.report_deliveries(report_id);
create index deliveries_publication_idx on public.report_deliveries(publication_token);
create index deliveries_created_by_idx on public.report_deliveries(created_by);
