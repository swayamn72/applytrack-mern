import { Link } from 'react-router-dom';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { formatDate } from '../utils/format';

export default function StatsPanel({ stats }) {
  if (!stats) return null;
  return (
    <section className="stats">
      <div className="stat-cards">
        <div className="stat-card">
          <span className="stat-value">{stats.total}</span>
          <span className="stat-label">Total</span>
        </div>
        {STATUSES.map((s) => (
          <div key={s} className={`stat-card stat-${s}`}>
            <span className="stat-value">{stats.byStatus[s]}</span>
            <span className="stat-label">{STATUS_LABELS[s]}</span>
          </div>
        ))}
        <div className="stat-card">
          <span className="stat-value">{stats.responseRate}%</span>
          <span className="stat-label">Response rate</span>
        </div>
      </div>
      {stats.upcomingFollowUps.length > 0 && (
        <div className="followups">
          <strong>Follow-ups due this week:</strong>{' '}
          {stats.upcomingFollowUps.map((a, i) => (
            <span key={a.id}>
              {i > 0 && ', '}
              <Link to={`/applications/${a.id}/edit`}>{a.company}</Link> ({formatDate(a.followUpDate)})
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
