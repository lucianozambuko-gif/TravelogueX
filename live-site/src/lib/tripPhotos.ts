import { supabase } from "@/integrations/supabase/client";

export const MAX_TRIP_PHOTOS = 10;

export type DraftPhoto = {
  key: string;
  file: Blob;
  preview: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
};

/** Shrink phone photos (often 4-12 MB) to max 1600px JPEG so uploads are quick on mobile data. */
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob ?? file;
  } catch {
    return file; // older browsers: upload the original
  }
}

/** Asks the browser for the device's position. Resolves null if refused or unavailable. */
export function getCurrentPosition(): Promise<{ latitude: number; longitude: number } | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

export const mapLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

/** Uploads the drafted photos and links them to the trip. Returns how many failed. */
export async function uploadTripPhotos(userId: string, tripId: string, photos: DraftPhoto[]): Promise<number> {
  let failed = 0;
  for (const [i, p] of photos.entries()) {
    const path = `${userId}/${tripId}/${Date.now()}-${i}.jpg`;
    const { error: upErr } = await supabase.storage.from("trip-gallery").upload(path, p.file, { contentType: "image/jpeg" });
    if (upErr) { failed++; continue; }
    const { data: url } = supabase.storage.from("trip-gallery").getPublicUrl(path);
    const { error } = await supabase.from("trip_gallery").insert({
      user_id: userId,
      trip_id: tripId,
      photo_url: url.publicUrl,
      location: p.location.trim() || null,
      latitude: p.latitude,
      longitude: p.longitude,
      sort_order: i,
    });
    if (error) failed++;
  }
  return failed;
}
