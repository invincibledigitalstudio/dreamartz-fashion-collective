import { AdminPremiumDirectory } from "@/components/site/AdminPremiumDirectory";
import { AdminPremiumPaymentReview } from "@/components/site/AdminPremiumPaymentReview";
import { MemberBadges } from "@/components/site/MemberBadges";
import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const ADMIN_PERMISSIONS = [
  ["access_admin", "Open the admin dashboard"],
  ["approve_models", "Approve model profiles"],
  ["review_chats", "Review platform chat history"],
  ["view_private_contacts", "View private model contacts"],
  ["manage_members", "Manage members and Premium access"],
  ["manage_castings", "Manage castings and applications"],
  ["manage_enquiries", "Manage support enquiries"],
  ["moderate_content", "Moderate reports, comments and member media"],
  ["view_audit_logs", "View audit and deletion history"],
] as const;

type AdminTab = "premium" | "members" | "deletions" | "contacts" | "chats" | "audit" | "enquiries" | "reports" | "media" | "editorial" | "castings" | "admins";
type Member = {
  user_id: string; email: string; full_name: string; account_type: string | null; model_approval_status: string | null;
  premium_active: boolean; premium_status: string | null; premium_source: string | null; premium_ends_at: string | null;
};
type ModelContactRow = {
  model_id: string; full_name: string; account_type: string; city: string | null; state: string | null;
  country: string; approval_status: string; is_public: boolean;
};
type PrivateContact = { model_id: string; contact_phone: string | null; whatsapp_number: string | null };
type ModelConversation = { model_id: string; other_user_id: string; model_name: string; other_name: string; message_count: number; last_message: string; last_message_at: string };
type ChatMessage = {
  id: string; sender_id: string; recipient_id: string; sender_name_snapshot: string;
  recipient_name_snapshot: string; body: string; created_at: string; read_at: string | null;
};
type AuditRow = { id: string; admin_id: string | null; action: string; target_type: string | null; target_id: string | null; metadata: Record<string, unknown>; created_at: string };
type DeletedRow = { id: string; user_id: string; full_name_snapshot: string | null; account_type_snapshot: string | null; deleted_at: string };
type AdminRow = { user_id: string; email: string; permissions: string[]; is_super_admin: boolean; created_at: string };
type Candidate = { user_id: string; email: string; full_name: string | null; account_type: string | null; city: string | null; state: string | null; country: string | null; is_admin: boolean; is_super_admin: boolean };
type Enquiry = { id: string; name: string; email: string; topic: string; message: string; status: string; created_at: string; resolved_at: string | null };
type ContentReport = { id: string; reporter_id: string; target_user_id: string; target_name: string | null; reason: string; details: string; status: string; created_at: string; reviewed_at: string | null; admin_note: string | null };
type MediaReview = { id: string; owner_id: string; owner_name: string; account_type: string; media_scope: string; media_type: string; bucket_id: string; storage_path: string; subject_id: string | null; caption: string; mime_type: string; file_size_bytes: number; guardian_consent: boolean; moderation_status: string; created_at: string; preview_url: string | null };
type CastingRow = { id: string; title: string; description: string; requirements: string; city: string | null; state: string | null; country: string; shoot_dates: string | null; compensation: string | null; application_deadline: string; status: string; created_at: string };
type CastingApplication = { id: string; casting_id: string; applicant_id: string; applicant_name: string; applicant_email: string; cover_note: string; status: string; created_at: string };

const dateLabel = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export const Route = createFileRoute("/_authenticated/admin-tools")({
  validateSearch: (search: Record<string, unknown>): { tab: AdminTab } => ({
    tab: ["premium", "members", "deletions", "contacts", "chats", "audit", "enquiries", "reports", "media", "editorial", "castings", "admins"].includes(String(search["tab"])) ? search["tab"] as AdminTab : "members",
  }),
  head: () => ({ meta: [{ title: "Admin Tools — DreamArtz" }, { name: "robots", content: "noindex, nofollow" }, { name: "description", content: "DreamArtz member management tools." }, { property: "og:title", content: "Admin Tools — DreamArtz" }, { property: "og:description", content: "DreamArtz member management tools." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AdminToolsPage,
});

function AdminToolsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: Route.fullPath });
  const { tab } = Route.useSearch();
  const [memberSearch, setMemberSearch] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState("");
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [candidateResults, setCandidateResults] = useState<Candidate[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(["access_admin"]);
  const [premiumMonths, setPremiumMonths] = useState("2");
  const [castingId, setCastingId] = useState<string | null>(null);
  const [selectedCastingId, setSelectedCastingId] = useState<string | null>(null);
  const [castingForm, setCastingForm] = useState({ title: "", description: "", requirements: "", city: "", state: "", country: "India", shoot_dates: "", compensation: "", application_deadline: "", status: "draft" });

  const permissions = useQuery({
    queryKey: ["admin-tools-permissions"],
    queryFn: async () => {
      const keys = ["access_admin", "manage_members", "view_private_contacts", "review_chats", "view_audit_logs", "manage_enquiries", "moderate_content", "manage_castings"] as const;
      const checks = await Promise.all(keys.map(async (permission) => {
        const { data, error } = await db.rpc("has_admin_permission", { _permission: permission });
        if (error) throw error;
        return [permission, data === true] as const;
      }));
      let { data: superAdmin, error } = await db.rpc("is_super_admin");
      if (error?.code === "PGRST202" || error?.code === "42883") {
        const fallback = await db.rpc("is_super_admin_mfa");
        superAdmin = fallback.data; error = fallback.error;
      }
      if (error) throw error;
      return { ...Object.fromEntries(checks), superAdmin: superAdmin === true } as Record<string, boolean>;
    },
    retry: false,
  });

  const members = useQuery({
    queryKey: ["admin-managed-members", memberSearch],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_members", { _search: memberSearch.trim() || null, _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as Member[];
    },
    enabled: (tab === "members" || tab === "deletions") && permissions.data?.["manage_members"] === true,
    retry: false,
  });

  const badgeStates = useQuery({
    queryKey: ["admin-member-badges", members.data?.map(member => member.user_id)],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_member_badges", { _user_ids: members.data?.map(member => member.user_id) ?? [] });
      if (error) throw error;
      return (data ?? []) as { user_id: string; is_premium: boolean; is_founding_member: boolean }[];
    }, enabled: tab === "members" && !!members.data?.length, retry: false,
  });
  const refreshBadges = async () => {
    await Promise.all(["admin-member-badges", "admin-managed-members", "admin-premium-directory", "admin-audit-history", "public-model", "discover-public-models", "public-premium-models", "home-premium-models", "founding-membership"].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
  };
  const setFounding = useMutation({
    mutationFn: async ({ userId, enabled }: { userId: string; enabled: boolean }) => {
      const { error } = await db.rpc("admin_set_founding_member", { _user_id: userId, _enabled: enabled });
      if (error) throw error;
    }, onSuccess: async () => { toast.success("Founding Member recognition updated; Premium access unchanged."); await refreshBadges(); },
    onError: () => toast.error("Founding Member status could not be updated. Check your Super Admin session and badge settings."),
  });

  const grantPremium = useMutation({
    mutationFn: async ({ userId, months }: { userId: string; months: number }) => {
      const { error } = await db.rpc("admin_grant_manual_premium", { _user_id: userId, _months: months });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Manual Premium access granted");
      await refreshBadges();
    },
    onError: (error) => toast.error(error.message || "Premium access could not be granted."),
  });

  const deleteMemberAccount = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.functions.invoke("delete-account", { body: { user_id: userId } });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Member account deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-managed-members"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-deleted-account-history"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard-approval-count"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Account could not be deleted."),
  });

  const revokePremium = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await db.rpc("admin_revoke_manual_premium", { _user_id: userId });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Manual Premium access revoked");
      await refreshBadges();
    },
    onError: (error) => toast.error(error.message || "Premium access could not be revoked."),
  });

  const contactDirectory = useQuery({
    queryKey: ["admin-private-contact-directory", contactSearch],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_model_contact_directory", { _search: contactSearch.trim() || null, _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as ModelContactRow[];
    },
    enabled: tab === "contacts" && permissions.data?.["view_private_contacts"] === true,
    retry: false,
  });

  const contactDetails = useQuery({
    queryKey: ["admin-private-contact", selectedModel],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_private_model_contact", { _model_id: selectedModel });
      if (error) throw error;
      return ((data ?? []) as unknown as PrivateContact[])[0] ?? null;
    },
    enabled: tab === "contacts" && !!selectedModel && permissions.data?.["view_private_contacts"] === true,
    retry: false,
  });

  const chats = useQuery({
    queryKey: ["admin-chat-review"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_admin_chat_messages", { _limit: 100, _before: null });
      if (error) throw error;
      return (data ?? []) as unknown as ChatMessage[];
    },
    enabled: tab === "chats" && permissions.data?.["review_chats"] === true,
    retry: false,
  });

  const modelConversations = useQuery({
    queryKey: ["admin-model-conversations"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_model_conversations", { _limit: 300 });
      if (error) throw error;
      return (data ?? []) as unknown as ModelConversation[];
    },
    enabled: tab === "chats" && permissions.data?.["review_chats"] === true,
    retry: false,
  });

  const deleteModelConversation = useMutation({
    mutationFn: async ({ modelId, otherUserId }: { modelId: string; otherUserId: string }) => {
      const { data, error } = await db.rpc("admin_delete_model_conversation", { _model_id: modelId, _other_user_id: otherUserId });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: async (count) => {
      toast.success(`Conversation deleted (${count} messages)`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-model-conversations"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-chat-review"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Conversation could not be deleted."),
  });

  const auditLogs = useQuery({
    queryKey: ["admin-audit-history"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_admin_audit_logs", { _limit: 100, _before: null });
      if (error) throw error;
      return (data ?? []) as unknown as AuditRow[];
    },
    enabled: tab === "audit" && permissions.data?.["view_audit_logs"] === true,
    retry: false,
  });

  const deletedAccounts = useQuery({
    queryKey: ["admin-deleted-account-history"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_deleted_account_history", { _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as DeletedRow[];
    },
    enabled: tab === "audit" && permissions.data?.["view_audit_logs"] === true,
    retry: false,
  });

  const enquiries = useQuery({
    queryKey: ["admin-platform-enquiries"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_enquiries", { _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as Enquiry[];
    },
    enabled: tab === "enquiries" && permissions.data?.["manage_enquiries"] === true,
    retry: false,
  });

  const updateEnquiry = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await db.rpc("admin_update_enquiry_status", { _enquiry_id: id, _status: status });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Enquiry status updated");
      await queryClient.invalidateQueries({ queryKey: ["admin-platform-enquiries"] });
    },
    onError: (error) => toast.error(error.message || "Could not update enquiry."),
  });

  const deleteEnquiry = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.rpc("admin_delete_enquiry", { _enquiry_id: id });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Enquiry deleted");
      await queryClient.invalidateQueries({ queryKey: ["admin-platform-enquiries"] });
    },
    onError: (error) => toast.error(error.message || "Could not delete enquiry."),
  });

  const reports = useQuery({
    queryKey: ["admin-content-reports"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_content_reports", { _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as ContentReport[];
    },
    enabled: tab === "reports" && permissions.data?.["moderate_content"] === true,
    retry: false,
  });

  const updateReport = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await db.rpc("admin_update_content_report", { _report_id: id, _status: status, _admin_note: null });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Report status updated");
      await queryClient.invalidateQueries({ queryKey: ["admin-content-reports"] });
    },
    onError: (error) => toast.error(error.message || "Could not update report."),
  });

  const mediaQueue = useQuery({
    queryKey: ["admin-platform-media-moderation"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_media_moderation_queue", { _limit: 100 });
      if (error) throw error;
      const rows = (data ?? []) as unknown as Omit<MediaReview, "preview_url">[];
      return Promise.all(rows.map(async (item) => {
        const { data: signed } = await db.storage.from(item.bucket_id).createSignedUrl(item.storage_path, 900);
        return { ...item, preview_url: signed?.signedUrl ?? null };
      }));
    },
    enabled: (tab === "media" || tab === "editorial") && (permissions.data?.["superAdmin"] === true || permissions.data?.["moderate_content"] === true),
    retry: false,
  });

  const reviewMedia = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" | "removed" | "blocked" }) => {
      const { error } = await db.rpc("admin_review_platform_media", { _media_id: id, _decision: decision, _note: null });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Media moderation decision saved");
      await queryClient.invalidateQueries({ queryKey: ["admin-platform-media-moderation"] });
    },
    onError: (error) => toast.error(error.message || "Media review could not be saved."),
  });

  const castingCalls = useQuery({
    queryKey: ["admin-casting-calls"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_casting_calls", { _limit: 100 });
      if (error) throw error;
      return (data ?? []) as unknown as CastingRow[];
    },
    enabled: tab === "castings" && permissions.data?.["manage_castings"] === true,
    retry: false,
  });

  const castingApplications = useQuery({
    queryKey: ["admin-casting-applications", selectedCastingId],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_casting_applications", { _casting_id: selectedCastingId });
      if (error) throw error;
      return (data ?? []) as unknown as CastingApplication[];
    },
    enabled: tab === "castings" && !!selectedCastingId && permissions.data?.["manage_castings"] === true,
    retry: false,
  });

  const saveCasting = useMutation({
    mutationFn: async () => {
      const { error } = await db.rpc("admin_save_casting_call", {
        _id: castingId,
        _title: castingForm.title,
        _description: castingForm.description,
        _requirements: castingForm.requirements,
        _city: castingForm.city,
        _state: castingForm.state,
        _country: castingForm.country,
        _shoot_dates: castingForm.shoot_dates,
        _compensation: castingForm.compensation,
        _application_deadline: castingForm.application_deadline,
        _status: castingForm.status,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(castingId ? "Casting call updated" : "Casting call created");
      setCastingId(null);
      setCastingForm({ title: "", description: "", requirements: "", city: "", state: "", country: "India", shoot_dates: "", compensation: "", application_deadline: "", status: "draft" });
      await queryClient.invalidateQueries({ queryKey: ["admin-casting-calls"] });
    },
    onError: (error) => toast.error(error.message || "Casting call could not be saved."),
  });

  const updateApplication = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await db.rpc("admin_update_casting_application", { _application_id: id, _status: status });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Application status updated");
      await queryClient.invalidateQueries({ queryKey: ["admin-casting-applications", selectedCastingId] });
    },
    onError: (error) => toast.error(error.message || "Application status could not be updated."),
  });

  const adminUsers = useQuery({
    queryKey: ["admin-user-directory"],
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_get_admin_users");
      if (error) throw error;
      return (data ?? []) as unknown as AdminRow[];
    },
    enabled: tab === "admins" && permissions.data?.["superAdmin"] === true,
    retry: false,
  });

  const findCandidate = useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await db.rpc("admin_find_user_by_email", { _email: email.trim() });
      if (error) throw error;
      return (data ?? []) as unknown as Candidate[];
    },
    onSuccess: (results) => {
      setCandidate(null);
      setCandidateResults(results);
      setSelectedPermissions(["access_admin"]);
      if (!results.length) toast.error("No confirmed DreamArtz account matched that name, email or location.");
    },
    onError: (error) => toast.error(error.message || "Could not look up this account. Confirm your administrator session."),
  });

  const saveAdminPermissions = useMutation({
    mutationFn: async () => {
      if (!candidate) throw new Error("Find a confirmed account first.");
      const { error } = await db.rpc("set_admin_permissions", {
        _target_user_id: candidate.user_id,
        _permissions: selectedPermissions,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Administrator permissions saved");
      setCandidate(null);
      setAdminEmail("");
      await queryClient.invalidateQueries({ queryKey: ["admin-user-directory"] });
    },
    onError: (error) => toast.error(error.message || "Administrator permissions could not be saved."),
  });

  const removeAdmin = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await db.rpc("remove_admin_user", { _target_user_id: userId });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Administrator access removed");
      await queryClient.invalidateQueries({ queryKey: ["admin-user-directory"] });
    },
    onError: (error) => toast.error(error.message || "Administrator access could not be removed."),
  });

  const tabs = useMemo(() => [
    { id: "premium" as const, label: "Premium directory & validity", allowed: permissions.data?.["superAdmin"] === true },
    { id: "members" as const, label: "Members & badges", allowed: permissions.data?.["manage_members"] === true },
    { id: "deletions" as const, label: "Delete member accounts", allowed: permissions.data?.["manage_members"] === true },
    { id: "contacts" as const, label: "Private contacts", allowed: permissions.data?.["view_private_contacts"] === true },
    { id: "chats" as const, label: "Chat review", allowed: permissions.data?.["review_chats"] === true },
    { id: "audit" as const, label: "Audit & history", allowed: permissions.data?.["view_audit_logs"] === true },
    { id: "enquiries" as const, label: "Enquiries", allowed: permissions.data?.["manage_enquiries"] === true },
    { id: "reports" as const, label: "Reports", allowed: permissions.data?.["moderate_content"] === true },
    { id: "media" as const, label: "Media review", allowed: permissions.data?.["superAdmin"] === true || permissions.data?.["moderate_content"] === true },
    { id: "editorial" as const, label: "Editorial video approval", allowed: permissions.data?.["superAdmin"] === true || permissions.data?.["moderate_content"] === true },
    { id: "castings" as const, label: "Casting & projects", allowed: permissions.data?.["manage_castings"] === true },
    { id: "admins" as const, label: "Admin permissions", allowed: permissions.data?.["superAdmin"] === true },
  ], [permissions.data]);

  if (permissions.isLoading) {
    return <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44"><p className="text-sm text-muted-foreground">Checking administrator permissions…</p></section>;
  }

  if (permissions.isError || permissions.data?.["access_admin"] !== true || !tabs.some((item) => item.allowed)) {
    return <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44"><p className="eyebrow text-primary">Restricted area</p><h1 className="mt-5 text-5xl">Admin <em className="text-gold-gradient">tools.</em></h1><p role="alert" className="mt-6 border border-border p-5 text-sm text-muted-foreground">Your administrator account does not have permission to use these tools, or your administrator session needs to be refreshed.</p></section>;
  }

  const activeTabAllowed = tabs.find((item) => item.id === tab)?.allowed === true;

  return (
    <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">DreamArtz control room</p>
      <h1 className="mt-5 text-5xl md:text-7xl">Admin <em className="text-gold-gradient">tools.</em></h1>
      <p className="mt-5 max-w-2xl text-sm text-muted-foreground">Sensitive actions are checked by Supabase and recorded in the administrator audit log. Your permissions determine which sections are available.</p>

      <div className="mt-10 flex flex-wrap gap-2 border-b border-border pb-4">
        {tabs.map((item) => (
          <button key={item.id} type="button" disabled={!item.allowed} onClick={() => { void navigate({ search: (previous) => ({ ...previous, tab: item.id }) }); setSelectedModel(null); setCandidate(null); }} className={`border px-4 py-3 text-xs uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${tab === item.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
            {item.label}
          </button>
        ))}
      </div>

      {!activeTabAllowed ? (
        <p className="mt-8 border border-border p-5 text-sm text-muted-foreground">This section requires a separate administrator permission. Contact the Super Administrator if access is needed.</p>
      ) : null}

      {tab === "premium" && activeTabAllowed && <AdminPremiumDirectory />}

      {tab === "members" && activeTabAllowed && <AdminPremiumPaymentReview />}

      {tab === "members" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Members, Premium & Founding recognition</h2>
          <p className="mt-2 text-sm text-muted-foreground">Search registered accounts and manage courtesy Premium access for approved models and complete Agency / Casting accounts. Manual grants do not renew automatically and do not process payments.</p>
          <input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search by name or email" className="mt-6 h-12 w-full max-w-xl border border-border bg-background px-4 text-sm" />
          {members.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading member directory…</p>}
          {members.isError && <div role="alert" className="mt-6 border border-border p-4 text-sm">Member directory could not be loaded. Confirm administrator permissions and the existing membership functions.<Button variant="quiet" className="mt-3" onClick={() => void members.refetch()}>Try again</Button></div>}
          {badgeStates.isError && <p role="alert" className="mt-4 text-sm text-muted-foreground">Founding Member controls are unavailable until the secure badge extension is applied. Premium controls remain separate.</p>}
          {setFounding.isError && <p role="alert" className="mt-4 text-sm text-destructive">Founding Member change was not saved.</p>}
          <div className="mt-6 space-y-3">
            {members.data?.map((member) => (
              <article key={member.user_id} className="border border-border bg-card p-5 md:flex md:flex-wrap md:items-center md:justify-between md:gap-6">
                <div className="min-w-0">
                  <h3 className="break-words font-display text-xl">{member.full_name || "DreamArtz member"}</h3>
                  <div className="mt-3"><MemberBadges premium={badgeStates.data?.find(b => b.user_id === member.user_id)?.is_premium ?? member.premium_active} founding={badgeStates.data?.find(b => b.user_id === member.user_id)?.is_founding_member === true} /></div>
                  <p className="mt-1 break-all text-xs text-muted-foreground">{member.email}</p>
                  <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">{member.account_type?.replace("_", " ") || "Administrator account"}</p>
                  <p className="mt-2 text-sm">{member.premium_active ? <span className="text-primary">Premium active</span> : "Regular membership"}{member.premium_source ? ` · ${member.premium_source.replace("_", " ")}` : ""}{member.premium_ends_at ? ` · Ends ${dateLabel(member.premium_ends_at)}` : ""}</p>
                </div>
                {permissions.data?.["superAdmin"] === true && <div className="mt-4 flex flex-wrap gap-2 md:mt-0">
                  <Button variant="couture" size="sm" disabled={badgeStates.isFetching || badgeStates.isError || !badgeStates.data?.some(b => b.user_id === member.user_id) || setFounding.isPending} onClick={() => {
                    const founding = badgeStates.data?.find(b => b.user_id === member.user_id)?.is_founding_member === true;
                    if (window.confirm(`${founding ? "Revoke" : "Grant"} Founding Member recognition for ${member.full_name || "this member"}? Premium access will not change.`)) setFounding.mutate({ userId: member.user_id, enabled: !founding });
                  }}>{setFounding.isPending ? "Saving…" : badgeStates.data?.find(b => b.user_id === member.user_id)?.is_founding_member ? "Revoke Founding Member" : "Grant Founding Member"}</Button>
                </div>}
                {(member.account_type === "model" || member.account_type === "agency") && (
                  <div className="mt-4 flex shrink-0 flex-wrap items-center gap-2 md:mt-0">
                    {member.premium_active && member.premium_source === "manual" ? (
                      <Button variant="couture" size="sm" disabled={revokePremium.isPending} onClick={() => { if (window.confirm("Revoke manual Premium only? The member account, Founding Member recognition and portfolio will be kept.")) revokePremium.mutate(member.user_id); }}>{revokePremium.isPending ? "Revoking…" : "Revoke manual Premium"}</Button>
                    ) : !member.premium_active && (member.account_type === "agency" || member.model_approval_status === "approved") ? (
                      <>
                        <select aria-label="Premium duration" value={premiumMonths} onChange={(event) => setPremiumMonths(event.target.value)} className="h-10 border border-border bg-background px-2 text-xs">
                          <option value="1">1 month</option><option value="2">2 months</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option>
                        </select>
                        <Button variant="luxe" size="sm" disabled={grantPremium.isPending} onClick={() => grantPremium.mutate({ userId: member.user_id, months: Number(premiumMonths) })}>{grantPremium.isPending ? "Granting…" : "Grant Premium"}</Button>
                      </>
                    ) : !member.premium_active ? <span className="text-xs text-muted-foreground">Premium can be granted after model approval or agency profile completion</span> : <span className="text-xs text-muted-foreground">Active entitlement: use Premium directory to manage validity or revoke a specific grant</span>}
                  </div>
                )}
              </article>
            ))}
            {members.data?.length === 0 && <p className="border border-border p-5 text-sm text-muted-foreground">No matching member accounts.</p>}
          </div>
        </div>
      )}

      {tab === "deletions" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Delete member accounts</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Search for a model or another member account. Review the name, email and account type before permanently deleting it. This removes the account and its owned uploaded files. The action is recorded in the administrator audit history. The last Super Admin account is protected.</p>
          <input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search by model name or email" className="mt-6 h-12 w-full max-w-xl border border-border bg-background px-4 text-sm" />
          {members.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading member directory…</p>}
          {members.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">Member directory could not be loaded. Check the account-management permission.</p>}
          <div className="mt-6 space-y-3">
            {members.data?.map((member) => (
              <article key={member.user_id} className="border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl">{member.full_name || "DreamArtz member"}</h3>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{member.email}</p>
                    <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">{member.account_type?.replace("_", " ") || "Administrator account"} · {member.model_approval_status || "—"}</p>
                  </div>
                  <Button variant="destructive" size="sm" disabled={deleteMemberAccount.isPending} onClick={() => {
                    const label = `${member.full_name || member.email} (${member.email})`;
                    if (window.confirm(`PERMANENTLY DELETE ${label} and all account data and uploaded files? This cannot be undone.`)) {
                      deleteMemberAccount.mutate(member.user_id);
                    }
                  }}>{member.account_type === "model" ? "Delete model account" : "Delete account"}</Button>
                </div>
              </article>
            ))}
            {members.data?.length === 0 && <p className="border border-border p-5 text-sm text-muted-foreground">No matching accounts found.</p>}
          </div>
        </div>
      )}
      {tab === "contacts" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Private model & agency contacts</h2>
          <p className="mt-2 text-sm text-muted-foreground">Contact details for model and agency accounts are hidden until you open a specific member record. Every reveal is recorded in the audit log.</p>
          <input value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} placeholder="Search model or agency name, city or state" className="mt-6 h-12 w-full max-w-xl border border-border bg-background px-4 text-sm" />
          {contactDirectory.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading model and agency directory…</p>}
          {contactDirectory.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">Member contact directory could not be loaded. Check the private-contact permission and database migration.</p>}
          <div className="mt-6 space-y-3">
            {contactDirectory.data?.map((model) => (
              <article key={model.model_id} className="border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div><h3 className="font-display text-xl">{model.full_name}</h3><p className="mt-1 text-xs text-muted-foreground">{model.account_type.replace("_"," ")} · {[model.city,model.state,model.country].filter(Boolean).join(", ")}</p><p className="mt-2 text-[0.65rem] uppercase tracking-wider text-muted-foreground">{model.account_type === "model" ? `${model.approval_status.replace("_"," ")} · ${model.is_public ? "Public profile" : "Private profile"}` : "Agency account"}</p></div>
                  <Button variant="couture" size="sm" disabled={contactDetails.isFetching} onClick={() => setSelectedModel(model.model_id)}>Reveal private contacts</Button>
                </div>
                {selectedModel === model.model_id && (
                  <div className="mt-5 border-t border-border pt-4 text-sm">
                    {contactDetails.isLoading ? <p className="text-muted-foreground">Retrieving contact details…</p> : contactDetails.isError ? <p role="alert">Contact details could not be retrieved.</p> : contactDetails.data ? <div className="grid gap-3 sm:grid-cols-2"><p>Phone: <span className="font-medium">{contactDetails.data.contact_phone || "Not provided"}</span></p><p>WhatsApp: <span className="font-medium">{contactDetails.data.whatsapp_number || "Not provided"}</span></p></div> : <p className="text-muted-foreground">No private contact details are stored for this model.</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === "chats" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Chat history review</h2>
          <p className="mt-2 text-sm text-muted-foreground">Read-only access to recent platform messages for authorised moderation and safety review. Opening this history is audited.</p>
          {chats.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading chat history…</p>}
          {chats.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">Chat history could not be loaded. Check the review-chats permission and database migration.</p>}
          <h3 className="mt-8 font-display text-2xl">Model conversations</h3>
          <p className="mt-2 text-sm text-muted-foreground">Delete an entire conversation between a model and another account. This does not delete either account. Deletion is permanent and recorded in the audit history.</p>
          {modelConversations.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading model conversations…</p>}
          {modelConversations.isError && <p role="alert" className="mt-4 border border-border p-4 text-sm">Model conversations could not be loaded.</p>}
          <div className="mt-4 space-y-3">
            {modelConversations.data?.map((thread) => (
              <article key={thread.model_id + ":" + thread.other_user_id} className="flex flex-wrap items-center justify-between gap-4 border border-border bg-card p-5">
                <div className="min-w-0">
                  <h4 className="font-medium">{thread.model_name} ↔ {thread.other_name}</h4>
                  <p className="mt-1 text-xs text-muted-foreground">{thread.message_count} messages · Last activity {dateLabel(thread.last_message_at)}</p>
                  <p className="mt-2 max-w-2xl truncate text-sm text-muted-foreground">{thread.last_message}</p>
                </div>
                <Button variant="destructive" size="sm" disabled={deleteModelConversation.isPending} onClick={() => {
                  if (window.confirm(`Permanently delete all ${thread.message_count} messages in the conversation between ${thread.model_name} and ${thread.other_name}? Neither account will be deleted.`)) {
                    deleteModelConversation.mutate({ modelId: thread.model_id, otherUserId: thread.other_user_id });
                  }
                }}>Delete chat</Button>
              </article>
            ))}
            {modelConversations.data?.length === 0 && <p className="border border-border p-5 text-sm text-muted-foreground">No model conversations found.</p>}
          </div>
          <h3 className="mt-10 font-display text-2xl">Recent individual messages</h3>
          <div className="mt-6 space-y-3">{chats.data?.map((message) => <article key={message.id} className="border border-border bg-card p-5"><div className="flex flex-wrap justify-between gap-3 text-xs text-muted-foreground"><span>{message.sender_name_snapshot || "Deleted / unknown member"} → {message.recipient_name_snapshot || "Deleted / unknown member"}</span><time>{dateLabel(message.created_at)}</time></div><p className="mt-3 whitespace-pre-wrap text-sm">{message.body}</p></article>)}</div>
          {chats.data?.length === 0 && <p className="mt-6 border border-border p-5 text-sm text-muted-foreground">No messages are available for review.</p>}
        </div>
      )}

      {tab === "audit" && activeTabAllowed && (
        <div className="mt-8 grid gap-12 xl:grid-cols-2">
          <div><h2 className="font-display text-3xl">Administrator audit log</h2><p className="mt-2 text-sm text-muted-foreground">Recent sensitive actions performed by administrators.</p>{auditLogs.isLoading && <p className="mt-5 text-sm">Loading audit log…</p>}{auditLogs.isError && <p role="alert" className="mt-5 text-sm">Audit log could not be loaded.</p>}<div className="mt-5 space-y-3">{auditLogs.data?.map((item) => <article key={item.id} className="border border-border p-4"><p className="text-sm font-medium">{item.action.replaceAll("_"," ")}</p><p className="mt-1 text-xs text-muted-foreground">{item.target_type || "Platform"}{item.target_id ? ` · ${item.target_id}` : ""}</p><time className="mt-2 block text-xs text-muted-foreground">{dateLabel(item.created_at)}</time><p className="mt-2 break-words text-[0.7rem] text-muted-foreground">{JSON.stringify(item.metadata || {})}</p></article>)}</div></div>
          <div><h2 className="font-display text-3xl">Deleted account history</h2><p className="mt-2 text-sm text-muted-foreground">Limited account-deletion records retained for platform safety and accountability.</p>{deletedAccounts.isLoading && <p className="mt-5 text-sm">Loading deletion history…</p>}{deletedAccounts.isError && <p role="alert" className="mt-5 text-sm">Deletion history could not be loaded.</p>}<div className="mt-5 space-y-3">{deletedAccounts.data?.map((item) => <article key={item.id} className="border border-border p-4"><p className="text-sm font-medium">{item.full_name_snapshot || "Name unavailable"}</p><p className="mt-1 text-xs text-muted-foreground">{item.account_type_snapshot || "Account type unavailable"} · {item.user_id}</p><time className="mt-2 block text-xs text-muted-foreground">{dateLabel(item.deleted_at)}</time></article>)}</div></div>
        </div>
      )}

      {tab === "enquiries" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Platform enquiries</h2>
          <p className="mt-2 text-sm text-muted-foreground">Messages submitted through the public Contact page. Opening this inbox is recorded in the administrator audit log.</p>
          {enquiries.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading enquiries…</p>}
          {enquiries.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">Enquiries could not be loaded. Check the manage-enquiries permission.</p>}
          <div className="mt-6 space-y-4">
            {enquiries.data?.map((item) => (
              <article key={item.id} className="border border-border bg-card p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><h3 className="font-display text-xl">{item.name}</h3><a className="mt-1 block text-sm text-primary underline" href={`mailto:${item.email}`}>{item.email}</a><p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">{item.topic.replaceAll("_"," ")} · {dateLabel(item.created_at)}</p></div>
                  <span className="text-xs uppercase tracking-widest text-primary">{item.status.replaceAll("_"," ")}</span>
                </div>
                <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed">{item.message}</p>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button variant="couture" size="sm" disabled={updateEnquiry.isPending || item.status === "in_progress"} onClick={() => updateEnquiry.mutate({ id: item.id, status: "in_progress" })}>Mark in progress</Button>
                  <Button variant="luxe" size="sm" disabled={updateEnquiry.isPending || item.status === "resolved"} onClick={() => updateEnquiry.mutate({ id: item.id, status: "resolved" })}>Mark resolved</Button>
                  <Button variant="quiet" size="sm" disabled={deleteEnquiry.isPending} onClick={() => { if (window.confirm("Delete this enquiry permanently?")) deleteEnquiry.mutate(item.id); }}>Delete enquiry</Button>
                </div>
              </article>
            ))}
            {enquiries.data?.length === 0 && <p className="border border-border p-5 text-sm text-muted-foreground">There are no enquiries yet.</p>}
          </div>
        </div>
      )}

      {tab === "castings" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Casting calls & applications</h2>
          <p className="mt-2 text-sm text-muted-foreground">Create genuine opportunities, publish or close applications, and review model submissions.</p>
          <form className="mt-8 grid gap-4 border border-border bg-card p-5 md:grid-cols-2 md:p-7" onSubmit={(event) => { event.preventDefault(); saveCasting.mutate(); }}>
            <div className="md:col-span-2"><h3 className="font-display text-2xl">{castingId ? "Edit casting call" : "Create a casting call"}</h3></div>
            <label className="block text-sm md:col-span-2">Title<input required minLength={5} maxLength={160} value={castingForm.title} onChange={(event) => setCastingForm((v) => ({...v,title:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm md:col-span-2">Description<textarea required minLength={20} maxLength={5000} rows={4} value={castingForm.description} onChange={(event) => setCastingForm((v) => ({...v,description:event.target.value}))} className="mt-2 w-full border border-border bg-background p-3" /></label>
            <label className="block text-sm md:col-span-2">Requirements<textarea maxLength={3000} rows={3} value={castingForm.requirements} onChange={(event) => setCastingForm((v) => ({...v,requirements:event.target.value}))} className="mt-2 w-full border border-border bg-background p-3" /></label>
            <label className="block text-sm">City<input value={castingForm.city} onChange={(event) => setCastingForm((v) => ({...v,city:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">State<input value={castingForm.state} onChange={(event) => setCastingForm((v) => ({...v,state:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">Country<input value={castingForm.country} onChange={(event) => setCastingForm((v) => ({...v,country:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">Shoot dates<input value={castingForm.shoot_dates} onChange={(event) => setCastingForm((v) => ({...v,shoot_dates:event.target.value}))} placeholder="e.g. 12–14 January" className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">Compensation<input value={castingForm.compensation} onChange={(event) => setCastingForm((v) => ({...v,compensation:event.target.value}))} placeholder="e.g. Paid; details shared with shortlisted models" className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">Application deadline<input type="date" required value={castingForm.application_deadline} onChange={(event) => setCastingForm((v) => ({...v,application_deadline:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3" /></label>
            <label className="block text-sm">Status<select value={castingForm.status} onChange={(event) => setCastingForm((v) => ({...v,status:event.target.value}))} className="mt-2 h-11 w-full border border-border bg-background px-3"><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></label>
            <div className="flex flex-wrap gap-2 md:col-span-2"><Button type="submit" variant="luxe" disabled={saveCasting.isPending}>{saveCasting.isPending ? "Saving…" : castingId ? "Save changes" : "Create casting call"}</Button>{castingId && <Button type="button" variant="quiet" onClick={() => {setCastingId(null);setCastingForm({title:"",description:"",requirements:"",city:"",state:"",country:"India",shoot_dates:"",compensation:"",application_deadline:"",status:"draft"});}}>Cancel edit</Button>}</div>
          </form>
          <h3 className="mt-10 font-display text-2xl">Existing casting calls</h3>
          {castingCalls.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading casting calls…</p>}
          {castingCalls.isError && <p role="alert" className="mt-4 text-sm">Casting calls could not be loaded.</p>}
          <div className="mt-4 space-y-3">{castingCalls.data?.map((item) => <article key={item.id} className="border border-border bg-card p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><h4 className="font-display text-xl">{item.title}</h4><p className="mt-1 text-xs text-muted-foreground">{item.status.toUpperCase()} · Apply by {dateLabel(item.application_deadline)}</p></div><span className="text-xs text-muted-foreground">{item.city || item.country}</span></div><div className="mt-4 flex flex-wrap gap-2"><Button variant="couture" size="sm" onClick={() => {setCastingId(item.id);setCastingForm({title:item.title,description:item.description,requirements:item.requirements,city:item.city ?? "",state:item.state ?? "",country:item.country,shoot_dates:item.shoot_dates ?? "",compensation:item.compensation ?? "",application_deadline:item.application_deadline,status:item.status});}}>Edit</Button><Button variant="quiet" size="sm" onClick={() => setSelectedCastingId((v) => v === item.id ? null : item.id)}> {selectedCastingId === item.id ? "Hide applications" : "View applications"} </Button></div>{selectedCastingId === item.id && <div className="mt-5 border-t border-border pt-4">{castingApplications.isLoading ? <p className="text-sm">Loading applications…</p> : castingApplications.isError ? <p className="text-sm">Applications could not be loaded.</p> : castingApplications.data?.length ? <div className="space-y-3">{castingApplications.data.map((app) => <div key={app.id} className="border border-border p-4"><p className="font-medium">{app.applicant_name}</p><p className="mt-1 text-xs text-muted-foreground">{app.applicant_email} · {dateLabel(app.created_at)}</p><p className="mt-3 whitespace-pre-wrap text-sm">{app.cover_note || "No introduction supplied."}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="luxe" disabled={updateApplication.isPending} onClick={() => updateApplication.mutate({id:app.id,status:"shortlisted"})}>Shortlist</Button><Button size="sm" variant="quiet" disabled={updateApplication.isPending} onClick={() => updateApplication.mutate({id:app.id,status:"rejected"})}>Reject</Button></div></div>)}</div> : <p className="text-sm text-muted-foreground">No applications received yet.</p>}</div>}</article>)}</div>
        </div>
      )}

      {tab === "reports" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Profile reports & moderation</h2>
          <p className="mt-2 text-sm text-muted-foreground">Review reports submitted by signed-in members. Status changes are recorded in the administrator audit log.</p>
          {reports.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading reports…</p>}
          {reports.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">Reports could not be loaded. Check the moderation permission.</p>}
          <div className="mt-6 space-y-4">
            {reports.data?.map((report) => (
              <article key={report.id} className="border border-border bg-card p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><h3 className="font-display text-xl">{report.target_name || "Unavailable profile"}</h3><p className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{report.reason.replaceAll("_"," ")} · {dateLabel(report.created_at)}</p><p className="mt-1 text-[0.65rem] text-muted-foreground">Reporter ID: {report.reporter_id}</p></div>
                  <span className="text-xs uppercase tracking-widest text-primary">{report.status}</span>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm">{report.details || "No additional details supplied."}</p>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button variant="couture" size="sm" disabled={updateReport.isPending || report.status === "reviewing"} onClick={() => updateReport.mutate({ id: report.id, status: "reviewing" })}>Mark reviewing</Button>
                  <Button variant="luxe" size="sm" disabled={updateReport.isPending || report.status === "resolved"} onClick={() => updateReport.mutate({ id: report.id, status: "resolved" })}>Resolve report</Button>
                  <Button variant="quiet" size="sm" disabled={updateReport.isPending || report.status === "dismissed"} onClick={() => updateReport.mutate({ id: report.id, status: "dismissed" })}>Dismiss report</Button>
                </div>
              </article>
            ))}
            {reports.data?.length === 0 && <p className="border border-border p-5 text-sm text-muted-foreground">There are no profile reports to review.</p>}
          </div>
        </div>
      )}

      {(tab === "media" || tab === "editorial") && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">{tab === "editorial" ? "Editorial video approval" : "Platform-wide media review"}</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">The Super Administrator and administrators granted content-moderation permission can approve or reject uploads. New media stays private until approved. Review images, videos, model profile photos, avatars, agency logos and child media here. Reject any nudity, pornography, sexually explicit or exploitative content.</p>
          {mediaQueue.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading media awaiting review…</p>}
          {mediaQueue.isError && <p role="alert" className="mt-6 border border-border p-4 text-sm">The media queue could not be loaded. Refresh your Super Administrator session.</p>}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {(tab === "editorial" ? mediaQueue.data?.filter((item) => item.media_scope === "editorial_video") : mediaQueue.data)?.map((item) => (
              <article key={item.id} className="border border-border bg-card p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="font-medium">{item.owner_name}</h3><p className="mt-1 text-xs uppercase tracking-wider text-primary">{item.account_type.replaceAll("_"," ")} · {item.media_scope.replaceAll("_"," ")}</p><p className="mt-1 text-xs text-muted-foreground">{item.mime_type} · {(item.file_size_bytes / (1024 * 1024)).toFixed(1)} MB · {dateLabel(item.created_at)}</p></div>
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">{item.moderation_status}</span>
                </div>
                {item.preview_url && item.media_type === "video" ? <video controls playsInline preload="metadata" src={item.preview_url} className="max-h-[420px] w-full bg-black" /> : item.preview_url ? <img src={item.preview_url} alt="Media submitted for review" className="max-h-[420px] w-full bg-muted object-contain" /> : <p className="border border-border p-5 text-sm text-muted-foreground">Preview is unavailable. The media file may not have finished uploading.</p>}
                {item.caption && <p className="mt-4 whitespace-pre-wrap text-sm">{item.caption}</p>}
                {item.media_scope === "child_artist_photo" && <p className="mt-3 text-xs text-muted-foreground">Guardian consent recorded: {item.guardian_consent ? "Yes" : "No"}. Child profile approval is also required.</p>}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button size="sm" variant="luxe" disabled={reviewMedia.isPending || !item.preview_url} onClick={() => reviewMedia.mutate({id:item.id,decision:"approved"})}>Approve & publish</Button>
                  <Button size="sm" variant="couture" disabled={reviewMedia.isPending} onClick={() => reviewMedia.mutate({id:item.id,decision:"rejected"})}>Reject</Button>
                  <Button size="sm" variant="quiet" disabled={reviewMedia.isPending} onClick={() => reviewMedia.mutate({id:item.id,decision:"blocked"})}>Block</Button>
                </div>
              </article>
            ))}
            {(tab === "editorial" ? mediaQueue.data?.filter((item) => item.media_scope === "editorial_video").length === 0 : mediaQueue.data?.length === 0) && <p className="border border-border p-5 text-sm text-muted-foreground">{tab === "editorial" ? "No Editorial videos are waiting for approval." : "No media is currently waiting for review."}</p>}
          </div>
        </div>
      )}

      {tab === "admins" && activeTabAllowed && (
        <div className="mt-8">
          <h2 className="font-display text-3xl">Administrator permissions</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Only the Super Administrator can add administrators, change their permissions or revoke their access. The Super Administrator account is protected.</p>
          <div className="mt-8 border border-border bg-card p-5 md:p-7">
            <h3 className="font-display text-2xl">Add or update an administrator</h3>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Search using a member's name, email address, city, state or country. Only existing accounts with confirmed email addresses can be selected.</p>
            <form className="mt-4 flex max-w-2xl flex-col gap-3 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setCandidate(null); setCandidateResults([]); findCandidate.mutate(adminEmail); }}>
              <input type="text" required minLength={2} value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} placeholder="Member name, email, city or location" className="h-12 min-w-0 flex-1 border border-border bg-background px-4 text-sm" />
              <Button type="submit" variant="couture" disabled={findCandidate.isPending}>{findCandidate.isPending ? "Searching…" : "Search members"}</Button>
            </form>
            {findCandidate.isError && <p role="alert" className="mt-4 text-sm text-destructive">Member search failed: {findCandidate.error.message}. Please refresh the page and sign in again.</p>}
            {candidateResults.length > 0 && <div className="mt-5 space-y-2 border-t border-border pt-5"><p className="text-xs uppercase tracking-wider text-muted-foreground">Matching accounts — select the correct member</p>{candidateResults.map((item) => <button type="button" key={item.user_id} onClick={() => { setCandidate(item); setSelectedPermissions(item.is_admin ? (adminUsers.data?.find((admin) => admin.user_id === item.user_id)?.permissions ?? []) : ["access_admin"]); }} className={`w-full border p-4 text-left transition-colors ${candidate?.user_id === item.user_id ? "border-primary bg-primary/5" : "border-border hover:border-primary/60"}`}><span className="block font-medium">{item.full_name || "DreamArtz member"}</span><span className="mt-1 block text-xs text-muted-foreground">{item.city || "City not added"}{item.state ? `, ${item.state}` : ""}{item.country ? `, ${item.country}` : ""}</span><span className="mt-1 block text-xs text-muted-foreground">{item.email} · {item.account_type?.replaceAll("_"," ") || "Account"}{item.is_admin ? " · Existing admin" : ""}</span></button>)}</div>}
            {candidate && <div className="mt-6 border-t border-border pt-5"><p className="font-medium">{candidate.full_name || "DreamArtz account"}</p><p className="mt-1 text-xs text-muted-foreground">{candidate.city || "City not added"}{candidate.state ? `, ${candidate.state}` : ""}{candidate.country ? `, ${candidate.country}` : ""} · {candidate.email}</p>{candidate.is_super_admin ? <p className="mt-4 text-sm text-primary">This is the protected Super Administrator account. Its permissions cannot be changed or revoked here.</p> : <><div className="mt-5 grid gap-3 sm:grid-cols-2">{ADMIN_PERMISSIONS.map(([key,label]) => <label key={key} className="flex items-start gap-3 text-sm"><input type="checkbox" checked={selectedPermissions.includes(key)} onChange={(event) => setSelectedPermissions((current) => event.target.checked ? [...current,key] : current.filter((value) => value !== key))} className="mt-1" /><span>{label}</span></label>)}</div><div className="mt-5 flex flex-wrap gap-3"><Button variant="luxe" disabled={saveAdminPermissions.isPending || selectedPermissions.length===0 || !selectedPermissions.includes("access_admin") || candidate.is_super_admin || (candidate.is_admin && adminUsers.isError)} onClick={() => saveAdminPermissions.mutate()}>{candidate.is_admin ? "Save permissions" : "Grant administrator access"}</Button>{candidate.is_admin && adminUsers.isError && <p className="w-full text-xs text-destructive">Current permissions could not be loaded. Refresh this tab before changing an existing administrator.</p>}<Button variant="quiet" onClick={() => setCandidate(null)}>Cancel</Button></div></>}</div>}
          </div>
          <h3 className="mt-10 font-display text-2xl">Current administrators</h3>
          {adminUsers.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading administrators…</p>}
          {adminUsers.isError && <p role="alert" className="mt-4 border border-destructive/40 p-3 text-sm text-destructive">Administrator list could not be loaded: {adminUsers.error.message}. Member search remains available, but existing administrator permissions cannot be safely edited until this list loads.</p>}
          <div className="mt-4 space-y-3">{adminUsers.data?.map((admin) => <article key={admin.user_id} className="flex flex-col justify-between gap-4 border border-border p-5 sm:flex-row sm:items-center"><div><p className="font-medium">{admin.email}</p><p className="mt-1 text-xs text-muted-foreground">{admin.is_super_admin ? "Super Administrator — protected" : `${admin.permissions.length} permission(s)`} · Added {dateLabel(admin.created_at)}</p><p className="mt-2 text-xs text-muted-foreground">{admin.permissions.map((permission) => permission.replaceAll("_"," ")).join(" · ")}</p></div>{!admin.is_super_admin && <Button variant="couture" size="sm" disabled={removeAdmin.isPending} onClick={() => { if (window.confirm(`Remove administrator access for ${admin.email}?`)) removeAdmin.mutate(admin.user_id); }}>Revoke access</Button>}</article>)}</div>
        </div>
      )}
    </section>
  );
}
