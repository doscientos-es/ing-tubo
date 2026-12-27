import { readFile } from 'node:fs/promises'

import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const db = new PGlite()
const orgA = 'a0889aef-2a7b-48ba-b011-3bffb491b989'
const orgB = 'b0889aef-2a7b-48ba-b011-3bffb491b989'
const editor = '10000000-0000-4000-8000-000000000001'
const reviewer = '10000000-0000-4000-8000-000000000002'
const reader = '10000000-0000-4000-8000-000000000003'
const reportId = '20000000-0000-4000-8000-000000000001'
async function asUser(user: string) {
  await db.exec(
    `reset role; set role authenticated; select set_config('request.jwt.claim.sub','${user}',false);`,
  )
}
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated,anon,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid,name text,bucket_id text); alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
    grant usage on schema storage to authenticated; grant select,insert on storage.objects to authenticated;`)
  await db.exec(await readFile('supabase/migrations/20261227171135_report_workspace.sql', 'utf8'))
  await db.exec(
    await readFile('supabase/migrations/20261227173128_workspace_invariants.sql', 'utf8'),
  )
  await db.exec(await readFile('supabase/migrations/20261227180634_report_deliveries.sql', 'utf8'))
  await db.exec(`insert into auth.users values('${editor}'),('${reviewer}'),('${reader}');
    insert into organizations(id,name) values('${orgA}','A'),('${orgB}','B');
    insert into memberships values('${orgA}','${editor}','editor','active'),('${orgA}','${reviewer}','reviewer','active'),('${orgA}','${reader}','reader','active');
    insert into reports values('${reportId}','${orgA}',1,'{"id":"${reportId}","version":1,"details":{"title":"A"},"attachments":[]}',null,now()),('20000000-0000-4000-8000-000000000002','${orgB}',1,'{"id":"20000000-0000-4000-8000-000000000002","version":1}',null,now());`)
}, 30000)
afterAll(() => db.close())
describe.sequential('Postgres policies and atomic operations (PGlite)', () => {
  it('isolates rows across organizations', async () => {
    await asUser(editor)
    const result = await db.query('select id from reports')
    expect(result.rows).toHaveLength(1)
    const members = await db.query('select user_id from memberships')
    expect(members.rows).toHaveLength(1)
  })
  it('allows one revision and rejects a stale second write', async () => {
    await asUser(editor)
    const payload = JSON.stringify({
      id: reportId,
      version: 2,
      details: { title: 'Updated' },
      attachments: [],
    })
    await db.query('select save_report($1,1,$2::jsonb)', [reportId, payload])
    await expect(
      db.query('select save_report($1,1,$2::jsonb)', [reportId, payload]),
    ).rejects.toThrow('revision_conflict')
  })
  it('denies draft mutation to a read-only member', async () => {
    await asUser(reader)
    const result = await db.query('update reports set updated_at=now() returning id')
    expect(result.rows).toHaveLength(0)
  })
  it('denies publication to an editor', async () => {
    await asUser(editor)
    await expect(
      db.query('select publish_report($1,2,$2::jsonb,$2::jsonb,$3)', [
        reportId,
        JSON.stringify({ id: reportId, version: 3 }),
        '30000000-0000-4000-8000-000000000001',
      ]),
    ).rejects.toThrow('forbidden')
  })
  it('publishes atomically using stored content and excludes private attachments', async () => {
    await asUser(reviewer)
    const payload = JSON.stringify({
      id: reportId,
      version: 3,
      details: { title: 'Published' },
      attachments: [
        { includeInPublication: true, name: 'public' },
        { includeInPublication: false, name: 'internal' },
      ],
    })
    await db.query('select publish_report($1,2,$2::jsonb,$3::jsonb,$4)', [
      reportId,
      payload,
      '{}',
      '30000000-0000-4000-8000-000000000001',
    ])
    const result = await db.query<{ snapshot: { attachments: { name: string }[] } }>(
      'select snapshot from publications',
    )
    expect(result.rows[0]?.snapshot.attachments).toEqual([
      { includeInPublication: true, name: 'public' },
    ])
  })
  it('revokes the published link and never exposes publications to anon', async () => {
    await asUser(reviewer)
    await db.query('select revoke_report_publication($1,3)', [reportId])
    const result = await db.query('select token from publications where active')
    expect(result.rows).toEqual([])
    await db.exec('reset role; set role anon')
    await expect(db.query('select * from publications')).rejects.toThrow()
    await expect(db.query('select claim_report_job()')).rejects.toThrow()
  })
  it('limits email history to publishers and denies direct email inserts', async () => {
    await db.exec(
      `reset role; insert into report_deliveries(id,organization_id,report_id,publication_token,payload,status) values('40000000-0000-4000-8000-000000000001','${orgA}','${reportId}','30000000-0000-4000-8000-000000000001','{}','sent')`,
    )
    await asUser(reviewer)
    expect((await db.query('select id from report_deliveries')).rows).toHaveLength(1)
    await asUser(reader)
    expect((await db.query('select id from report_deliveries')).rows).toHaveLength(0)
    await expect(
      db.query('insert into report_deliveries select * from report_deliveries'),
    ).rejects.toThrow()
  })
})
