import React from 'react';
import StatusBadge from './StatusBadge';

const Timeline = ({ history }) => {
  if (!history || history.length === 0) {
    return <p className="text-muted">No status history available.</p>;
  }

  // Format date
  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getActorLabel = (actor) => {
    if (!actor) return 'System';
    const roleLabels = {
      admin: 'Health Admin',
      restaurant: 'Restaurant Owner',
      user: 'Citizen',
    };
    return `${actor.name} (${roleLabels[actor.role] || actor.role})`;
  };

  return (
    <div className="timeline-container">
      {history.map((event, index) => {
        const isActive = index === history.length - 1;
        return (
          <div key={event.id} className={`timeline-item ${isActive ? 'active' : ''}`}>
            <div className="timeline-dot"></div>
            <div className="timeline-content">
              <div className="timeline-status-row">
                <span className="timeline-title">
                  {event.from_status ? (
                    <>
                      Transition from <span style={{ textTransform: 'capitalize', color: 'var(--text-muted)' }}>{event.from_status.replace('_', ' ')}</span> to{' '}
                    </>
                  ) : (
                    'Complaint Filed: '
                  )}
                </span>
                <StatusBadge status={event.to_status} />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.1rem', flexWrap: 'wrap' }}>
                <span className="timeline-time">{formatDate(event.created_at)}</span>
                <span style={{ color: 'var(--border-color)' }}>|</span>
                <span className="timeline-actor">By: {getActorLabel(event.actor)}</span>
              </div>
              {event.notes && <div className="timeline-notes">{event.notes}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Timeline;
