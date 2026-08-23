import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import EvidenceViewer from '../components/EvidenceViewer';
import {
  ArrowLeft,
  Calendar,
  AlertTriangle,
  Send,
  CheckCircle,
  FileText,
  MessageSquare,
  Lock,
  Upload,
  User,
  ExternalLink
} from 'lucide-react';

const ComplaintDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [restaurantHistory, setRestaurantHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Restaurant Response Form State
  const [responseText, setResponseText] = useState('');
  const [responseFiles, setResponseFiles] = useState([]);
  const [responsePreviews, setResponsePreviews] = useState([]);
  const [responseError, setResponseError] = useState('');

  // Admin Action Form State
  const [adminActionType, setAdminActionType] = useState(null); // 'dismissed', 'action_taken', 'cancelled'
  const [adminNotes, setAdminNotes] = useState('');
  const [adminError, setAdminError] = useState('');

  useEffect(() => {
    fetchComplaintDetails();
  }, [id]);

  const fetchComplaintDetails = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/complaints/${id}`);
      if (response.data.success) {
        setComplaint(response.data.data);
        
        // If logged in user is admin, fetch restaurant's historical complaint records
        if (user && user.role === 'admin') {
          fetchRestaurantHistory(response.data.data.restaurant_id);
        }
      }
    } catch (error) {
      console.error('Error fetching complaint details:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRestaurantHistory = async (restaurantId) => {
    try {
      const response = await api.get(`/complaints/restaurants/${restaurantId}/history`);
      if (response.data.success) {
        setRestaurantHistory(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching restaurant history:', error);
    }
  };

  // User Action: Cancel
  const handleCancelComplaint = async () => {
    if (!window.confirm('Are you sure you want to cancel this complaint? This action cannot be undone.')) {
      return;
    }

    setActionLoading(true);
    try {
      const response = await api.patch(`/complaints/${id}/cancel`);
      if (response.data.success) {
        fetchComplaintDetails();
      }
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to cancel complaint.');
    } finally {
      setActionLoading(false);
    }
  };

  // Restaurant Action: Submit Response
  const handleResponseFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + responseFiles.length > 5) {
      setResponseError('You can upload a maximum of 5 evidence files.');
      return;
    }

    const validFiles = [];
    const previews = [];

    files.forEach(file => {
      if (file.size > 5 * 1024 * 1024) {
        setResponseError('Each file must be less than 5MB.');
        return;
      }
      validFiles.push(file);
      previews.push(URL.createObjectURL(file));
    });

    setResponseFiles(prev => [...prev, ...validFiles]);
    setResponsePreviews(prev => [...prev, ...previews]);
  };

  const removeResponseFile = (index) => {
    setResponseFiles(prev => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(responsePreviews[index]);
    setResponsePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleResponseSubmit = async (e) => {
    e.preventDefault();
    setResponseError('');

    if (!responseText.trim()) {
      setResponseError('Response text is required.');
      return;
    }

    setActionLoading(true);

    try {
      const formData = new FormData();
      formData.append('response_text', responseText);
      responseFiles.forEach(file => {
        formData.append('evidence', file);
      });

      const response = await api.post(`/complaints/${id}/response`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setResponseText('');
        setResponseFiles([]);
        setResponsePreviews([]);
        fetchComplaintDetails();
      }
    } catch (error) {
      setResponseError(error.response?.data?.error || 'Failed to submit response.');
    } finally {
      setActionLoading(false);
    }
  };

  // Admin Action: Resolve
  const handleAdminActionSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');

    if (!adminActionType) {
      setAdminError('Please select a resolution action.');
      return;
    }
    if (!adminNotes.trim()) {
      setAdminError('Decision explanation notes are required.');
      return;
    }

    setActionLoading(true);

    try {
      const response = await api.patch(`/complaints/${id}/action`, {
        action: adminActionType,
        notes: adminNotes,
      });

      if (response.data.success) {
        setAdminActionType(null);
        setAdminNotes('');
        fetchComplaintDetails();
      }
    } catch (error) {
      setAdminError(error.response?.data?.error || 'Failed to apply inspector action.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '5rem 0' }}>Loading complaint details...</div>;
  }

  if (!complaint) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem 0' }}>
        <p className="text-muted">Complaint not found or you do not have permission to view it.</p>
        <Link to="/" className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>
          Back to Dashboard
        </Link>
      </div>
    );
  }

  // Calculate repeat offender warning (admin only)
  const previousComplaintsCount = restaurantHistory ? restaurantHistory.complaints.length - 1 : 0;
  const isRepeatOffender = previousComplaintsCount >= 1; // already has at least 1 other complaint

  return (
    <div>
      {/* Back link */}
      <div style={{ marginBottom: '1.5rem' }}>
        <button
          onClick={() => {
            if (user?.role === 'admin') navigate('/admin');
            else if (user?.role === 'restaurant') navigate('/restaurant');
            else navigate('/dashboard');
          }}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.95rem' }}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <span className="category-tag" style={{ marginBottom: '0.5rem' }}>{complaint.category.replace('_', ' ')}</span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Complaint: {complaint.restaurant.name}</h1>
          <div style={{ display: 'flex', gap: '1.5rem', color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Calendar size={14} />
              Filed {new Date(complaint.created_at).toLocaleDateString()}
            </span>
            {user?.role === 'admin' && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <User size={14} />
                Complainant: {complaint.user?.name} ({complaint.user?.email})
              </span>
            )}
            <span>Address: {complaint.restaurant.address}</span>
          </div>
        </div>
        <StatusBadge status={complaint.status} />
      </div>

      {/* Repeat Offender Alert (Admin Only) */}
      {user?.role === 'admin' && isRepeatOffender && (
        <div className="alert-box warning" style={{ marginBottom: '2rem' }}>
          <AlertTriangle size={24} />
          <div>
            <span style={{ fontWeight: 700 }}>Repeat Offender Warning!</span> This business has{' '}
            <span style={{ fontWeight: 700 }}>{previousComplaintsCount} other</span> complaint(s) filed in our database.{' '}
            <a href={`#history`} style={{ color: 'inherit', textDecoration: 'underline', fontWeight: 600 }}>View historical cases below</a>.
          </div>
        </div>
      )}

      {/* Detail grids split screen */}
      <div className="admin-split">
        {/* Left Side - Details & Evidence */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Complaint Details Card */}
          <div className="section-card">
            <h2 className="section-title">
              <FileText size={20} color="var(--primary)" />
              Citizen Report
            </h2>
            <p style={{ lineHeight: '1.6', fontSize: '1rem', whiteSpace: 'pre-wrap' }}>{complaint.description}</p>
            
            <div style={{ marginTop: '1.5rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Attached Evidence Photos</h3>
              <EvidenceViewer urls={complaint.evidence_urls} />
            </div>
          </div>

          {/* Restaurant Response Card */}
          <div className="section-card">
            <h2 className="section-title">
              <MessageSquare size={20} color="var(--accent)" />
              Restaurant Response
            </h2>
            
            {complaint.responses.length > 0 ? (
              <div>
                <p style={{ lineHeight: '1.6', fontSize: '1rem', whiteSpace: 'pre-wrap' }}>
                  {complaint.responses[0].response_text}
                </p>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  Submitted on {new Date(complaint.responses[0].created_at).toLocaleString()}
                </div>
                {complaint.responses[0].evidence_urls?.length > 0 && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Response Counter-Evidence</h3>
                    <EvidenceViewer urls={complaint.responses[0].evidence_urls} />
                  </div>
                )}
              </div>
            ) : user?.role === 'restaurant' && (complaint.status === 'submitted' || complaint.status === 'under_review') ? (
              // Respondent Box
              <form onSubmit={handleResponseSubmit}>
                {responseError && (
                  <div className="alert-box warning">
                    <AlertCircle size={20} />
                    <span>{responseError}</span>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Submit Your Response</label>
                  <textarea
                    className="form-textarea"
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder="Provide your defense, explanation, or actions taken to resolve this complaint. You can only respond once..."
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label">Upload Counter-Evidence (Optional)</label>
                  <div className="file-upload-zone" onClick={() => document.getElementById('resp-evidence-input').click()}>
                    <Upload size={20} color="var(--text-muted)" style={{ margin: '0 auto 0.25rem' }} />
                    <p className="file-upload-text" style={{ fontSize: '0.8rem' }}>Upload files to support your response (Max 5)</p>
                  </div>
                  <input
                    id="resp-evidence-input"
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleResponseFileChange}
                    style={{ display: 'none' }}
                  />

                  {responsePreviews.length > 0 && (
                    <div className="file-preview-list">
                      {responsePreviews.map((preview, index) => (
                        <div key={index} className="file-preview-item">
                          <img src={preview} alt="preview" />
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); removeResponseFile(index); }}
                            style={{
                              position: 'absolute',
                              top: '2px',
                              right: '2px',
                              background: 'rgba(0,0,0,0.7)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '50%',
                              width: '18px',
                              height: '18px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              fontSize: '10px'
                            }}
                          >
                            &times;
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button type="submit" className="btn btn-accent" disabled={actionLoading}>
                  {actionLoading ? 'Submitting...' : 'Submit Official Response'}
                </button>
              </form>
            ) : (
              <p className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                <Lock size={16} />
                No response has been submitted yet by the restaurant.
              </p>
            )}
          </div>
        </div>

        {/* Right Side - Timeline & Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Complaint Timeline Card */}
          <div className="section-card">
            <h2 className="section-title">
              <CheckCircle size={20} color="var(--primary)" />
              Resolution Timeline
            </h2>
            <Timeline history={complaint.history} />
          </div>

          {/* User Cancellation Action */}
          {user?.role === 'user' && complaint.status === 'submitted' && (
            <div className="section-card" style={{ borderColor: 'rgba(244, 63, 94, 0.2)' }}>
              <h2 className="section-title" style={{ color: '#fb7185' }}>
                <AlertTriangle size={20} />
                Cancel Complaint
              </h2>
              <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                If this complaint was filed by mistake, you can cancel it now. This is only possible while the status remains "Submitted".
              </p>
              <button
                className="btn btn-danger"
                style={{ width: '100%' }}
                onClick={handleCancelComplaint}
                disabled={actionLoading}
              >
                {actionLoading ? 'Cancelling...' : 'Cancel This Complaint'}
              </button>
            </div>
          )}

          {/* Admin Decision Action Panel */}
          {user?.role === 'admin' && complaint.status !== 'closed' && (
            <div className="section-card" style={{ border: '1px solid var(--border-color-glow)' }}>
              <h2 className="section-title" style={{ color: 'var(--primary)' }}>
                <Shield size={20} />
                Inspector Decision Panel
              </h2>
              <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>
                Review citizen and restaurant evidence side-by-side, choose a resolution, and document the regulatory outcome.
              </p>
              {adminError && (
                <div className="alert-box warning">
                  <AlertCircle size={20} />
                  <span>{adminError}</span>
                </div>
              )}
              <form onSubmit={handleAdminActionSubmit}>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                  <button
                    type="button"
                    className={`btn ${adminActionType === 'dismissed' ? 'btn-secondary' : 'btn-secondary'}`}
                    style={{
                      flex: 1,
                      padding: '0.5rem',
                      fontSize: '0.8rem',
                      borderColor: adminActionType === 'dismissed' ? 'var(--accent)' : 'var(--border-color)',
                      color: adminActionType === 'dismissed' ? 'var(--accent)' : 'var(--text-muted)'
                    }}
                    onClick={() => setAdminActionType('dismissed')}
                  >
                    Dismiss Case
                  </button>
                  <button
                    type="button"
                    className={`btn ${adminActionType === 'action_taken' ? 'btn-secondary' : 'btn-secondary'}`}
                    style={{
                      flex: 1,
                      padding: '0.5rem',
                      fontSize: '0.8rem',
                      borderColor: adminActionType === 'action_taken' ? '#fb7185' : 'var(--border-color)',
                      color: adminActionType === 'action_taken' ? '#fb7185' : 'var(--text-muted)'
                    }}
                    onClick={() => setAdminActionType('action_taken')}
                  >
                    Mark Action Taken
                  </button>
                  <button
                    type="button"
                    className={`btn ${adminActionType === 'cancelled' ? 'btn-secondary' : 'btn-secondary'}`}
                    style={{
                      flex: 1,
                      padding: '0.5rem',
                      fontSize: '0.8rem',
                      borderColor: adminActionType === 'cancelled' ? 'var(--text-muted)' : 'var(--border-color)',
                      color: adminActionType === 'cancelled' ? 'var(--text-muted)' : 'var(--text-muted)'
                    }}
                    onClick={() => setAdminActionType('cancelled')}
                  >
                    Cancel Spam
                  </button>
                </div>

                {adminActionType && (
                  <div style={{ animation: 'fadeIn 0.2s ease' }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.85rem' }}>
                        Required Decision Explanation Notes
                      </label>
                      <textarea
                        className="form-textarea"
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        placeholder={`Explain the rationale for ${adminActionType.replace('_', ' ')}...`}
                        style={{ minHeight: '80px', fontSize: '0.85rem' }}
                        required
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', fontSize: '0.85rem', padding: '0.6rem' }} disabled={actionLoading}>
                      {actionLoading ? 'Applying...' : 'Confirm Inspector Decision'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Repeat Offender History Table (Admin Only) */}
      {user?.role === 'admin' && restaurantHistory && (
        <div id="history" className="section-card" style={{ marginTop: '2rem' }}>
          <h2 className="section-title">
            <AlertTriangle size={20} color="#fb7185" />
            Repeat Offender Logs: {complaint.restaurant.name}
          </h2>
          <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
            Historical cases filed in the system for this specific business. Repeat violations warrant escalation warnings.
          </p>

          <div className="custom-table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Date Filed</th>
                  <th>Complainant</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Final Resolution Note</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody>
                {restaurantHistory.complaints.map((c) => {
                  // Find the resolution history item if closed
                  const resolutionEvent = c.history.find(h => ['dismissed', 'action_taken', 'cancelled'].includes(h.to_status));
                  
                  return (
                    <tr key={c.id} style={{ background: c.id === complaint.id ? 'rgba(99,102,241,0.06)' : 'none' }}>
                      <td>{new Date(c.created_at).toLocaleDateString()}</td>
                      <td>{c.user ? c.user.name : 'Unknown'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{c.category.replace('_', ' ')}</td>
                      <td><StatusBadge status={c.status} /></td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: '250px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {resolutionEvent ? resolutionEvent.notes : 'N/A'}
                      </td>
                      <td>
                        <Link to={`/complaints/${c.id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: 'var(--primary)', textDecoration: 'none', fontSize: '0.8rem' }}>
                          View <ExternalLink size={12} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComplaintDetail;
