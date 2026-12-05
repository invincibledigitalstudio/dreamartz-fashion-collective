import { useEffect, useState } from "react";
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
import { Button } from "@/components/ui/button";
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
        const { data, error } = await supabase.rpc("has_admin_permission", {
          _permission: key,
        });
        if (error) throw error;
        return [key, data === true] as const;
      }));
      const { data: superAdmin, error } = await supabase.rpc("is_super_admin_mfa");
      if (error) throw error;
      return { ...Object.fromEntries(checks), superAdmin: superAdmin === true } as Record<string, boolean>;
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
          Administrator access requires your authorised Super Admin account and a verified authenticator code. The database checks both permissions and MFA before showing or changing application data.
        </p>
        <AdminMfaGate />
        <Link to="/account" className="mt-8 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">Return to your account <ArrowUpRight className="size-4" /></Link>
      </section>
    );
  }

  const moduleAccess = modulePermissions.data;
  const modules = [
    { title: "Model approvals", description: "Review submitted model profiles and make approval decisions.", icon: ClipboardCheck, href: "/admin-approvals", active: approvalPermission.data === true, tag: approvalPermission.data === true ? "Available" : "Permission required" },
    { title: "Members & Premium", description: "Search member accounts and manage eligible model Premium access.", icon: Users, href: "/admin-tools?tab=members", active: moduleAccess?.manage_members === true, tag: moduleAccess?.manage_members ? "Available" : "Permission required" },
    { title: "Casting & projects", description: "Oversee casting calls, submissions and project activity.", icon: FolderKanban, active: false, tag: "In development" },
    { title: "Enquiries", description: "Manage account issues, complaints, suggestions and support requests.", icon: MessageSquareText, active: false, tag: "In development" },
    { title: "Reports & moderation", description: "Review reports and moderate comments and inappropriate content.", icon: Flag, active: false, tag: "In development" },
    { title: "Private contacts", description: "Search model and agency records and reveal private contact details with an audit trail.", icon: ShieldCheck, href: "/admin-tools?tab=contacts", active: moduleAccess?.view_private_contacts === true, tag: "Permission-controlled" },
    { title: "Chat review", description: "Review recent platform messages for authorised safety and moderation purposes.", icon: MessageSquareText, href: "/admin-tools?tab=chats", active: moduleAccess?.review_chats === true, tag: "Permission-controlled" },
    { title: "Audit & deletion history", description: "Review administrator actions and retained account-deletion records.", icon: ClipboardCheck, href: "/admin-tools?tab=audit", active: moduleAccess?.view_audit_logs === true, tag: "Permission-controlled" },
    { title: "Administrator permissions", description: "Super Admin only: add administrators, assign permissions and revoke access.", icon: Settings2, href: "/admin-tools?tab=admins", active: moduleAccess?.superAdmin === true, tag: "Super Admin only" },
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
          <p className="eyebrow text-muted-foreground">Your administrator role</p>
          <p className="mt-4 font-display text-2xl">{modulePermissions.isLoading ? "Checking…" : moduleAccess?.superAdmin ? "Super Admin" : "Administrator"}</p>
          <p className="mt-2 text-xs text-muted-foreground">Role and access are verified by Supabase</p>
        </div>
        <div className="border border-border bg-card p-6">
          <p className="eyebrow text-muted-foreground">Available management areas</p>
          <p className="mt-4 font-display text-4xl">{modulePermissions.isLoading ? "—" : modules.filter((module) => module.active).length}</p>
          <p className="mt-2 text-xs text-muted-foreground">Based on your current administrator permissions</p>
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


function AdminMfaGate() {
  const [mode, setMode] = useState<"checking" | "enroll" | "challenge" | "verify-enrollment">("checking");
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const qrImageSrc = qrCode.startsWith("data:image/")
    ? qrCode
    : qrCode
      ? `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(qrCode)}`
      : "";

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      if (!active) return;
      if (listError) {
        setError(listError.message);
        setMode("enroll");
        return;
      }
      const verified = data.totp.find((factor) => factor.status === "verified");
      if (verified) {
        setFactorId(verified.id);
        setMode("challenge");
        return;
      }
      for (const factor of data.totp) {
        if (factor.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      setMode("enroll");
    })();
    return () => { active = false; };
  }, []);

  async function beginEnrollment() {
    setBusy(true);
    setError("");

    // Remove any abandoned, unverified setup before creating a fresh factor.
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      setBusy(false);
      setError(listError.message);
      return;
    }

    const existingVerified = factors.totp.find((factor) => factor.status === "verified");
    if (existingVerified) {
      setFactorId(existingVerified.id);
      setMode("challenge");
      setBusy(false);
      setError("An authenticator is already verified for this account. Enter its current code instead of setting up another one.");
      return;
    }

    for (const factor of factors.totp) {
      if (factor.status !== "verified") {
        const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removeError) {
          setBusy(false);
          setError(`Could not clear the previous incomplete authenticator setup: ${removeError.message}`);
          return;
        }
      }
    }

    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "DREAMARTZ Super Admin",
    });
    setBusy(false);
    if (enrollError) {
      setError(enrollError.message);
      return;
    }
    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
    setMode("verify-enrollment");
  }

  async function verifyCode() {
    if (!factorId || !/^\\d{6}$/.test(code.trim())) {
      setError("Enter the current six-digit code from your authenticator app.");
      return;
    }
    setBusy(true);
    setError("");
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeError) {
      setBusy(false);
      setError(challengeError.message);
      return;
    }
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    setBusy(false);
    if (verifyError) {
      setError(verifyError.message);
      return;
    }
    window.location.reload();
  }

  return (
    <div className="mt-8 max-w-xl border border-border bg-card p-6">
      <p className="eyebrow text-primary">Administrator security</p>
      <h2 className="mt-3 font-display text-2xl">Authenticator verification</h2>
      {mode === "checking" && <p className="mt-4 text-sm text-muted-foreground">Checking your authenticator setup…</p>}
      {mode === "enroll" && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Set up a free authenticator app, such as Google Authenticator or Microsoft Authenticator, to protect administrator actions.</p>
          <Button className="mt-5" variant="luxe" disabled={busy} onClick={() => void beginEnrollment()}>{busy ? "Preparing…" : "Set up authenticator"}</Button>
        </>
      )}
      {mode === "verify-enrollment" && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Scan this QR code with your authenticator app. If scanning is unavailable, enter the setup key manually.</p>
          {qrCode && <img src={qrImageSrc} alt="Authenticator setup QR code" className="mt-5 block h-48 w-48 border border-border bg-white p-2" />}
          <p className="mt-3 break-all text-xs text-muted-foreground">Setup key: {secret}</p>
          <label className="mt-5 block text-sm" htmlFor="admin-totp-code">Six-digit authenticator code</label>
          <input id="admin-totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\\D/g, "").slice(0, 6))} className="mt-2 h-12 w-full border border-border bg-background px-3 text-lg tracking-[0.3em]" />
          <Button className="mt-4" variant="luxe" disabled={busy || code.length !== 6} onClick={() => void verifyCode()}>{busy ? "Verifying…" : "Verify and enable MFA"}</Button>
        </>
      )}
      {mode === "challenge" && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Your authenticator is already set up. Enter its current six-digit code to open the administrator dashboard.</p>
          <label className="mt-5 block text-sm" htmlFor="admin-mfa-code">Authenticator code</label>
          <input id="admin-mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\\D/g, "").slice(0, 6))} className="mt-2 h-12 w-full border border-border bg-background px-3 text-lg tracking-[0.3em]" />
          <Button className="mt-4" variant="luxe" disabled={busy || code.length !== 6} onClick={() => void verifyCode()}>{busy ? "Verifying…" : "Verify authenticator code"}</Button>
        </>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    </div>
  );
}
