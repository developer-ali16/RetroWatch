import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import StatusBadge from '../components/StatusBadge';
import { Store, Inbox, BarChart2, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';

const RestaurantDashboard = () => {
  const [complaints, setComplaints] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  // Claim/Create Restaurant Form
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // 1. Fetch complaints
      const complaintsRes = await api.get('/complaints');
      if (complaintsRes.data.success) {
        setComplaints(complaintsRes.data.data);
      }

      // 2. Fetch restaurants owned by this user
      const restaurantsRes = await api.get('/complaints/restaurants');
      if (restaurantsRes.data.success) {
        // Filter to restaurants owned by the current owner (the backend sends all, we can filter by matching owner_id or show the ones we own)
        // Since we logged in, we want to see restaurants claimed by us.
        // Let's retrieve user from auth, but actually the backend '/complaints/restaurants' has owner.id.
        // Let's filter restaurants whose owner.id is our profile, or since we are the restaurant owner role, we show all restaurants that are claimed by us.
        // Wait, the backend controller 'getRestaurants' includes the owner.
        // Let's check how we identify our owned restaurants.
        // We can check if owner.email matches the user's email, or we can just fetch our profile first or verify.
        // Let's check the local storage or profile if we need. Or simply, the backend `/api/complaints` returns only complaints filed against restaurants owned by the user, and `/api/complaints/restaurants` returns all restaurants (for filing/claiming).
        // Let's filter the list to only restaurants owned by the current user. To know the current user, let's parse the token or retrieve from localStorage.
        // Wait, we can inspect user from token! The AuthContext has it.
        const token = localStorage.getItem('token');
        if (token) {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const owned = restaurantsRes.data.data.filter(r => r.owner_id === payload.id);
          setRestaurants(owned);
        }
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    setClaimError('');
    setClaimSuccess('');
    
    if (!name.trim() || !address.trim()) {
      setClaimError('Please fill in all fields.');
      return;
    }

    setClaimLoading(true);

    try {
      const response = await api.post('/complaints/restaurants', { name, address });
      if (response.data.success) {
        setClaimSuccess(`Restaurant "${name}" successfully claimed! Verification pending.`);
        setName('');
        setAddress('');
        setShowClaimForm(false);
        fetchDashboardData();
      }
    } catch (error) {
      setClaimError(error.response?.data?.error || 'Failed to claim restaurant.');
    } finally {
      setClaimLoading(false);
    }
  };

  // Metrics
  const activeCount = complaints.filter(c => c.status === 'submitted' || c.status === 'under_review').length;
  const actionTakenCount = complaints.filter(c => c.status === 'closed' && complaints.find(comp => comp.id === c.id)?.history?.some(h => h.to_status === 'action_taken')).length; // simplified or check status
  // Wait, let's just count based on status directly:
  const submittedCount = complaints.filter(c => c.status === 'submitted').length;
  const reviewCount = complaints.filter(c => c.status === 'under_review').length;
  const closedCount = complaints.filter(c => c.status === 'closed').length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 className="page-title">Restaurant Dashboard</h1>
          <p className="page-subtitle">Monitor citizen complaints and file responses for review.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowClaimForm(!showClaimForm)}>
          <Plus size={18} />
          Claim/Register Restaurant
        </button>
      </div>

      {/* Claim Form */}
      {showClaimForm && (
        <div className="section-card" style={{ animation: 'fadeIn 0.3s ease' }}>
          <h2 className="section-title">
            <Store size={20} color="var(--primary)" />
            Register Business Profile
          </h2>
          {claimError && (
            <div className="alert-box warning">
              <AlertCircle size={20} />
              <span>{claimError}</span>
            </div>
          )}
          <form onSubmit={handleClaimSubmit}>
            <div className="form-group">
              <label className="form-label">Business Name</label>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gourmet Bistro"
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Full Street Address</label>
              <input
                type="text"
                className="form-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 123 Foodie Lane, Cityville"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={claimLoading}>
              {claimLoading ? 'Submitting Registration...' : 'Submit Claim Request'}
            </button>
          </form>
        </div>
      )}

      {claimSuccess && (
        <div className="alert-box info" style={{ marginBottom: '1.5rem' }}>
          <CheckCircle2 size={20} />
          <span>{claimSuccess}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="section-card" style={{ marginBottom: 0, padding: '1.25rem', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>Unread Complaints</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--status-submitted-text)', marginTop: '0.25rem' }}>{submittedCount}</div>
        </div>
        <div className="section-card" style={{ marginBottom: 0, padding: '1.25rem', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>Under Review</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--status-review-text)', marginTop: '0.25rem' }}>{reviewCount}</div>
        </div>
        <div className="section-card" style={{ marginBottom: 0, padding: '1.25rem', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 600 }}>Closed Cases</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--status-closed-text)', marginTop: '0.25rem' }}>{closedCount}</div>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Complaints Inbox */}
        <div className="section-card">
          <h2 className="section-title">
            <Inbox size={20} color="var(--accent)" />
            Complaints Inbox
          </h2>
          {loading ? (
            <p>Loading complaints...</p>
          ) : complaints.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              <Inbox size={48} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
              <p>No complaints filed against your restaurants.</p>
              <p style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>When a citizen files a complaint against your claimed business, it will appear here.</p>
            </div>
          ) : (
            <div className="complaint-list">
              {complaints.map((c) => (
                <Link to={`/complaints/${c.id}`} key={c.id} className="complaint-card">
                  <div className="complaint-card-left">
                    <div className="complaint-restaurant-name">{c.restaurant.name}</div>
                    <div className="complaint-meta">
                      <span className="category-tag">{c.category.replace('_', ' ')}</span>
                      <span>•</span>
                      <span>Filed on {new Date(c.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="complaint-card-right">
                    <StatusBadge status={c.status} />
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click to respond</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Claimed Businesses Sidebar */}
        <div className="section-card">
          <h2 className="section-title">
            <Store size={20} color="var(--primary)" />
            Your Claims ({restaurants.length})
          </h2>
          {restaurants.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>
              You haven't claimed any restaurants yet. Click "Claim/Register Restaurant" to list your businesses.
            </p>
          ) : (
            <div style={{ display: 'flex', flexTarget: 'column', gap: '0.75rem', flexDirection: 'column' }}>
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  style={{
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border-color)',
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{r.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.address}</div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '0.2rem 0.5rem',
                      borderRadius: '4px',
                      background: r.verified ? 'rgba(20, 184, 166, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                      color: r.verified ? 'var(--accent)' : 'var(--status-review-text)',
                      border: r.verified ? '1px solid rgba(20, 184, 166, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                    }}
                  >
                    {r.verified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RestaurantDashboard;
