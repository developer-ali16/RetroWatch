import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import StatusBadge from '../components/StatusBadge';
import { AlertTriangle, Plus, FileText, Upload, X, AlertCircle } from 'lucide-react';

const UserDashboard = () => {
  const [complaints, setComplaints] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [showForm, setShowForm] = useState(false);
  const [restaurantId, setRestaurantId] = useState('');
  const [category, setCategory] = useState('hygiene');
  const [description, setDescription] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [evidencePreviews, setEvidencePreviews] = useState([]);
  
  const [formError, setFormError] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    fetchComplaints();
    fetchRestaurants();
  }, []);

  const fetchComplaints = async () => {
    try {
      const response = await api.get('/complaints');
      if (response.data.success) {
        setComplaints(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching complaints:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRestaurants = async () => {
    try {
      const response = await api.get('/complaints/restaurants');
      if (response.data.success) {
        setRestaurants(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching restaurants:', error);
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    
    // Validate size and count
    if (files.length + evidenceFiles.length > 5) {
      setFormError('You can upload a maximum of 5 evidence files.');
      return;
    }

    const validFiles = [];
    const previews = [];

    files.forEach(file => {
      if (file.size > 5 * 1024 * 1024) {
        setFormError('Each file must be less than 5MB.');
        return;
      }
      validFiles.push(file);
      previews.push(URL.createObjectURL(file));
    });

    setEvidenceFiles(prev => [...prev, ...validFiles]);
    setEvidencePreviews(prev => [...prev, ...previews]);
  };

  const removeFile = (index) => {
    setEvidenceFiles(prev => prev.filter((_, i) => i !== index));
    // Revoke object URL to avoid leaks
    URL.revokeObjectURL(evidencePreviews[index]);
    setEvidencePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!restaurantId) {
      setFormError('Please select a restaurant.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please provide a detailed description.');
      return;
    }

    setSubmitLoading(true);

    try {
      // Form Data is required for file uploads
      const formData = new FormData();
      formData.append('restaurant_id', restaurantId);
      formData.append('category', category);
      formData.append('description', description);
      
      evidenceFiles.forEach(file => {
        formData.append('evidence', file);
      });

      const response = await api.post('/complaints', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        // Reset form
        setRestaurantId('');
        setCategory('hygiene');
        setDescription('');
        setEvidenceFiles([]);
        setEvidencePreviews([]);
        setShowForm(false);
        // Refresh list
        fetchComplaints();
      }
    } catch (error) {
      setFormError(error.response?.data?.error || 'Failed to submit complaint.');
    } finally {
      setSubmitLoading(false);
    }
  };

  const formatCategory = (cat) => {
    return cat.replace('_', ' ');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 className="page-title">Citizen Dashboard</h1>
          <p className="page-subtitle">File complaints and track resolution progress transparently.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? <X size={18} /> : <Plus size={18} />}
          {showForm ? 'Cancel New Complaint' : 'File A Complaint'}
        </button>
      </div>

      {showForm && (
        <div className="section-card" style={{ animation: 'fadeIn 0.3s ease' }}>
          <h2 className="section-title">
            <AlertTriangle size={20} color="var(--primary)" />
            Submit New Restaurant Complaint
          </h2>
          {formError && (
            <div className="alert-box warning">
              <AlertCircle size={20} />
              <span>{formError}</span>
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Select Restaurant</label>
              <select
                className="form-select"
                value={restaurantId}
                onChange={(e) => setRestaurantId(e.target.value)}
                required
              >
                <option value="">-- Choose Restaurant --</option>
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.address}) {r.verified ? '✓ Verified' : '(Unverified Claim)'}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Complaint Category</label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                <option value="hygiene">Hygiene & Cleanliness</option>
                <option value="food_quality">Food Quality & Under-cooking</option>
                <option value="false_advertising">False Advertising / Over-charging</option>
                <option value="other">Other Violation</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Detailed Description of Incident</label>
              <textarea
                className="form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe exactly what happened, when, and any conversations you had with staff..."
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label className="form-label">Evidence Photos (Max 5)</label>
              <div className="file-upload-zone" onClick={() => document.getElementById('evidence-upload-input').click()}>
                <Upload size={24} color="var(--text-muted)" style={{ margin: '0 auto' }} />
                <p className="file-upload-text">Click or drag images to upload evidence</p>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(Supports JPEG, PNG, WEBP. Max 5MB per file)</span>
              </div>
              <input
                id="evidence-upload-input"
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              
              {evidencePreviews.length > 0 && (
                <div className="file-preview-list">
                  {evidencePreviews.map((preview, index) => (
                    <div key={index} className="file-preview-item">
                      <img src={preview} alt="preview" />
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeFile(index); }}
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

            <button type="submit" className="btn btn-primary" disabled={submitLoading}>
              {submitLoading ? 'Submitting Complaint...' : 'Submit Complaint'}
            </button>
          </form>
        </div>
      )}

      <div className="section-card">
        <h2 className="section-title">
          <FileText size={20} color="var(--accent)" />
          Your Filed Complaints
        </h2>
        {loading ? (
          <p>Loading complaints...</p>
        ) : complaints.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
            <FileText size={48} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
            <p>You haven't filed any complaints yet.</p>
            <p style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>Complaints you file will show up here along with their live resolution status.</p>
          </div>
        ) : (
          <div className="complaint-list">
            {complaints.map((c) => (
              <Link to={`/complaints/${c.id}`} key={c.id} className="complaint-card">
                <div className="complaint-card-left">
                  <div className="complaint-restaurant-name">{c.restaurant.name}</div>
                  <div className="complaint-meta">
                    <span className="category-tag">{formatCategory(c.category)}</span>
                    <span>•</span>
                    <span>Filed on {new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="complaint-card-right">
                  <StatusBadge status={c.status} />
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click to view timeline</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserDashboard;
