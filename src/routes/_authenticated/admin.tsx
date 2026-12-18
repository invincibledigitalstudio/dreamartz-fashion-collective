
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowUpRight,
  ClipboardCheck,
  FolderKanban,
  MessageSquareText,
  ShieldCheck,
  Users,
  Flag,
  Settings2,
  Video,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;


export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [
    { title: "Admin Dashboard — DreamArtz" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "description", content: "Secure DreamArtz administration." },
    { property: "og:title", content: "Admin Dashboard — DreamArtz" },
    { property: "og:description", content: "Secure DreamArtz administration." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const permission = useQuery({
    queryKey: ["admin-dashboard-permission"],
    queryFn: async () => {
      const { data, error } = await db.rpc("has_admin_permission", {
        _permission: "access_admin",
      });
      if (error) throw error;
      return data === true;
    },
    retry: false,
  });

  const approvalPermission = useQuery({
    queryKey: ["admin-approval-permission"],
    queryFn: async () => {
      const { data, error } = await db.rpc("has_admin_permission", {
        _permission: "approve_models",
      });
      if (error) throw error;
      return data === true;
    },
    enabled: permission.data === true,
    retry: false,
  });

  const modulePermissions = useQuery({
    queryKey: ["admin-dashboard-module-permissions"],
    queryFn: async () => {
      const keys = [
        "manage_members",
        "view_private_contacts",
        "review_chats",
        "view_audit_logs",
        "manage_castings",
        "manage_enquiries",
        "moderate_content",
      ] as const;
      const checks = await Promise.all(keys.map(async (key) => {
        const { data, error } = await db.rpc("has_admin_permission", {
          _permission: key,
        });
        if (error) throw error;
        return [key, data === true] as const;
      }));
      let { data: superAdmin, error } = await db.rpc("is_super_admin");
      if (error?.code === "PGRST202" || error?.code === "42883") {
        const fallback = await db.rpc("is_super_admin_mfa");
        superAdmin = fallback.data; error = fallback.error;
      }
      if (error) throw error;
      return { ...Object.fromEntries(checks), superAdmin: superAdmin === true } as Record<string, boolean>;
    },
    enabled: permission.data === true,
    retry: false,
  });

  const websiteVisits = useQuery({
    queryKey: ["admin-website-visit-stats"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_website_visit_stats");
      if (error) throw error;
      return (data?.[0] ?? null) as {
        total_visitors: number;
        visitors_today: number;
        visitors_last_7_days: number;
        visitors_last_30_days: number;
      } | null;
    },
    enabled: permission.data === true,
    retry: false,
  });

  const adminWebsiteVisits = useQuery({
    queryKey: ["admin-admin-website-visit-stats"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_admin_website_visit_stats");
      if (error) throw error;
      return (data?.[0] ?? null) as {
        total_admin_visit_days: number;
        unique_admins: number;
        admins_today: number;
        admin_visit_days_last_7_days: number;
        admin_visit_days_last_30_days: number;
      } | null;
    },
    enabled: permission.data === true,
    retry: false,
  });

  const approvals = useQuery({
    queryKey: ["admin-dashboard-approval-count"],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_pending_account_approval_count");
      if (error) throw error;
      return Number(data ?? 0);
    },
    enabled: approvalPermission.data === true,
    retry: false,
  });

  if (permission.isLoading) {
    return <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44"><p className="text-sm text-muted-foreground">Verifying administrator access…</p></section>;
  }

  if (permission.isError || permission.data !== true) {
    return (
      <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44">
        <p className="eyebrow text-primary">Restricted area</p>
        <h1 className="mt-6 text-5xl md:text-7xl">Administrator <em className="text-gold-gradient">access.</em></h1>
        <p role="alert" className="mt-6 max-w-xl border border-border p-5 text-sm text-muted-foreground">
          Sign in with an authorised administrator email and password to continue.
        </p>
        <a href="/admin-login" className="mt-6 inline-flex items-center border border-primary px-5 py-3 text-sm text-primary hover:bg-primary/10">Continue to administrator sign in</a>
        <Link to="/account" className="mt-8 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">Return to your account <ArrowUpRight className="size-4" /></Link>
      </section>
    );
  }

  const moduleAccess = modulePermissions.data;
  const modules = [
    { title: "Model & child artist approvals", description: "Review model profiles and parent/guardian-submitted child artist profiles aged 0–17.", icon: ClipboardCheck, href: "/admin-approvals", active: approvalPermission.data === true, tag: approvalPermission.data === true ? "Available" : "Permission required" },
    { title: "Members & badges", description: "Manage manual Premium grants and independent Founding Member recognition.", icon: Users, href: "/admin-tools?tab=members", active: moduleAccess?.["manage_members"] === true, tag: moduleAccess?.["manage_members"] ? "Available" : "Permission required" },
    { title: "Premium directory & validity", description: "Super Admin: view all Premium grants, expiry and status; manage validity or revoke entitlements without deleting accounts.", icon: Users, href: "/admin-tools?tab=premium", active: moduleAccess?.["superAdmin"] === true, tag: "Super Admin only" },
    { title: "Casting & projects", description: "Create and publish casting calls, then review and shortlist model applications.", icon: FolderKanban, href: "/admin-tools?tab=castings", active: moduleAccess?.["manage_castings"] === true, tag: moduleAccess?.["manage_castings"] ? "Available" : "Permission required" },
    { title: "Enquiries", description: "Review, track and delete messages submitted through the public Contact page.", icon: MessageSquareText, href: "/admin-tools?tab=enquiries", active: moduleAccess?.["manage_enquiries"] === true, tag: moduleAccess?.["manage_enquiries"] ? "Available" : "Permission required" },
    { title: "Reports & moderation", description: "Review member reports about fake, inappropriate or impersonating public profiles.", icon: Flag, href: "/admin-tools?tab=reports", active: moduleAccess?.["moderate_content"] === true, tag: moduleAccess?.["moderate_content"] ? "Available" : "Permission required" },
    { title: "Editorial video approval", description: "Review submitted community videos and approve, reject or block them before publication.", icon: Video, href: "/admin-tools?tab=editorial", active: moduleAccess?.["superAdmin"] === true || moduleAccess?.["moderate_content"] === true, tag: moduleAccess?.["superAdmin"] || moduleAccess?.["moderate_content"] ? "Available" : "Permission required" },
    { title: "Private contacts", description: "Search model and agency records and reveal private contact details with an audit trail.", icon: ShieldCheck, href: "/admin-tools?tab=contacts", active: moduleAccess?.["view_private_contacts"] === true, tag: "Permission-controlled" },
    { title: "Chat review", description: "Review recent platform messages for authorised safety and moderation purposes.", icon: MessageSquareText, href: "/admin-tools?tab=chats", active: moduleAccess?.["review_chats"] === true, tag: "Permission-controlled" },
    { title: "Audit & deletion history", description: "Review administrator actions and retained account-deletion records.", icon: ClipboardCheck, href: "/admin-tools?tab=audit", active: moduleAccess?.["view_audit_logs"] === true, tag: "Permission-controlled" },
    { title: "Administrator permissions", description: "Super Admin only: add administrators, assign permissions and revoke access.", icon: Settings2, href: "/admin-tools?tab=admins", active: moduleAccess?.["superAdmin"] === true, tag: "Super Admin only" },
  ];

  const pendingCount = approvals.data ?? 0;

  return (
    <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow text-primary">DreamArtz control room</p>
          <h1 className="mt-6 text-5xl md:text-7xl">Admin <em className="text-gold-gradient">dashboard.</em></h1>
          <p className="mt-5 max-w-2xl text-sm text-muted-foreground">Manage the platform, review activity and keep the DreamArtz community safe.</p>
          {moduleAccess?.["superAdmin"] === true && <a href="/admin-tools?tab=editorial" className="mt-6 inline-flex items-center gap-3 border border-primary bg-primary/10 px-5 py-3 text-sm font-medium text-primary hover:bg-primary/15"><Video className="size-4" /> Open Editorial video approvals <ArrowUpRight className="size-4" /></a>}
        </div>
        <div className="flex items-center gap-2 border border-border px-4 py-3 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-primary" /> Secure administrator area
        </div>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Pending account approvals</p>
          <p className="mt-4 font-display text-4xl">{approvals.isLoading ? "—" : approvalPermission.data ? (pendingCount ?? 0) : "—"}</p>
          <p className="mt-2 text-xs text-muted-foreground">{approvalPermission.data ? "All account types awaiting admin approval" : "Approval permission not assigned"}</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Your administrator role</p>
          <p className="mt-4 font-display text-2xl">{modulePermissions.isLoading ? "Checking…" : moduleAccess?.["superAdmin"] ? "Super Admin" : "Administrator"}</p>
          <p className="mt-2 text-xs text-muted-foreground">Role and access are verified by Supabase</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Available management areas</p>
          <p className="mt-4 font-display text-4xl">{modulePermissions.isLoading ? "—" : modules.filter((module) => module.active).length}</p>
          <p className="mt-2 text-xs text-muted-foreground">Based on your current administrator permissions</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Website visitors</p>
          <p className="mt-4 font-display text-4xl">{websiteVisits.isLoading ? "—" : websiteVisits.isError ? "—" : (websiteVisits.data?.total_visitors ?? 0).toLocaleString("en-IN")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{websiteVisits.isError ? "Visitor statistics unavailable" : `${(websiteVisits.data?.visitors_today ?? 0).toLocaleString("en-IN")} today · ${(websiteVisits.data?.visitors_last_7_days ?? 0).toLocaleString("en-IN")} in 7 days · ${(websiteVisits.data?.visitors_last_30_days ?? 0).toLocaleString("en-IN")} in 30 days`}</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Administrator visits</p>
          <p className="mt-4 font-display text-4xl">{adminWebsiteVisits.isLoading ? "—" : adminWebsiteVisits.isError ? "—" : (adminWebsiteVisits.data?.total_admin_visit_days ?? 0).toLocaleString("en-IN")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{adminWebsiteVisits.isError ? "Administrator statistics unavailable" : `${(adminWebsiteVisits.data?.admins_today ?? 0).toLocaleString("en-IN")} admins today · ${(adminWebsiteVisits.data?.admin_visit_days_last_7_days ?? 0).toLocaleString("en-IN")} visit-days in 7 days · ${(adminWebsiteVisits.data?.unique_admins ?? 0).toLocaleString("en-IN")} unique admins`}</p>
        </div>
      </div>

      <div className="mt-16 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-primary">Management</p>
          <h2 className="mt-3 font-display text-3xl">Platform sections</h2>
        </div>
        <span className="hidden text-xs text-muted-foreground sm:block">Access depends on assigned administrator permissions</span>
      </div>

      <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => {
          const Icon = module.icon;
          const card = (
            <div className={`h-full border border-border bg-card p-6 transition-colors ${module.active ? "hover:border-primary/60" : "opacity-75"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex size-11 items-center justify-center border border-border text-primary"><Icon className="size-5" /></div>
                <span className="text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">{module.tag}</span>
              </div>
              <h3 className="mt-6 font-display text-2xl">{module.title}</h3>
              <p className="mt-3 min-h-12 text-sm leading-relaxed text-muted-foreground">{module.description}</p>
              {module.active && <span className="mt-6 inline-flex items-center gap-2 text-xs uppercase tracking-widest text-primary">Open section <ArrowUpRight className="size-4" /></span>}
            </div>
          );
          return module.active && module.href
            ? <a key={module.title} href={module.href} className="block">{card}</a>
            : <div key={module.title}>{card}</div>;
        })}
      </div>

      <div className="mt-10 flex items-start gap-3 border border-border p-5 text-sm text-muted-foreground">
        <Settings2 className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>Only authorised administrators can open this dashboard. Sensitive contact information is deliberately excluded. Access to private model phone and WhatsApp details will require a separate permission and an auditable access process.</p>
      </div>
    </section>
  );
}

