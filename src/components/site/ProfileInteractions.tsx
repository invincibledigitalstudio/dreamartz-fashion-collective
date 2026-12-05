import { Link } from "@tanstack/react-router";
import { MessageSquare, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

/** Profile reactions remain disabled until their moderation workflow is ready. */
export function ProfileInteractions({ modelId }: { modelId: string }) {
  const { session, ready } = useAuth();
  return (
    <div className="mt-10 border-t border-border pt-6">
      <div className="flex flex-wrap items-center gap-5 text-muted-foreground" aria-label="Profile interactions">
        <span className="flex items-center gap-2 text-sm"><ThumbsUp className="size-4" />Likes</span>
        <span className="flex items-center gap-2 text-sm"><ThumbsDown className="size-4" />Dislikes</span>
        <span className="flex items-center gap-2 text-sm"><MessageSquare className="size-4" />Comments</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Reactions and comments are not enabled yet.</p>
      {ready && session ? (
        <Button asChild variant="luxe" size="lg" className="mt-5">
          <a href={`/chat?to=${modelId}`}><MessageSquare className="size-4" /> Message this model</a>
        </Button>
      ) : ready ? (
        <Button asChild variant="couture" className="mt-5"><Link to="/login">Sign in to message</Link></Button>
      ) : null}
    </div>
  );
}
