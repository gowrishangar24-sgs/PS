import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Overview from '../components/admin/Overview.jsx';
import VehicleManager from '../components/admin/VehicleManager.jsx';
import BidsPanel from '../components/admin/BidsPanel.jsx';
import UsersPanel from '../components/admin/UsersPanel.jsx';
import InquiriesPanel from '../components/admin/InquiriesPanel.jsx';
import ConfigPanel from '../components/admin/ConfigPanel.jsx';
import EmailLogsPanel from '../components/admin/EmailLogsPanel.jsx';
import BannersPanel from '../components/admin/BannersPanel.jsx';
import HomeBrandLink from '../components/HomeBrandLink.jsx';

// Admin 1: vehicle ads first.  Admin 2: live operations first (and can also manage vehicles).
const TABS = {
  1: [
    ['vehicles', 'Vehicle ads', VehicleManager],
    ['bids', 'Bids', BidsPanel],
    ['banners', 'Homepage Banners', BannersPanel],
    ['logs', 'Email logs', EmailLogsPanel],
    ['overview', 'Overview', Overview],
  ],
  2: [
    ['overview', 'Live operations', Overview],
    ['bids', 'Bid tracking', BidsPanel],
    ['vehicles', 'Vehicle ads', VehicleManager],
    ['users', 'Customers', UsersPanel],
    ['inquiries', 'Inquiries', InquiriesPanel],
    ['banners', 'Homepage Banners', BannersPanel],
    ['config', 'Site & bank config', ConfigPanel],
    ['logs', 'Email logs', EmailLogsPanel],
  ],
};

export default function AdminDashboard({ slot, initialTab }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const tabs = TABS[slot];
  const [active, setActive] = useState(() => (
    initialTab && tabs.some(([key]) => key === initialTab) ? initialTab : tabs[0][0]
  ));
  const Panel = tabs.find((t) => t[0] === active)[2];

  return (
    <div className="admin-wrap">
      <header className="admin-top">
        <div className="container-fluid d-flex align-items-center justify-content-between py-2 px-3 px-lg-4">
          <div className="d-flex align-items-center gap-3">
            <HomeBrandLink className="admin-brand text-decoration-none">Planet Salvages</HomeBrandLink>
            <span className="badge bg-light text-dark">Admin {slot}</span>
          </div>
          <div className="d-flex align-items-center gap-3 small">
            <span className="d-none d-md-inline opacity-75">{user?.email}</span>
            <Link to="/" className="text-white">View site</Link>
            <button className="btn btn-sm btn-outline-light" onClick={() => { logout(); navigate('/login'); }}>Sign out</button>
          </div>
        </div>
        <div className="container-fluid px-3 px-lg-4">
          <ul className="nav admin-tabs" role="tablist">
            {tabs.map(([key, label]) => (
              <li className="nav-item" key={key}>
                <button role="tab" aria-selected={active === key} className={`nav-link ${active === key ? 'active' : ''}`} onClick={() => setActive(key)}>{label}</button>
              </li>
            ))}
          </ul>
        </div>
      </header>
      <div className="container-fluid p-3 p-lg-4">
        <Panel slot={slot} />
      </div>
    </div>
  );
}
