import { Eye, Download, ShieldCheck, Trash2 } from 'lucide-react';
import { formatShortDate, formatShortDateTime } from '@/lib/format';

const TH =
  'px-5 py-4 font-semibold text-[12px] uppercase tracking-wide text-[var(--ff-text-2)]';

function StatusBadge({ revoked, expired }) {
  if (revoked) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--ff-loss-soft)] text-[var(--ff-loss)]">
        Revoked
      </span>
    );
  }
  if (expired) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--ff-warning-soft)] text-[var(--ff-on-warning-soft)]">
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]">
      Active
    </span>
  );
}

export default function CertificatesTable({ certificates, onViewDetails, onDelete }) {
  return (
    <div className="ff-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto px-2">
        <table className="w-full text-[13px] text-left whitespace-nowrap">
          <thead>
            <tr className="border-b border-[var(--ff-border)]">
              <th className={TH}>Certificate ID</th>
              <th className={TH}>Student</th>
              <th className={TH}>Course</th>
              <th className={TH}>Hours</th>
              <th className={TH}>Completed</th>
              <th className={TH}>Issued</th>
              <th className={TH}>Valid through</th>
              <th className={TH}>Status</th>
              <th className={`${TH} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium">
            {certificates.map((cert) => (
              <tr
                key={cert.id}
                className="hover:bg-[var(--ff-hover)] group transition-colors"
              >
                <td className="px-4 py-2.5">
                  <span className="font-mono text-[var(--ff-text-1)]">
                    {cert.certificateId}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="font-semibold text-[var(--ff-text-1)]">
                    {cert.studentName}
                  </div>
                  <div className="text-[11px] text-[var(--ff-text-3)] font-normal">#{cert.userId}</div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="text-[var(--ff-text-1)]">{cert.courseTitle}</div>
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {cert.courseHours}h
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {formatShortDate(cert.completionDate)}
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {formatShortDateTime(cert.issuedAt)}
                </td>
                <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                  {cert.expiresAt ? formatShortDate(cert.expiresAt) : '—'}
                  {cert.validityYears === 5 && (
                    <span className="ml-1 text-[11px] text-[var(--ff-link)]">(add-on)</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <StatusBadge revoked={cert.revoked} expired={cert.expired} />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onViewDetails(cert)}
                      className="w-8 h-8 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center"
                      title="View details"
                      aria-label="View"
                    >
                      <Eye className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                    </button>
                    {cert.pdfUrl && (
                      <a
                        href={cert.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-8 h-8 rounded-lg bg-[var(--ff-profit-soft)] hover:bg-[var(--ff-profit-soft)] transition-colors flex items-center justify-center"
                        title="Download PDF"
                        aria-label="Download PDF"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--ff-profit)]" />
                      </a>
                    )}
                    <a
                      href={cert.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-8 h-8 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] transition-colors flex items-center justify-center"
                      title="Open verification page"
                      aria-label="Verify"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--ff-text-2)]" />
                    </a>
                    <button
                      onClick={() => onDelete(cert)}
                      className="w-8 h-8 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center"
                      title="Delete certificate"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
