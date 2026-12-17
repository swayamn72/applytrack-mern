import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { formatDate } from '../utils/format';

export default function ApplicationTable({ items, onStatusChange, onDelete, busyId }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Company</th>
            <th>Role</th>
            <th>Status</th>
            <th>Applied</th>
            <th>Follow-up</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {items.map((app) => (
            <tr key={app.id}>
              <td>
                <strong>{app.company}</strong>
                {app.location && <div className="muted small">{app.location}</div>}
              </td>
              <td>
                {app.jobUrl ? <a href={app.jobUrl} target="_blank" rel="noreferrer">{app.role}</a> : app.role}
              </td>
              <td>
                <StatusBadge status={app.status} />
                <select
                  aria-label={`Change status for ${app.company}`}
                  className="status-select"
                  value={app.status}
                  disabled={busyId === app.id}
                  onChange={(e) => onStatusChange(app, e.target.value)}
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                </select>
              </td>
              <td>{formatDate(app.appliedDate)}</td>
              <td>{formatDate(app.followUpDate)}</td>
              <td className="actions">
                <Link to={`/applications/${app.id}/edit`} className="btn btn-small">Edit</Link>
                <button
                  type="button"
                  className="btn btn-small btn-danger"
                  disabled={busyId === app.id}
                  onClick={() => onDelete(app)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
