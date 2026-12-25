import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  async rewrites() {
    return [
      // API → Spring Boot
      {
        source: "/api/:path*",
        destination: "http://localhost:8080/api/:path*",
      },

      {
        source: "/logout",
        destination: "http://localhost:8080/logout",
      },
    ];
  },
};

export default nextConfig;
