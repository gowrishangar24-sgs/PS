import { Link } from 'react-router-dom';
import { PhoneIcon, MailIcon, PinIcon, WhatsappIcon, InstagramIcon } from './Icons.jsx';
import HomeBrandLink from './HomeBrandLink.jsx';

export default function Footer({ config }) {
  const c = config?.contact || {};
  const wa = `https://wa.me/91${String(c.phone || '').replace(/\D/g, '')}`;
  return (
    <footer className="ps-footer">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-3 col-md-6">
            <HomeBrandLink className="footer-brand">Planet Salvages</HomeBrandLink>
            <p className="footer-tag">Makes your money worth</p>
            <p className="footer-text">India's trusted salvage auction platform.</p>
            <div className="footer-social">
              <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsappIcon size={22} /></a>
              <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram"><InstagramIcon size={22} /></a>
              <a href={`mailto:${c.email}`} aria-label="Email"><MailIcon size={22} /></a>
            </div>
          </div>
          <div className="col-lg-3 col-md-6 col-6">
            <h4>Quick Links</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/#about">About</Link></li>
              <li><Link to="/#services">Service</Link></li>
              <li><Link to="/#bank">Bank Details</Link></li>
              <li><Link to="/#contact">Contact</Link></li>
            </ul>
          </div>
          <div className="col-lg-3 col-md-6 col-6">
            <h4>Our Services</h4>
            <ul>
              <li>Salvage Auctions</li>
              <li>Vehicle Sourcing</li>
              <li>Documentation Support</li>
              <li>Buyer Support</li>
            </ul>
          </div>
          <div className="col-lg-3 col-md-6">
            <h4>Contact Info</h4>
            <ul className="footer-contact">
              <li><PhoneIcon size={16} /> {c.phone}</li>
              <li><MailIcon size={16} /> {c.email}</li>
              <li><PinIcon size={16} /> {c.address}</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">© {new Date().getFullYear()} Planet Salvages. All rights reserved.</div>
      </div>
    </footer>
  );
}
