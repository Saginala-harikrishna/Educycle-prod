import AdminPageHeader from '../components/AdminPageHeader'

export default function AdminReportsPage() {
  return (
    <>
      <AdminPageHeader eyebrow="TRUST & SAFETY" title="Reports" description="Review reports submitted by marketplace members." />
      <section className="admin-panel admin-unavailable-panel" role="status">
        <span className="admin-unavailable-mark" aria-hidden="true">!</span>
        <div>
          <h2>Report review is not connected yet</h2>
          <p>The backend currently provides a report total, but does not expose an endpoint to list or update individual reports. Add an admin reports API to enable moderation here.</p>
        </div>
      </section>
    </>
  )
}