import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const remotePatterns =
  supabaseUrl != null && supabaseUrl.length > 0
    ? (() => {
        try {
          const host = new URL(supabaseUrl).hostname;
          return [
            {
              protocol: "https" as const,
              hostname: host,
              pathname: "/storage/v1/object/public/upload-images/**",
            },
          ];
        } catch {
          return [];
        }
      })()
    : [];

const nextConfig: NextConfig = {
  images: {
    remotePatterns,
  },
};

export default nextConfig;
