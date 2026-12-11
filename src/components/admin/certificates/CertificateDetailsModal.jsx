import { Download, ShieldCheck } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { formatShortDate, formatShortDateTime } from '@/lib/format';

function Row({ label, value, mono }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-[var(--ff-border)] last:border-0">
      <span className="text-sm text-[var(--ff-text-2)]">{label}</span>
      <span
        className={`text-sm text-right text-[var(--ff-text-1)] ${
          mono ? 'font-mono' : 'font-medium'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function CertificateDetailsModal({ certificate, onClose }) {
  const c = certificate;
  return (
    <Modal isOpen onClose={onClose} title="Certificate details">
      <div className="space-y-1">
        <Row label="Certificate ID" value={c.certificateId} mono />
        <Row
          label="Status"
          value={
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                c.revoked
                  ? 'bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]'
                  : c.expired
                    ? 'bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]'
                    : 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
              }`}
            >
              {c.revoked ? 'Revoked' : c.expired ? 'Expired' : 'Active'}
            </span>
          }
        />
        <Row label="Student" value={c.studentName} />
        <Row label="User ID" value={c.userId} mono />
        <Row label="Course" value={c.courseTitle} />
        <Row label="Course ID" value={c.courseId} mono />
        <Row label="Course hours" value={`${c.courseHours}h`} />
        <Row label="Completed on" value={formatShortDate(c.completionDate)} />
        <Row label="Issued on" value={formatShortDateTime(c.issuedAt)} />
        <Row
          label="Valid through"
          value={
            c.expiresAt
              ? `${formatShortDate(c.expiresAt)} (${c.validityYears === 5 ? '5 years, add-on' : `${c.validityYears} years`})`
              : 'Set when the student next opens it'
          }
        />
      </div>

      <div className="flex items-center gap-3 mt-5">
        {c.pdfUrl && (
          <a
            href={c.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] transition-colors text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </a>
        )}
        <a
          href={c.verifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ff-sunken)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-hover)] transition-colors text-sm font-medium"
        >
          <ShieldCheck className="w-4 h-4" />
          Verify page
        </a>
      </div>
    </Modal>
  );
}
