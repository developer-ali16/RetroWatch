import React, { useState } from 'react';

const EvidenceViewer = ({ urls }) => {
  const [activeImage, setActiveImage] = useState(null);

  if (!urls || urls.length === 0) {
    return <p className="text-muted" style={{ fontSize: '0.9rem' }}>No evidence images uploaded.</p>;
  }

  return (
    <div>
      <div className="evidence-gallery">
        {urls.map((url, index) => (
          <div
            key={index}
            className="evidence-thumb"
            onClick={() => setActiveImage(url)}
            title="Click to view full image"
          >
            <img src={url} alt={`Evidence #${index + 1}`} onError={(e) => {
              e.target.src = 'https://placehold.co/120x120/1a2333/ffffff?text=Image+Error';
            }} />
          </div>
        ))}
      </div>

      {activeImage && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(5, 7, 12, 0.95)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: 'zoom-out',
            padding: '2rem',
          }}
          onClick={() => setActiveImage(null)}
        >
          <button
            style={{
              position: 'absolute',
              top: '2rem',
              right: '2rem',
              background: 'none',
              border: 'none',
              color: 'var(--text-main)',
              fontSize: '2rem',
              cursor: 'pointer',
            }}
            onClick={() => setActiveImage(null)}
          >
            &times;
          </button>
          <img
            src={activeImage}
            alt="Evidence Full"
            style={{
              maxWidth: '90%',
              maxHeight: '90%',
              objectFit: 'contain',
              borderRadius: '8px',
              boxShadow: '0 0 30px rgba(0,0,0,0.5)',
            }}
            onClick={(e) => e.stopPropagation()} // Prevent close on clicking image
          />
        </div>
      )}
    </div>
  );
};

export default EvidenceViewer;
