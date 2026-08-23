import React from 'react';

const StatusBadge = ({ status }) => {
  const getLabel = (s) => {
    switch (s) {
      case 'submitted':
        return 'Submitted';
      case 'under_review':
        return 'Under Review';
      case 'action_taken':
        return 'Action Taken';
      case 'dismissed':
        return 'Dismissed';
      case 'cancelled':
        return 'Cancelled';
      case 'closed':
        return 'Closed';
      default:
        return s;
    }
  };

  return (
    <span className={`status-badge ${status}`}>
      <span className="status-badge-dot"></span>
      {getLabel(status)}
    </span>
  );
};

export default StatusBadge;
