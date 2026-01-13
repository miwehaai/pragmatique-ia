import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Hook to generate a signed URL for a private Supabase Storage file
 * @param publicUrl - The public URL of the file (contains bucket and path info)
 * @param expiresIn - Expiration time in seconds (default: 3600 = 1 hour)
 */
export function useSignedUrl(publicUrl: string | null, expiresIn = 3600) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicUrl) {
      setSignedUrl(null);
      return;
    }

    const generateSignedUrl = async () => {
      setLoading(true);
      setError(null);

      try {
        // Extract bucket and path from the public URL
        // URL format: https://xxx.supabase.co/storage/v1/object/public/bucket-name/path/to/file
        const urlParts = publicUrl.split("/storage/v1/object/public/");
        if (urlParts.length !== 2) {
          // Not a Supabase storage URL, use as-is
          setSignedUrl(publicUrl);
          setLoading(false);
          return;
        }

        const pathParts = urlParts[1].split("/");
        const bucketName = pathParts[0];
        const filePath = pathParts.slice(1).join("/");

        const { data, error: signError } = await supabase.storage
          .from(bucketName)
          .createSignedUrl(filePath, expiresIn);

        if (signError) {
          console.error("Error generating signed URL:", signError);
          setError(signError.message);
          // Fallback to original URL
          setSignedUrl(publicUrl);
        } else {
          setSignedUrl(data.signedUrl);
        }
      } catch (err) {
        console.error("Error parsing URL:", err);
        setError("Failed to generate signed URL");
        setSignedUrl(publicUrl);
      } finally {
        setLoading(false);
      }
    };

    generateSignedUrl();
  }, [publicUrl, expiresIn]);

  return { signedUrl, loading, error };
}

/**
 * Utility function to get a signed URL (non-hook version for event handlers)
 */
export async function getSignedUrl(publicUrl: string, expiresIn = 3600): Promise<string> {
  try {
    const urlParts = publicUrl.split("/storage/v1/object/public/");
    if (urlParts.length !== 2) {
      return publicUrl;
    }

    const pathParts = urlParts[1].split("/");
    const bucketName = pathParts[0];
    const filePath = pathParts.slice(1).join("/");

    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      console.error("Error generating signed URL:", error);
      return publicUrl;
    }

    return data.signedUrl;
  } catch (err) {
    console.error("Error parsing URL:", err);
    return publicUrl;
  }
}
