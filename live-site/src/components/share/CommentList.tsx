import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDay } from "@/lib/formatDay";

export interface NamedComment {
  id: string;
  member_id: string | null;
  author_name: string;
  avatar_url: string | null;
  content: string;
  created_at: string;
  can_delete: boolean;
}

interface CommentListProps {
  comments: NamedComment[];
  canPost: boolean;
  busy: boolean;
  /** Returns true when the comment was posted, so the box can be emptied. */
  onPost: (text: string) => Promise<boolean>;
  onDelete: (id: string) => void;
}

/** Comments with the writer's name and photo, for trips and articles. */
const CommentList = ({ comments, canPost, busy, onPost, onDelete }: CommentListProps) => {
  const [text, setText] = useState("");
  const post = async () => {
    if (text.trim() && (await onPost(text.trim()))) setText("");
  };

  return (
    <div className="space-y-4">
      {canPost ? (
        <div className="space-y-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Write a comment…"
            aria-label="Write a comment"
          />
          <Button size="sm" onClick={post} disabled={busy || !text.trim()} className="bg-accent text-accent-foreground hover:bg-gold-dark">
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Post comment
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link to="/login" className="text-accent hover:underline">Sign in</Link> to write a comment.
        </p>
      )}
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarImage src={c.avatar_url ?? undefined} alt="" />
                <AvatarFallback className="text-[10px]">{c.author_name.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  {c.member_id ? (
                    <Link to={`/member/${c.member_id}`} className="font-medium text-foreground hover:text-accent">{c.author_name}</Link>
                  ) : (
                    <span className="font-medium text-foreground">{c.author_name}</span>
                  )}{" "}
                  · {formatDay(c.created_at)}
                </p>
                <p className="whitespace-pre-line break-words text-sm text-foreground">{c.content}</p>
              </div>
              {c.can_delete && (
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => onDelete(c.id)} aria-label="Delete comment">
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CommentList;
