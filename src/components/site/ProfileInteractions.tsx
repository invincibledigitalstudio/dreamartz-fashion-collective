import { Link } from "@tanstack/react-router";
import { MessageSquare, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

/** No mutation affordance until authenticated policies and moderation exist. */
export function ProfileInteractions() {
  const { session, ready } = useAuth();
  return (
    <div className="mt-10 border-t border-border pt-6">
      <div className="flex flex-wrap items-center gap-5 text-muted-foreground" aria-label="Profile interactions being prepared">
        <span className="flex items-center gap-2 text-sm"><ThumbsUp className="size-4" />Likes</span>
        <span className="flex items-center gap-2 text-sm"><ThumbsDown className="size-4" />Dislikes</span>
        <span className="flex items-center gap-2 text-sm"><MessageSquare className="size-4" />Comments</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Member reactions and comments are being prepared. No submissions are available yet.</p>
      {ready && !session && <Button asChild variant="quiet" className="mt-3 px-0"><Link to="/login">Sign in to DREAMARTZ</Link></Button>}
    </div>
  );
}