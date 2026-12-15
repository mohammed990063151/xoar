import type { JsonLdNode } from "@/lib/seo/structured-data";

/** Server-rendered JSON-LD. `<` is escaped so CMS text can never close the script tag. */
export function JsonLd({ data }: { readonly data: JsonLdNode }): React.ReactElement {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
