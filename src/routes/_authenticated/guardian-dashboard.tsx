import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ChildPhotoManager } from "@/components/site/ChildPhotoManager";

type ChildArtist = {
  id: string;
  guardian_id: string;
  child_name: string;
  birth_date: string;
  gender: string;
  city: string | null;
  state: string | null;
  country: string;
  bio: string;
  talent_categories: string[];
  skills: string[];
  approval_status: string;
  is_public: boolean;
  review_note: string | null;
  created_at: string;
};

const db = supabase as any;
const emptyForm = {
  child_name: "",
  birth_date: "",
  gender: "",
  city: "",
  state: "",
  country: "India",
  bio: "",
  talent_categories: "",
  skills: "",
  guardian_consent: false,
};

export const Route = createFileRoute("/_authenticated/guardian-dashboard")({
  head: () => ({ meta: [{ title: "Child Artist Profiles — DREAMARTZ" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: GuardianDashboard,
});

function GuardianDashboard() {
  const { user } = Route.useRouteContext();
  const client = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const account = useQuery({
    queryKey: ["guardian-account-check", user.id],
    queryFn: async () => {
      const { data, error } = await db.from("profiles").select("account_type").eq("id", user.id).single();
      if (error) throw error;
      return data?.account_type === "guardian";
    },
    retry: false,
  });

  const children = useQuery({
    queryKey: ["guardian-child-artists", user.id],
    queryFn: async () => {
      const { data, error } = await db.from("child_artist_profiles").select("*").eq("guardian_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ChildArtist[];
    },
    enabled: account.data === true,
    retry: false,
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        guardian_id: user.id,
        child_name: form.child_name.trim(),
        birth_date: form.birth_date,
        gender: form.gender,
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || "India",
        bio: form.bio.trim(),
        talent_categories: form.talent_categories.split(",").map((v) => v.trim()).filter(Boolean).slice(0, 12),
        skills: form.skills.split(",").map((v) => v.trim()).filter(Boolean).slice(0, 20),
        guardian_consent: form.guardian_consent,
      };
      const request = editingId
        ? db.from("child_artist_profiles").update(payload).eq("id", editingId).eq("guardian_id", user.id)
        : db.from("child_artist_profiles").insert(payload);
      const { error } = await request;
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(editingId ? "Child artist profile updated and sent for review" : "Child artist profile submitted for review");
      setEditingId(null);
      setForm(emptyForm);
      await client.invalidateQueries({ queryKey: ["guardian-child-artists", user.id] });
    },
    onError: (error: Error) => toast.error(error.message.includes("UNDER_18") ? "Child artists must be under 18 years old." : error.message || "The profile could not be saved."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("child_artist_profiles").delete().eq("id", id).eq("guardian_id", user.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Child artist profile deleted");
      await client.invalidateQueries({ queryKey: ["guardian-child-artists", user.id] });
    },
    onError: () => toast.error("The profile could not be deleted."),
  });

  const maxBirthDate = useMemo(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
  }, []);

  function startEdit(child: ChildArtist) {
    setEditingId(child.id);
    setForm({
      child_name: child.child_name,
      birth_date: child.birth_date,
      gender: child.gender ?? "",
      city: child.city ?? "",
      state: child.state ?? "",
      country: child.country,
      bio: child.bio,
      talent_categories: child.talent_categories.join(", "),
      skills: child.skills.join(", "),
      guardian_consent: true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.guardian_consent) {
      toast.error("Please confirm that you are the parent or legal guardian and give consent.");
      return;
    }
    save.mutate();
  }

  if (account.isLoading) return <section className="container-luxe pb-24 pt-32"><p>Checking your account…</p></section>;
  if (account.data !== true) return <section className="container-luxe pb-24 pt-32"><h1 className="font-display text-4xl">Parent / Guardian account required</h1><p className="mt-4 text-sm text-muted-foreground">This area is only available to registered Parent / Guardian accounts.</p></section>;

  return (
    <section className="container-luxe pb-24 pt-32 md:pt-44">
      <p className="eyebrow text-primary">Parent / Guardian workspace</p>
      <h1 className="mt-6 text-5xl md:text-7xl">Child artist <em className="text-gold-gradient">profiles.</em></h1>
      <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground">Create and manage profiles for children under your care. Only children aged 0–17 can be listed. Every profile and each photo is reviewed by DREAMARTZ before approved Agency / Casting accounts can see it. Guardians manage all contact.</p>

      <form onSubmit={submit} className="mt-12 max-w-3xl space-y-6 border border-border bg-card p-6 md:p-8">
        <div><p className="eyebrow text-primary">{editingId ? "Edit profile" : "New child artist"}</p><h2 className="mt-3 font-display text-3xl">{editingId ? "Update child details" : "Add a child artist"}</h2></div>
        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block text-sm">Child's full name<input required minLength={2} maxLength={120} value={form.child_name} onChange={(e) => setForm({ ...form, child_name: e.target.value })} className="mt-2 h-12 w-full border border-border bg-background px-3" /></label>
          <label className="block text-sm">Date of birth<input required type="date" min="2000-01-01" max={maxBirthDate} value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className="mt-2 h-12 w-full border border-border bg-background px-3" /><span className="mt-1 block text-xs text-muted-foreground">Only ages up to 17 years are accepted.</span></label>
          <label className="block text-sm">Sex / gender<select required value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="mt-2 h-12 w-full border border-border bg-background px-3"><option value="">Select</option><option value="female">Female</option><option value="male">Male</option><option value="non_binary">Non-binary</option><option value="other">Prefer to self-describe / Other</option></select></label>
          <label className="block text-sm">City<input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} maxLength={80} className="mt-2 h-12 w-full border border-border bg-background px-3" /></label>
          <label className="block text-sm">State / Province<input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} maxLength={80} className="mt-2 h-12 w-full border border-border bg-background px-3" /></label>
          <label className="block text-sm sm:col-span-2">Country<input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} maxLength={80} className="mt-2 h-12 w-full border border-border bg-background px-3" /></label>
        </div>
        <label className="block text-sm">Short introduction<textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value.slice(0, 2000) })} rows={4} maxLength={2000} className="mt-2 w-full border border-border bg-background p-3" placeholder="Tell us about the child's interests and experience." /></label>
        <label className="block text-sm">Artist categories (comma separated)<input value={form.talent_categories} onChange={(e) => setForm({ ...form, talent_categories: e.target.value })} maxLength={500} className="mt-2 h-12 w-full border border-border bg-background px-3" placeholder="Acting, modelling, dance" /></label>
        <label className="block text-sm">Skills (comma separated)<input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} maxLength={800} className="mt-2 h-12 w-full border border-border bg-background px-3" placeholder="Dance, theatre, singing" /></label>
        <label className="flex items-start gap-3 border border-border p-4 text-sm leading-relaxed"><input type="checkbox" required checked={form.guardian_consent} onChange={(e) => setForm({ ...form, guardian_consent: e.target.checked })} className="mt-1" /><span>I confirm that I am the child's parent or legal guardian, I have authority to manage this profile, and I consent to DREAMARTZ reviewing and displaying the approved profile while the child is under 18. I understand that private contact details will not be displayed and the child will not have an independent login or direct chat access.</span></label>
        <div className="flex flex-wrap gap-3"><Button type="submit" variant="luxe" size="lg" disabled={save.isPending}>{save.isPending ? "Saving…" : editingId ? "Save changes" : "Submit for approval"}</Button>{editingId && <Button type="button" variant="couture" size="lg" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel edit</Button>}</div>
      </form>

      <div className="mt-16"><h2 className="font-display text-3xl">Your child artist profiles</h2>
        {children.isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading profiles…</p>}
        {children.isError && <p role="alert" className="mt-6 text-sm text-destructive">We could not load your profiles. Please refresh and try again.</p>}
        {children.data?.length === 0 && <p className="mt-6 border border-border p-5 text-sm text-muted-foreground">You have not added any child artist profiles yet.</p>}
        <div className="mt-6 grid gap-5 md:grid-cols-2">{children.data?.map((child) => <article key={child.id} className="border border-border bg-card p-6"><div className="flex items-start justify-between gap-3"><div><h3 className="font-display text-2xl">{child.child_name}</h3><p className="mt-1 text-xs text-muted-foreground">Age: {Math.max(0, new Date().getFullYear() - new Date(child.birth_date).getFullYear() - (new Date() < new Date(new Date(child.birth_date).setFullYear(new Date().getFullYear())) ? 1 : 0))} · {child.gender?.replaceAll("_", " ")}</p></div><span className="text-xs uppercase tracking-wider text-primary">{child.approval_status.replace("_", " ")}</span></div>{child.review_note && <p className="mt-4 text-sm text-muted-foreground">Admin note: {child.review_note}</p>}<p className="mt-4 text-xs text-muted-foreground">{child.is_public ? "Visible in Child Artists" : "Not publicly visible until approved"}</p><ChildPhotoManager childId={child.id} guardianId={user.id} /><div className="mt-5 flex gap-3"><Button type="button" variant="couture" size="sm" onClick={() => startEdit(child)}>Edit</Button><Button type="button" variant="quiet" size="sm" disabled={remove.isPending} onClick={() => { if (window.confirm("Delete this child artist profile?")) remove.mutate(child.id); }}>Delete</Button></div></article>)}</div>
      </div>
    </section>
  );
}
