import { Link } from 'react-router-dom';

const PrivacyPolicy = () => (
  <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '48px 24px' }}>
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--primary)', textDecoration: 'none', marginBottom: 24 }}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>Privacy Policy</h1>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Last updated: January 2025 — Effective under the Digital Personal Data Protection Act 2023 (DPDPA)</p>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '32px 36px', lineHeight: 1.7 }}>
        {[
          {
            title: '1. Data Controller',
            body: 'Auushadh Healthcare Solutions Private Limited ("we", "us", "our") is the Data Fiduciary under the DPDPA 2023. Registered in India. Contact: privacy@auushadh.in',
          },
          {
            title: '2. Data We Collect',
            body: 'We collect: (a) identity data — name, email, phone, medical licence number; (b) patient data — name, date of birth, contact, medical history and prescription records entered by registered doctors; (c) usage data — login timestamps, IP address, browser type; (d) payment data — processed via PCI-DSS compliant third parties; we do not store card numbers.',
          },
          {
            title: '3. Lawful Basis & Consent',
            body: 'We process personal data on the basis of consent and legitimate interest. Patients provide consent before a doctor can create a prescription record. Consent is time-stamped and versioned. You may withdraw consent at any time by contacting us — withdrawal does not affect lawfulness of prior processing.',
          },
          {
            title: '4. Your Rights (DPDPA 2023)',
            body: 'You have the right to: (a) access a copy of your personal data; (b) correct inaccurate personal data; (c) erase your personal data (right to be forgotten) — subject to retention obligations under applicable law; (d) nominate a person to exercise these rights on your behalf in case of death or incapacity; (e) file a complaint with the Data Protection Board of India.',
          },
          {
            title: '5. Data Retention',
            body: 'Prescription records are retained for a minimum of 5 years as required under the Drugs and Cosmetics Act 1940. Other personal data is retained for the duration of the account and deleted within 90 days of account closure, unless a longer period is required by law.',
          },
          {
            title: '6. Data Security',
            body: 'We use AES-256 encryption at rest, TLS 1.3 in transit, role-based access control, audit logging of all data access events, and regular penetration testing. Prescription PDFs are stored in private S3 buckets with signed URLs expiring after 1 hour.',
          },
          {
            title: '7. Data Sharing',
            body: 'We do not sell your data. We share data only with: (a) Data Processors acting under written agreements (cloud hosting, email delivery); (b) Regulators and law enforcement where required by law; (c) Healthcare providers at the explicit direction of the treating doctor.',
          },
          {
            title: '8. Cross-Border Transfers',
            body: 'Patient health data is stored on servers located in India (AWS ap-south-1). Backups may be stored in additional Indian regions. No cross-border transfer of identifiable patient data occurs without explicit consent.',
          },
          {
            title: '9. Cookies & Analytics',
            body: 'We use only strictly necessary cookies (authentication, CSRF protection). We do not use advertising cookies or third-party analytics trackers that transmit personal data externally.',
          },
          {
            title: '10. Contact & Grievance Officer',
            body: 'Privacy Officer: legal@auushadh.in | Address: [Registered Office Address] | Response time: We aim to respond to all privacy requests within 72 hours and resolve them within 30 days.',
          },
        ].map(s => (
          <div key={s.title} style={{ marginBottom: 28 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{s.title}</h2>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{s.body}</p>
          </div>
        ))}
      </div>

      <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 24 }}>
        Auushadh Healthcare Solutions Pvt Ltd · CIN: XXXXXXXXXXXXXXXX · privacy@auushadh.in
      </p>
    </div>
  </div>
);

export default PrivacyPolicy;
