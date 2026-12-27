-- Independent ING-TUBO workspace. No customer data or accounts are seeded.
create table public.organizations (
  id uuid primary key default gen_random_uuid(), name text not null,
  created_at timestamptz not null default now()
);
create table public.memberships (
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('owner','editor','reviewer','reader')),
  status text not null default 'active' check (status in ('active','invited','suspended','removed')),
  primary key (organization_id,user_id)
);
create table public.reports (
  id uuid primary key, organization_id uuid not null references public.organizations(id),
  version integer not null check (version > 0), data jsonb not null,
  created_by uuid references auth.users(id), updated_at timestamptz not null default now(),
  check (data->>'id' = id::text), check ((data->>'version')::integer = version)
);
create index reports_organization_updated_idx on public.reports(organization_id,updated_at desc);
create table public.templates (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
  version integer not null check(version > 0), data jsonb not null,
  unique(organization_id,version)
);
create table public.publications (
  token uuid primary key, report_id uuid not null references public.reports(id),
  organization_id uuid not null references public.organizations(id), snapshot jsonb not null,
  active boolean not null default true, created_at timestamptz not null default now()
);
create unique index publication_active_report_idx on public.publications(report_id) where active;
create table public.generation_jobs (
  id uuid primary key, organization_id uuid not null references public.organizations(id),
  report_id uuid not null references public.reports(id), data jsonb not null,
  status text not null check(status in ('queued','running','completed','failed')),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index generation_one_active_idx on public.generation_jobs(report_id) where status in ('queued','running');
create index generation_claim_idx on public.generation_jobs(status,created_at);

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.reports enable row level security;
alter table public.templates enable row level security;
alter table public.publications enable row level security;
alter table public.generation_jobs enable row level security;

-- Membership lookup has no recursion and cannot be changed through the public app.
create policy membership_self on public.memberships for select to authenticated using (user_id = (select auth.uid()));
create policy organization_member on public.organizations for select to authenticated using (exists(select 1 from public.memberships m where m.organization_id = id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy report_read on public.reports for select to authenticated using (exists(select 1 from public.memberships m where m.organization_id = reports.organization_id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy report_create on public.reports for insert to authenticated with check (created_by = (select auth.uid()) and version = 1 and exists(select 1 from public.memberships m where m.organization_id = reports.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','editor','reviewer')));
create policy report_edit on public.reports for update to authenticated using (exists(select 1 from public.memberships m where m.organization_id = reports.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','editor','reviewer'))) with check (exists(select 1 from public.memberships m where m.organization_id = reports.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','editor','reviewer')));
create policy template_read on public.templates for select to authenticated using (exists(select 1 from public.memberships m where m.organization_id = templates.organization_id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy template_create on public.templates for insert to authenticated with check (exists(select 1 from public.memberships m where m.organization_id = templates.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','reviewer')));
create policy publication_read on public.publications for select to authenticated using (exists(select 1 from public.memberships m where m.organization_id = publications.organization_id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy publication_create on public.publications for insert to authenticated with check (exists(select 1 from public.memberships m join public.reports r on r.id = report_id and r.organization_id = m.organization_id where m.organization_id = publications.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','reviewer')));
create policy publication_edit on public.publications for update to authenticated using (exists(select 1 from public.memberships m where m.organization_id = publications.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','reviewer'))) with check (exists(select 1 from public.memberships m where m.organization_id = publications.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','reviewer')));
create policy job_read on public.generation_jobs for select to authenticated using (exists(select 1 from public.memberships m where m.organization_id = generation_jobs.organization_id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy job_create on public.generation_jobs for insert to authenticated with check (status = 'queued' and created_by = (select auth.uid()) and exists(select 1 from public.memberships m join public.reports r on r.id = report_id and r.organization_id = m.organization_id where m.organization_id = generation_jobs.organization_id and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner','editor','reviewer')));

grant select on public.organizations, public.memberships to authenticated;
grant select,insert,update on public.reports to authenticated;
grant select,insert on public.templates,public.generation_jobs to authenticated;
grant select,insert,update on public.publications to authenticated;
grant all on public.organizations,public.memberships,public.reports,public.templates,public.publications,public.generation_jobs to service_role;

create function public.save_report(report_id uuid,expected_version integer,next_data jsonb) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  if next_data->>'id' <> report_id::text or (next_data->>'version')::integer <> expected_version + 1 then raise exception 'invalid_revision'; end if;
  update public.reports set data=next_data,version=expected_version+1,updated_at=now() where id=report_id and version=expected_version returning data into result;
  if result is null then raise exception 'revision_conflict'; end if;
  return result;
end $$;

create function public.publish_report(report_id uuid,expected_version integer,next_data jsonb,snapshot_data jsonb,share_token uuid) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb; org uuid;
begin
  select r.organization_id into org from public.reports r join public.memberships m on m.organization_id=r.organization_id where r.id=report_id and m.user_id=auth.uid() and m.status='active' and m.role in ('owner','reviewer') for update of r;
  if org is null then raise exception 'forbidden'; end if;
  result := public.save_report(report_id,expected_version,next_data);
  -- The snapshot must be the current saved report, with private sources removed.
  snapshot_data := jsonb_set(result,'{attachments}',coalesce((select jsonb_agg(a) from jsonb_array_elements(result->'attachments') a where a->>'includeInPublication'='true'),'[]'::jsonb));
  update public.publications set active=false where publications.report_id=publish_report.report_id and token <> share_token;
  insert into public.publications(token,report_id,organization_id,snapshot,active) values(share_token,report_id,org,snapshot_data,true) on conflict(token) do update set snapshot=excluded.snapshot,active=true where publications.organization_id=org and publications.report_id=publish_report.report_id;
  return result;
end $$;

create function public.revoke_report_publication(report_id uuid,expected_version integer) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare current_data jsonb; result jsonb;
begin
  select r.data into current_data from public.reports r join public.memberships m on m.organization_id=r.organization_id where r.id=report_id and m.user_id=auth.uid() and m.status='active' and m.role in ('owner','reviewer') for update of r;
  if current_data is null then raise exception 'forbidden'; end if;
  result := public.save_report(report_id,expected_version,jsonb_set(jsonb_set(current_data,'{publication}','null'::jsonb),'{version}',to_jsonb(expected_version+1)));
  update public.publications set active=false where publications.report_id=revoke_report_publication.report_id;
  return result;
end $$;

create function public.claim_report_job() returns jsonb language plpgsql security invoker set search_path = '' as $$
declare selected public.generation_jobs;
begin
  select * into selected from public.generation_jobs where status='queued' or (status='running' and updated_at < now()-interval '5 minutes') order by created_at for update skip locked limit 1;
  if selected.id is null then return null; end if;
  update public.generation_jobs set status='running',updated_at=now(),data=jsonb_set(jsonb_set(data,'{status}','"running"'::jsonb),'{updatedAt}',to_jsonb(now()::text)) where id=selected.id returning * into selected;
  return jsonb_build_object('organization_id',selected.organization_id,'data',selected.data);
end $$;
revoke all on function public.save_report(uuid,integer,jsonb),public.publish_report(uuid,integer,jsonb,jsonb,uuid),public.revoke_report_publication(uuid,integer),public.claim_report_job() from public,anon,authenticated;
grant execute on function public.save_report(uuid,integer,jsonb) to authenticated,service_role;
grant execute on function public.publish_report(uuid,integer,jsonb,jsonb,uuid),public.revoke_report_publication(uuid,integer) to authenticated;
grant execute on function public.claim_report_job() to service_role;

-- Original files are immutable and private. App publication signs only explicitly included files.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('report-files','report-files',false,20971520,array['image/jpeg','image/png','image/webp','application/pdf','text/plain','text/csv']);
create policy report_file_read on storage.objects for select to authenticated using (bucket_id='report-files' and exists(select 1 from public.memberships m where m.organization_id::text=(storage.foldername(name))[1] and m.user_id=(select auth.uid()) and m.status='active'));
create policy report_file_create on storage.objects for insert to authenticated with check (bucket_id='report-files' and exists(select 1 from public.memberships m join public.reports r on r.organization_id=m.organization_id and r.id::text=(storage.foldername(name))[3] where m.organization_id::text=(storage.foldername(name))[1] and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('owner','editor','reviewer')));
