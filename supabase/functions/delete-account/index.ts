import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return json(401, { error: "Sign in to continue." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json(503, { error: "Account deletion is temporarily unavailable." });

  const callerClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(token);
  if (callerError || !callerData.user) return json(401, { error: "Your session is no longer valid. Please sign in again." });
  const callerId = callerData.user.id;

  let payload: { user_id?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw.length > 2048) return json(413, { error: "Request too large." });
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return json(400, { error: "Invalid request." });
  }
  const targetId = typeof payload.user_id === "string" ? payload.user_id : callerId;
  const isSelf = targetId === callerId;

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  if (!isSelf) {
    const { data: canManage, error: permissionError } = await callerClient.rpc("has_admin_permission", { _permission: "manage_members" });
    if (permissionError || canManage !== true) return json(403, { error: "You do not have permission to delete member accounts." });
  }

  const { data: target, error: targetError } = await admin.auth.admin.getUserById(targetId);
  if (targetError || !target.user) return json(404, { error: "The account could not be found." });

  const { data: targetAdmin, error: adminLookupError } = await admin.from("admin_users")
    .select("user_id,is_super_admin").eq("user_id", targetId).maybeSingle();
  if (adminLookupError) return json(500, { error: "Could not verify administrator protection." });
  if (targetAdmin) {
    const { data: isSuper, error: superError } = await callerClient.rpc("is_super_admin");
    if (superError) return json(500, { error: "Could not verify administrator protection." });
    if (!isSelf && isSuper !== true) return json(403, { error: "Only a Super Admin can delete another administrator account." });
    const { count, error: countError } = await admin.from("admin_users")
      .select("user_id", { count: "exact", head: true }).eq("is_super_admin", true);
    if (countError) return json(500, { error: "Could not verify Super Admin protection." });
    if (targetAdmin.is_super_admin && (count ?? 0) <= 1) {
      return json(409, { error: "The last Super Admin account cannot be deleted. Assign another Super Admin first." });
    }
    if (isSelf && !targetAdmin.is_super_admin && (count ?? 0) < 1) {
      return json(409, { error: "Assign a Super Admin before deleting this administrator account." });
    }
  }

  const { data: profile } = await admin.from("profiles").select("full_name,account_type").eq("id", targetId).maybeSingle();
  if (!isSelf) {
    const { error: auditError } = await admin.from("admin_audit_logs").insert({
      admin_id: callerId, action: "member_account_deletion_requested", target_type: "account",
      target_id: targetId, metadata: { account_type: profile?.account_type ?? null, self_deletion: false },
    });
    if (auditError) return json(500, { error: "Could not record the administrator action. No account was deleted." });
  }

  // Remove only Storage objects owned by the target account before deleting Auth.
  const { data: objects, error: objectsError } = await admin.schema("storage").from("objects")
    .select("bucket_id,name").eq("owner_id", targetId).limit(5000);
  if (objectsError) return json(500, { error: "Could not safely prepare this account's stored files for deletion." });
  const byBucket = new Map<string, string[]>();
  for (const object of objects ?? []) {
    if (!byBucket.has(object.bucket_id)) byBucket.set(object.bucket_id, []);
    byBucket.get(object.bucket_id)!.push(object.name);
  }
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) return json(500, { error: "Some account files could not be removed. The account has not been deleted; please contact support." });
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(targetId);
  if (deleteError) {
    console.error("Account deletion failed", { code: deleteError.code ?? "unknown" });
    return json(500, { error: "The account could not be deleted. Please try again or contact support." });
  }

  return json(200, { success: true, message: isSelf ? "Your account has been deleted." : "The member account has been deleted." });
});
