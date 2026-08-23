import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import StatusBadge from '../components/StatusBadge';
import { Shield, Inbox, Check, X, AlertTriangle, Filter, Users } from 'lucide-react';

const AdminDashboard = () => {
  const [complaints, setComplaints] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('');
  
  const [toggleVerifyLoading, setToggleVerifyLoading] = useState(null);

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

  const handleVerifyToggle = async (restaurantId, currentVerified) => {
    setToggleVerifyLoading(restaurantId);
    try {
      const response = await api.patch(`/complaints/restaurants/${restaurantId}/verify`, {
        verified: !currentVerified
      });
      if (response.data.success) {
        fetchRestaurants(); // Refresh restaurants list
      }
    } catch (error) {
      console.error('Error verifying restaurant:', error);
    } finally {
      setToggleVerifyLoading(null);
    }
  };

  // Repeat Offender Logic
  // Count complaints per restaurant
  const getComplaintCountMap = () => {
    const counts = {};
    complaints.forEach((c) => {
      counts[c.restaurant_id] = (counts[c.restaurant_id] || 0) + 1;
    });
    return counts;
  };
  
  const complaintCounts = getComplaintCountMap();

  // Apply filters
  const filteredComplaints = complaints.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (categoryFilter && c.category !== categoryFilter) return false;
    if (restaurantFilter && c.restaurant_id !== restaurantFilter) return false;
    return true;
  });

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="page-title">Inspector Command Dashboard</h1>
        <p className="page-subtitle">Government & Health Authority queue review system.</p>
      </div>

      {/* Admin metrics row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="section-card" style={{ marginBottom: 0, padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: 'rgba(99, 102, 241, 0.1)', padding: '0.5rem', borderRadius: '8px' }}>
            <Inbox size={24} color="var(--primary)" />
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>Total Complaints</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{complaints.length}</div>
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0, padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '0.5rem', borderRadius: '8px' }}>
            <AlertTriangle size={24} color="var(--status-review-text)" />
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>Awaiting Review</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{complaints.filter(c => c.status === 'submitted' || c.status === 'under_review').length}</div>
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0, padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ background: 'rgba(20, 184, 166, 0.1)', padding: '0.5rem', borderRadius: '8px' }}>
            <Shield size={24} color="var(--accent)" />
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>Registered Businesses</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{restaurants.length}</div>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Complaints Review Queue */}
        <div className="section-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              <Filter size={20} color="var(--primary)" />
              Complaints Queue ({filteredComplaints.length})
            </h2>
            
            {/* Filters */}
            <div className="admin-header-filters">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="closed">Closed</option>
              </select>

              <select
                className="form-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                <option value="hygiene">Hygiene</option>
                <option value="food_quality">Food Quality</option>
                <option value="false_advertising">False Advertising</option>
                <option value="other">Other</option>
              </select>

              <select
                className="form-select"
                value={restaurantFilter}
                onChange={(e) => setRestaurantFilter(e.target.value)}
              >
                <option value="">All Restaurants</option>
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <p>Loading complaints queue...</p>
          ) : filteredComplaints.length === 0 ? (
            <p className="text-muted" style={{ textAlign: 'center', padding: '2rem 0' }}>No complaints found matching the filters.</p>
          ) : (
            <div className="complaint-list">
              {filteredComplaints.map((c) => {
                const totalCount = complaintCounts[c.restaurant_id] || 0;
                const isRepeatOffender = totalCount >= 2;

                return (
                  <Link to={`/complaints/${c.id}`} key={c.id} className="complaint-card">
                    <div className="complaint-card-left">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="complaint-restaurant-name">{c.restaurant.name}</span>
                        {isRepeatOffender && (
                          <span
                            style={{
                              background: 'rgba(244, 63, 94, 0.15)',
                              color: '#fb7185',
                              border: '1px solid rgba(244, 63, 94, 0.3)',
                              fontSize: '0.65rem',
                              padding: '0.1rem 0.4rem',
                              borderRadius: '4px',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.2rem'
                            }}
                          >
                            <AlertTriangle size={10} />
                            Repeat Offender ({totalCount})
                          </span>
                        )}
                      </div>
                      <div className="complaint-meta">
                        <span className="category-tag">{c.category.replace('_', ' ')}</span>
                        <span>•</span>
                        <span>Filed by: {c.user ? c.user.name : 'Unknown'}</span>
                        <span>•</span>
                        <span>{new Date(c.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="complaint-card-right">
                      <StatusBadge status={c.status} />
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Click to inspect</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Business Profiles & Verifications Sidebar */}
        <div className="section-card">
          <h2 className="section-title">
            <Users size={20} color="var(--accent)" />
            Business Verification Requests
          </h2>
          {restaurants.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>No claimed restaurant profiles exist yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  style={{
                    background: 'rgba(255, 255, 255, 0.01)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.75rem 1rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{r.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.1rem 0' }}>{r.address}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>Claimed by: {r.owner ? r.owner.name : 'Owner'}</div>
                    </div>
                    <button
                      className={`btn ${r.verified ? 'btn-danger' : 'btn-accent'}`}
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', borderRadius: '4px' }}
                      disabled={toggleVerifyLoading === r.id}
                      onClick={() => handleVerifyToggle(r.id, r.verified)}
                    >
                      {toggleVerifyLoading === r.id ? '...' : r.verified ? 'Revoke' : 'Verify'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
