/**
 * Reusable JSON-LD structured data component.
 * Renders a <script type="application/ld+json"> tag with sanitized output.
 *
 * Usage:
 *   <JsonLd data={schemaObject} />
 *   <JsonLd data={[schema1, schema2]} />  // multiple schemas
 */

interface JsonLdProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any> | Record<string, any>[];
}

export default function JsonLd({ data }: JsonLdProps) {
  const jsonString = JSON.stringify(data)
    // Prevent XSS via </script> injection
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonString }}
    />
  );
}
