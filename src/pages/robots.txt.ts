import { absolute } from "@/constants/me";
export function GET() {
  return new Response(
    `User-agent: *
Allow: /

Sitemap: ${absolute("/sitemap.xml")}
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  );
}
