import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SHARE_CHANNELS, shareHref } from "@/lib/sharing";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  title: string;
  /** The ready-made message sent along with the link. */
  message: string;
  /** Called when a visitor picks a way to share, so the share can be counted. */
  onShared?: () => void;
}

const ShareDialog = ({ open, onOpenChange, url, title, message, onShared }: ShareDialogProps) => {
  const [copied, setCopied] = useState(false);
  const canUsePhoneMenu = typeof navigator !== "undefined" && !!navigator.share;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onShared?.();
    } catch {
      /* clipboard blocked: the link is in the box to copy by hand */
    }
  };

  const phoneMenu = async () => {
    try {
      await navigator.share({ title, text: message, url });
      onShared?.();
    } catch {
      /* closed without sharing */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Share this</DialogTitle>
          <DialogDescription className="line-clamp-2">{title}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SHARE_CHANNELS.map((c) => (
            <Button key={c.id} asChild variant="outline" className="font-body text-sm">
              <a href={shareHref(c.id, url, message, title)} target="_blank" rel="noopener noreferrer" onClick={onShared}>
                {c.label}
              </a>
            </Button>
          ))}
        </div>
        {canUsePhoneMenu && (
          <Button variant="outline" className="w-full gap-2 font-body text-sm" onClick={phoneMenu}>
            <Share2 className="h-4 w-4" /> More apps
          </Button>
        )}
        <div className="flex gap-2">
          <Input readOnly value={url} aria-label="Link" onFocus={(e) => e.target.select()} className="text-xs" />
          <Button onClick={copy} className="shrink-0 gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
