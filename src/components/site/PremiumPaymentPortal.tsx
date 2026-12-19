import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
const db = supabase as unknown as SupabaseClient;
type PaymentRow = { id:string; plan_code:string; amount_inr:number; payment_reference:string; paid_on:string; status:string; submitted_at:string; admin_note:string|null };
export function PremiumPaymentPortal({ accountType }: { accountType: string }) {
 const [plan,setPlan]=useState(accountType==="agency"?"agency_monthly":"model_monthly");
 const [reference,setReference]=useState("");
 const [paidOn,setPaidOn]=useState(new Date().toISOString().slice(0,10));
 const client=useQueryClient();
 const history=useQuery({queryKey:["my-premium-payment-requests"],queryFn:async()=>{const {data,error}=await db.from("premium_payment_requests").select("id,plan_code,amount_inr,payment_reference,paid_on,status,submitted_at,admin_note").order("submitted_at",{ascending:false}).limit(20);if(error)throw error;return (data??[]) as PaymentRow[];}});
 const submit=useMutation({mutationFn:async()=>{const {error}=await db.rpc("submit_premium_payment_request",{_plan_code:plan,_payment_reference:reference.trim(),_paid_on:paidOn});if(error)throw error;},onSuccess:async()=>{toast.success("Payment submitted for admin verification.");setReference("");await client.invalidateQueries({queryKey:["my-premium-payment-requests"]});},onError:(e)=>toast.error(e.message||"Payment request could not be submitted.")});
 const options=accountType==="agency"?[["agency_monthly","Monthly · 30 days · ₹499"],["agency_quarterly","Quarterly · 90 days · ₹1,299"]]:[["model_monthly","Monthly · 30 days · ₹199"],["model_quarterly","Quarterly · 90 days · ₹499"]];
 return <div className="mt-10 max-w-3xl border border-primary/40 bg-card p-6 md:p-8">
  <p className="eyebrow text-primary">Premium membership</p><h2 className="mt-3 font-display text-3xl">Request Premium activation</h2>
  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">First contact DreamArtz to receive the current UPI or bank transfer instructions. After paying, submit your plan and transaction reference below. Premium stays pending until the administrator checks the payment and approves it. Do not enter card details, PINs or banking passwords.</p>
  <a className="mt-4 inline-block text-sm text-primary underline" href="https://wa.me/918979145611?text=Hello%20DreamArtz%2C%20please%20share%20the%20UPI%20or%20bank%20transfer%20instructions%20for%20Premium%20membership." target="_blank" rel="noopener noreferrer">Request payment instructions on WhatsApp</a>
  <form className="mt-6 space-y-4" onSubmit={e=>{e.preventDefault();submit.mutate();}}>
   <label className="block text-sm">Plan<select className="mt-2 h-11 w-full border border-border bg-background px-3" value={plan} onChange={e=>setPlan(e.target.value)}>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <label className="block text-sm">Payment reference / UTR<input required minLength={6} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Enter transaction reference" className="mt-2 h-11 w-full border border-border bg-background px-3"/></label>
   <label className="block text-sm">Payment date<input required type="date" max={new Date().toISOString().slice(0,10)} value={paidOn} onChange={e=>setPaidOn(e.target.value)} className="mt-2 h-11 w-full border border-border bg-background px-3"/></label>
   <Button variant="luxe" type="submit" disabled={submit.isPending}>{submit.isPending?"Submitting…":"Submit for verification"}</Button>
  </form>
  <h3 className="mt-8 font-display text-xl">Payment requests</h3>
  {history.isLoading&&<p className="mt-3 text-sm text-muted-foreground">Loading your requests…</p>}
  {history.isError&&<p role="alert" className="mt-3 text-sm text-muted-foreground">Payment history is temporarily unavailable.</p>}
  {history.data?.length===0&&<p className="mt-3 text-sm text-muted-foreground">No payment requests submitted yet.</p>}
  <div className="mt-3 space-y-3">{history.data?.map(row=><div key={row.id} className="border border-border p-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{row.plan_code.replaceAll("_"," ")} · ₹{row.amount_inr}</strong><span className={row.status==="verified"?"text-primary":row.status==="rejected"?"text-destructive":"text-muted-foreground"}>{row.status==="verified"?"Verified · Premium activated":row.status==="rejected"?"Rejected":"Pending admin verification"}</span></div><p className="mt-2 text-xs text-muted-foreground">Reference: {row.payment_reference} · Paid on {row.paid_on}</p>{row.admin_note&&<p className="mt-2 text-xs">Admin note: {row.admin_note}</p>}</div>)}</div>
 </div>;
}