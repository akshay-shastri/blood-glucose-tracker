import React from 'react';
import { Droplet } from 'lucide-react';

export default function Navbar({ onOpenAuth }) {
  return (
    <header className="guest-navbar">
      <div className="guest-nav-inner">
        <div className="brand-mark">
          <div className="brand-icon">
            <Droplet size={20} strokeWidth={2.4} />
          </div>
          <div>
            <span className="brand-name">Sweety</span>
            <span className="brand-tag">Glucose Journal</span>
          </div>
        </div>

        <div className="guest-nav-actions">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="btn btn-ghost"
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="btn btn-primary"
          >
            Create Account
          </button>
        </div>
      </div>
    </header>
  );
}
