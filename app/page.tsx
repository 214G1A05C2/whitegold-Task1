export default function Home() {
  return (
    <main>
      <h1>White &amp; Gold Leads API</h1>
      <p>This service exposes a REST API for managing real estate leads.</p>
      <ul>
        <li><code>POST /api/leads</code> — create a lead</li>
        <li><code>GET /api/leads</code> — list leads (status, source, page, limit)</li>
        <li><code>GET /api/leads/:id</code> — get a lead</li>
        <li><code>PATCH /api/leads/:id</code> — update status / add note</li>
      </ul>
      <p>All <code>/api/leads*</code> requests require an <code>x-api-key</code> header.</p>
    </main>
  );
}
