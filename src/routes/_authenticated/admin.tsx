import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ClipboardCheck,
  FolderKanban,
  MessageSquareText,
  ShieldCheck,
  Users,
  Flag,
  Settings2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type ApprovalItem = { model_id: string; approval_status: string };

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => [
    { title: "Admin Dashboard — DREAMARTZ" },
    { name: "robots", content: "noindex, nofollow" },
  ],
  component: AdminDashboard,
});

function AdminDashboard() {
  const permission = useQuery({
    queryKey: ["admin-dashboard-permission"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_admin_permission", {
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
      const { data, error } = await supabase.rpc("has_admin_permission", {
        _permission: "approve_models",
      });
      if (error) throw error;
      return data === true;
    },
    enabled: permission.data === true,
    retry: false,
  });

  const approvals = useQuery({
    queryKey: ["admin-dashboard-approval-count"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_model_approval_queue");
      if (error) throw error;
      return (data ?? []) as ApprovalItem[];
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
          This account does not have administrator dashboard access. Sign in with an authorised administrator account and complete the required multi-factor verification.
        </p>
        <Link to="/account" className="mt-8 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">Return to your account <ArrowUpRight className="size-4" /></Link>
      </section>
    );
  }

  const modules = [
    { title: "Model approvals", description: "Review submitted model profiles and make approval decisions.", icon: ClipboardCheck, href: "/admin-approvals", active: approvalPermission.data === true, tag: "Available" },
    { title: "Members & Premium", description: "Search member accounts and manage eligible model Premium access.", icon: Users, href: "/admin-tools", active: true, tag: "Available" },
    { title: "Casting & projects", description: "Oversee casting calls, submissions and project activity.", icon: FolderKanban, active: false, tag: "In development" },
    { title: "Enquiries", description: "Manage account issues, complaints, suggestions and support requests.", icon: MessageSquareText, active: false, tag: "In development" },
    { title: "Reports & moderation", description: "Review reports and moderate comments and inappropriate content.", icon: Flag, active: false, tag: "In development" },
    { title: "Private contacts, chat & audit", description: "Use permission-controlled contact lookup, chat review and audit history.", icon: ShieldCheck, href: "/admin-tools", active: true, tag: "Permission-controlled" },
    { title: "Administrator permissions", description: "Super Admin only: add administrators, assign permissions and revoke access.", icon: Settings2, href: "/admin-tools", active: true, tag: "MFA required" },
  ];

  const pendingCount = approvals.data?.filter((item) => item.approval_status === "pending").length;

  return (
    <section className="container-luxe min-h-[70vh] pb-24 pt-32 md:pt-44">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow text-primary">DREAMARTZ control room</p>
          <h1 className="mt-6 text-5xl md:text-7xl">Admin <em className="text-gold-gradient">dashboard.</em></h1>
          <p className="mt-5 max-w-2xl text-sm text-muted-foreground">Manage the platform, review activity and keep the DREAMARTZ community safe.</p>
        </div>
        <div className="flex items-center gap-2 border border-border px-4 py-3 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-primary" /> Secure administrator area
        </div>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Pending model reviews</p>
          <p className="mt-4 font-display text-4xl">{approvals.isLoading ? "—" : approvalPermission.data ? (pendingCount ?? 0) : "—"}</p>
          <p className="mt-2 text-xs text-muted-foreground">{approvalPermission.data ? "Profiles awaiting a decision" : "Approval permission not assigned"}</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Administrator access</p>
          <p className="mt-4 font-display text-2xl">Verified session</p>
          <p className="mt-2 text-xs text-muted-foreground">Permission checked securely by Supabase</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Platform status</p>
          <p className="mt-4 font-display text-2xl">Control centre</p>
          <p className="mt-2 text-xs text-muted-foreground">Additional management tools are being built</p>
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
            ? <Link key={module.title} to={module.href} className="block">{card}</Link>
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
