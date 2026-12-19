import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
const db=supabase as unknown as SupabaseClient;
type RequestRow={id:string;user_id:string;email:string;full_name:string;account_type:string;plan_code:string;amount_inr:number;payment_reference:string;paid_on:string;status:string;submitted_at:string;admin_note:string|null};
export function AdminPremiumPaymentReview(){
 const [status,setStatus]=useState("pending");const [search,setSearch]=useState("");
 const client=useQueryClient();
 const requests=useQuery({queryKey:["admin-premium-payment-requests",status,search],queryFn:async()=>{const {data,error}=await db.rpc("admin_list_premium_payment_requests",{_status:status,_search:search.trim()||null});if(error)throw error;return (data??[]) as RequestRow[];},retry:false});
 const review=useMutation({mutationFn:async(input:{id:string;decision:"verified"|"rejected";note:string})=>{const {error}=await db.rpc("admin_review_premium_payment_request",{_request_id:input.id,_decision:input.decision,_admin_note:input.note||null});if(error)throw error;},onSuccess:async(_,vars)=>{toast.success(vars.decision==="verified"?"Payment verified and Premium activated.":"Payment request rejected.");await Promise.all(["admin-premium-payment-requests","admin-managed-members","admin-member-badges","admin-premium-directory","admin-audit-history","public-premium-models","home-premium-models","discover-public-models"].map(key=>client.invalidateQueries({queryKey:[key]})));},onError:e=>toast.error(e.message||"Payment review failed.")});
 return <section className="mt-10 border border-primary/40 bg-card p-6 md:p-8"><p className="eyebrow text-primary">Payment administration</p><h2 className="mt-3 font-display text-3xl">Premium payment verification</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Check the transaction in the DreamArtz receiving UPI/bank account before marking it verified. Verification activates the member’s Premium plan automatically. Transaction reference alone is not proof of receipt.</p>
 <div className="mt-6 flex flex-col gap-3 sm:flex-row"><label className="flex-1 text-sm">Search member<input value={search} onChange={e=>setSearch(e.target.value)} className="mt-2 h-11 w-full border border-border bg-background px-3" placeholder="Name or email"/></label><label className="text-sm">Request status<select value={status} onChange={e=>setStatus(e.target.value)} className="mt-2 h-11 w-full border border-border bg-background px-3"><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="all">All</option></select></label></div>
 {requests.isLoading&&<p className="mt-6 text-sm text-muted-foreground">Loading payment requests…</p>}
 {requests.isError&&<div role="alert" className="mt-6 border border-border p-4 text-sm">Payment review could not be loaded. Confirm the migration and administrator permission.<Button variant="quiet" className="mt-3" onClick={()=>void requests.refetch()}>Try again</Button></div>}
 {review.isError&&<p role="alert" className="mt-4 text-sm text-destructive">Review failed. The payment request and membership were not changed.</p>}
 <div className="mt-6 space-y-4">{requests.data?.map(row=><ReviewRow key={row.id} row={row} busy={review.isPending} onReview={(decision,note)=>review.mutate({id:row.id,decision,note})}/>)}</div>
 {requests.data?.length===0&&<p className="mt-6 border border-border p-5 text-sm text-muted-foreground">No payment requests in this view.</p>}
 </section>;
}
function ReviewRow({row,busy,onReview}:{row:RequestRow;busy:boolean;onReview:(decision:"verified"|"rejected",note:string)=>void}){
 const [note,setNote]=useState(row.admin_note??"");
 return <article className="border border-border p-5"><div className="flex flex-wrap justify-between gap-4"><div className="min-w-0"><h3 className="break-words font-display text-xl">{row.full_name}</h3><p className="mt-1 break-all text-xs text-muted-foreground">{row.email} · {row.account_type}</p><p className="mt-3 text-sm">{row.plan_code.replaceAll("_"," ")} · <strong>₹{row.amount_inr}</strong></p><p className="mt-2 break-all text-sm">UTR / reference: <strong>{row.payment_reference}</strong></p><p className="mt-1 text-xs text-muted-foreground">Payment date: {row.paid_on} · Submitted: {new Date(row.submitted_at).toLocaleString("en-IN")}</p></div><span className="text-xs uppercase tracking-wider text-muted-foreground">{row.status}</span></div>
 <label className="mt-4 block text-sm">Admin note (optional)<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} rows={2} className="mt-2 w-full border border-border bg-background p-3"/></label>
 {row.status==="pending"&&<div className="mt-4 flex flex-wrap gap-3"><Button variant="luxe" disabled={busy} onClick={()=>{if(window.confirm("Have you confirmed this payment in the receiving bank/UPI account? Verification will activate Premium."))onReview("verified",note);}}>Verify & activate Premium</Button><Button variant="couture" disabled={busy} onClick={()=>{if(window.confirm("Reject this payment request?"))onReview("rejected",note);}}>Reject request</Button></div>}
 {row.status!=="pending"&&row.admin_note&&<p className="mt-3 text-xs text-muted-foreground">Review note: {row.admin_note}</p>}
 </article>;
}