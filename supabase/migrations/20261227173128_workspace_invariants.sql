-- Preserve resource identity and enforce monotonic draft revisions, including direct API writes.
create function public.enforce_report_revision() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.id <> old.id or new.organization_id <> old.organization_id or new.created_by is distinct from old.created_by then raise exception 'immutable_report_identity'; end if;
  if new.version <> old.version + 1 then raise exception 'invalid_report_revision'; end if;
  return new;
end $$;
create trigger reports_revision_guard before update on public.reports for each row execute function public.enforce_report_revision();
revoke all on function public.enforce_report_revision() from public,anon,authenticated;

-- Installed by the platform as an event trigger; it is not an application RPC.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

create index memberships_user_status_idx on public.memberships(user_id,status);
create index reports_created_by_idx on public.reports(created_by);
create index jobs_created_by_idx on public.generation_jobs(created_by);
create index publications_organization_idx on public.publications(organization_id);
