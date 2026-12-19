/** The CMS editor (served by the gateway, behind the admin login), shown inside the dashboard. */
export default function Pages() {
  return (
    <iframe
      src="/admin/_cms/editor"
      title="Website pages"
      style={{ display: 'block', width: '100%', height: 'calc(100dvh - 110px)', minHeight: 520, border: 0, background: 'transparent' }}
    />
  );
}
