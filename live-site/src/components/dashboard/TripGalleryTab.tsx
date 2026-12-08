import { useState, useEffect, useRef } from "react";
import { Image, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

interface GalleryPhoto {
  id: string;
  photo_url: string;
  caption: string | null;
  trip_id: string | null;
  created_at: string;
}

const TripGalleryTab = () => {
  const { user } = useAuth();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("trip_gallery")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setPhotos((data as any[]) ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Max file size is 5 MB", variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please select an image file", variant: "destructive" });
      return;
    }
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!user || !selectedFile) {
      toast({ title: "Please select a photo", variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = selectedFile.name.split(".").pop();
    const filePath = `${user.id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage.from("trip-gallery").upload(filePath, selectedFile);
    if (uploadError) {
      setUploading(false);
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      return;
    }

    const { data: urlData } = supabase.storage.from("trip-gallery").getPublicUrl(filePath);

    const { data, error } = await supabase.from("trip_gallery").insert({
      user_id: user.id,
      photo_url: urlData.publicUrl,
      caption: caption.trim() || null,
    }).select().single();

    setUploading(false);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
      return;
    }

    setPhotos((prev) => [data as any, ...prev]);
    setCaption("");
    setSelectedFile(null);
    setPreview(null);
    setDialogOpen(false);
    toast({ title: "Photo added to gallery" });
  };

  const handleDelete = async (photo: GalleryPhoto) => {
    // Extract path from URL
    const url = new URL(photo.photo_url);
    const pathParts = url.pathname.split("/storage/v1/object/public/trip-gallery/");
    if (pathParts[1]) {
      await supabase.storage.from("trip-gallery").remove([pathParts[1]]);
    }
    await (supabase.from("trip_gallery") as any).delete().eq("id", photo.id);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    toast({ title: "Photo deleted" });
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading…</p>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-xs text-muted-foreground font-body">Your personal gallery of trip memories.</p>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) { setSelectedFile(null); setPreview(null); setCaption(""); } }}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
              <Plus className="h-3 w-3" /> Upload Photo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display">Upload Trip Photo</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div
                className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-accent/40 transition-colors"
                onClick={() => fileRef.current?.click()}
              >
                {preview ? (
                  <img src={preview} alt="Preview" className="max-h-48 mx-auto rounded-lg object-cover" />
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground font-body">Click to select a photo</p>
                    <p className="text-[10px] text-muted-foreground">Max 5 MB · JPG, PNG, or WebP</p>
                  </>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              <div>
                <Label className="text-xs font-medium">Caption (optional)</Label>
                <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Sunrise at Angkor Wat" className="mt-1 font-body" />
              </div>
              <Button onClick={handleUpload} disabled={uploading || !selectedFile} className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                {uploading ? "Uploading…" : "Upload Photo"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {photos.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-lg">
          <Image className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground font-body">No photos yet.</p>
          <p className="text-xs text-muted-foreground font-body mt-1">Upload photos from your completed trips to build your gallery.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {photos.map((photo) => (
            <div key={photo.id} className="group relative rounded-lg overflow-hidden bg-card border border-border">
              <img
                src={photo.photo_url}
                alt={photo.caption || "Trip photo"}
                className="w-full aspect-square object-cover cursor-pointer"
                onClick={() => setLightboxUrl(photo.photo_url)}
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-end">
                <div className="w-full p-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between">
                  {photo.caption && (
                    <p className="text-[10px] text-white font-body truncate flex-1 mr-2">{photo.caption}</p>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-white hover:text-destructive shrink-0"
                    onClick={(e) => { e.stopPropagation(); handleDelete(photo); }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setLightboxUrl(null)}
        >
          <img src={lightboxUrl} alt="Full size" className="max-w-full max-h-full rounded-lg object-contain" />
        </div>
      )}
    </div>
  );
};

export default TripGalleryTab;
