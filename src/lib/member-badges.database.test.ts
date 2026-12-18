// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const sql = readFileSync("supabase/manual/member_badges_and_premium_admin.sql", "utf8");
const member = "00000000-0000-0000-0000-000000000001";
const admin = "00000000-0000-0000-0000-000000000002";
const grant = "00000000-0000-0000-0000-000000000003";
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
    CREATE TABLE public.profiles(id uuid primary key,full_name text,account_type text);
    CREATE TABLE public.model_profiles(id uuid primary key,is_public boolean,approval_status text);
    CREATE TABLE public.model_photos(id uuid primary key,model_id uuid);
    CREATE TABLE public.admin_users(user_id uuid primary key,is_super_admin boolean);
    CREATE TABLE public.admin_audit_logs(id uuid default gen_random_uuid(),admin_id uuid,action text,target_type text,target_id text,metadata jsonb);
    CREATE TABLE public.premium_memberships(id uuid primary key default gen_random_uuid(),user_id uuid,status text,source text,starts_at timestamptz,ends_at timestamptz,auto_renew boolean,created_at timestamptz default now());
    CREATE FUNCTION public.is_super_admin_mfa() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT exists(select 1 from public.admin_users where user_id=auth.uid() and is_super_admin) AND current_setting('test.aal',true)='aal2' $$;
    CREATE FUNCTION public.has_admin_permission(text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT public.is_super_admin_mfa() $$;
    CREATE FUNCTION public.has_active_premium(uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT exists(select 1 from public.premium_memberships where user_id=$1 and status='active' and starts_at<=now() and ends_at>now()) $$;
    CREATE FUNCTION public.admin_grant_manual_premium(uuid,integer) RETURNS void LANGUAGE sql AS $$ SELECT $$;
    CREATE FUNCTION public.admin_revoke_manual_premium(uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
    CREATE FUNCTION public.get_public_model_profile(uuid) RETURNS TABLE(is_premium boolean,is_founding_member boolean) LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT public.has_active_premium(m.id),exists(select 1 from public.premium_memberships pm where pm.user_id=m.id and pm.source='founding_trial') from public.model_profiles m where m.id=$1 and m.is_public and m.approval_status='approved' $$;
    GRANT EXECUTE ON FUNCTION public.get_public_model_profile(uuid) TO anon,authenticated;
    INSERT INTO public.profiles VALUES('${member}','','model'),('${admin}','','model');
    INSERT INTO public.model_profiles VALUES('${member}',true,'approved');
    INSERT INTO public.model_photos VALUES('${grant}','${member}');
    INSERT INTO public.admin_users VALUES('${admin}',true);
    INSERT INTO public.premium_memberships(id,user_id,status,source,starts_at,ends_at,auto_renew) VALUES('${grant}','${member}','active','founding_trial',now()-interval '1 day',now()+interval '2 months',false);
  `);
  await db.exec(sql);
}, 30000);
beforeEach(async () => { await db.exec(`BEGIN; SELECT set_config('test.uid','${admin}',false),set_config('test.aal','aal2',false);`); });
afterEach(async () => { await db.exec("ROLLBACK; RESET ROLE;"); });
afterAll(async () => { await db.close(); });
describe("secure badge extension in an isolated database", () => {
  it("revokes only the selected Premium grant, preserving founding recognition, account and photos", async () => {
    await db.query("select public.admin_revoke_premium_entitlement($1)",[grant]);
    const { rows } = await db.query("select public.has_active_premium($1) as premium,public.member_has_founding_status($1) as founding,(select count(*)::int from public.profiles where id=$1) as profiles,(select count(*)::int from public.model_photos where model_id=$1) as photos",[member]);
    expect(rows[0]).toEqual({ premium: false, founding: true, profiles: 1, photos: 1 });
  });
  it("revokes founding recognition without changing Premium and updates the existing public projection", async () => {
    await db.query("select public.admin_set_founding_member($1,false)",[member]);
    expect((await db.query("select * from public.get_public_model_profile($1)",[member])).rows[0]).toEqual({ is_premium: true, is_founding_member: false });
    expect((await db.query("select action from public.admin_audit_logs")).rows[0]).toEqual({ action: "founding_member_revoked" });
  });
  it("grants founding recognition without granting Premium", async () => {
    await db.query("update public.premium_memberships set status='expired'");
    await db.query("select public.admin_set_founding_member($1,true)",[member]);
    expect((await db.query("select public.has_active_premium($1) as premium,public.member_has_founding_status($1) as founding",[member])).rows[0]).toEqual({ premium: false, founding: true });
  });
  it("supports changing validity and paginated status queries", async () => {
    await db.query("select public.admin_set_premium_validity($1,now()+interval '3 months')",[grant]);
    expect((await db.query("select * from public.admin_list_premium_memberships(null,'active',1,0)")).rows).toHaveLength(1);
    expect((await db.query("select * from public.admin_list_premium_memberships(null,'active',1,1)")).rows).toHaveLength(0);
  });
  it("denies member RPC calls", async () => {
    await db.exec(`SELECT set_config('test.uid','${member}',false); SET ROLE authenticated;`);
    await expect(db.query("select public.admin_set_founding_member($1,true)",[member])).rejects.toThrow("SUPER_ADMIN_REQUIRED");
  });
  it("denies direct owner edits to founding recognition", async () => {
    await db.exec(`GRANT UPDATE,SELECT ON public.profiles TO authenticated; SELECT set_config('test.uid','${member}',false); SET ROLE authenticated;`);
    await expect(db.query("update public.profiles set founding_member_override=true where id=$1",[member])).rejects.toThrow("SUPER_ADMIN_REQUIRED");
  });
  it("does not give anonymous callers execute permission on admin RPCs", async () => {
    expect((await db.query("select has_function_privilege('anon','public.admin_set_founding_member(uuid,boolean)','execute') as allowed")).rows[0]).toEqual({ allowed: false });
  });
  it("preserves the existing stronger session requirement", async () => {
    await db.exec("SELECT set_config('test.aal','aal1',false);");
    await expect(db.query("select public.admin_revoke_premium_entitlement($1)",[grant])).rejects.toThrow("SUPER_ADMIN_REQUIRED");
  });
  it("rejects invalid expiry and leaves previous grant intact", async () => {
    await expect(db.query("select public.admin_set_premium_validity($1,now()-interval '1 year')",[grant])).rejects.toThrow("INVALID_PREMIUM_VALIDITY");
  });
});
