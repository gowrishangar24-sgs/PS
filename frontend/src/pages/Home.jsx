import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import api, { imgUrl } from '../services/api';
import VehicleCard from '../components/VehicleCard.jsx';
import InquiryModal from '../components/InquiryModal.jsx';
import {
  ArrowIcon, CarIcon, UsersIcon, GavelIcon, ShieldIcon, RupeeIcon, DocIcon, HandshakeIcon,
  BankIcon, UserIcon, CardIcon, PhoneIcon, MailIcon,
} from '../components/Icons.jsx';
import { heroSlides } from '../data/heroSlides.js';

const STAT_ICONS = [CarIcon, UsersIcon, GavelIcon, ShieldIcon];
const AUTO_PLAY_MS = 4500;

function useColumns() {
  const calc = () => {
    const w = window.innerWidth;
    return w >= 1200 ? 5 : w >= 992 ? 4 : w >= 768 ? 3 : w >= 576 ? 2 : 1;
  };
  const [cols, setCols] = useState(calc);
  useEffect(() => {
    const on = () => setCols(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return cols;
}

function Hero({ config }) {
  const navigate = useNavigate();
  const h = config.hero;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imageSources, setImageSources] = useState(() => heroSlides.map((slide) => slide.image));
  const touchStart = useRef(0);

  const slides = useMemo(() => {
    const hasConfiguredSlides = Array.isArray(config.banners) && config.banners.length > 0;
    const source = hasConfiguredSlides ? config.banners : heroSlides;
    return source.map((slide, index) => ({
      ...slide,
      fallback: slide.fallback || '/images/hero-cars.svg',
      line1: !hasConfiguredSlides && index === 0 ? h?.line1 || slide.line1 : slide.line1,
      line2: !hasConfiguredSlides && index === 0 ? h?.line2 || slide.line2 : slide.line2,
      line3: !hasConfiguredSlides && index === 0 ? h?.line3 || slide.line3 : slide.line3,
      subtitle: !hasConfiguredSlides && index === 0 ? h?.subtitle || slide.subtitle : slide.subtitle,
      tagline: !hasConfiguredSlides && index === 0 ? h?.tagline || slide.tagline : slide.tagline,
    }));
  }, [config.banners, h]);

  useEffect(() => {
    setImageSources(slides.map((slide) => slide.image || slide.fallback));
    setActive((index) => Math.min(index, slides.length - 1));
  }, [slides]);

  const goTo = (index) => setActive((index + slides.length) % slides.length);

  useEffect(() => {
    if (paused || document.hidden || slides.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setActive((index) => (index + 1) % slides.length);
    }, AUTO_PLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length, active]);

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const handleImageError = (index) => {
    setImageSources((sources) => {
      if (sources[index] !== slides[index].fallback && sources[index] !== '/images/hero-cars.svg') {
        return sources.map((source, i) => i === index ? slides[index].fallback : source);
      }
      if (sources[index] !== '/images/hero-cars.svg') {
        return sources.map((source, i) => i === index ? '/images/hero-cars.svg' : source);
      }
      return sources;
    });
  };

  const handleTouchEnd = (event) => {
    const delta = event.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(delta) >= 45) goTo(active + (delta < 0 ? 1 : -1));
  };

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Planet Salvages highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }}
      onTouchEnd={handleTouchEnd}
    >
      <div className="hero-slides" aria-live="polite">
        {slides.map((slide, index) => (
          <div
            className={`hero-slide ${index === active ? 'active' : ''}`}
            key={`hero-slide-${index}`}
            aria-hidden={index !== active}
          >
            <img
              className="hero-slide-image"
              src={imgUrl(imageSources[index])}
              alt=""
              draggable="false"
              onError={() => handleImageError(index)}
            />
            <div className="hero-slide-scrim" />
            <div className="container hero-inner">
              <div className="hero-copy">
                <h1>
                  {slide.line1}<br />
                  {slide.line2}<br />
                  <span className="accent">{slide.line3}</span>
                </h1>
                <div className="hero-rule" />
                <p className="hero-sub">{slide.subtitle}<br />{slide.tagline}</p>
                <div className="d-flex flex-wrap gap-3">
                  <button className="btn btn-ps btn-lg-ps" onClick={() => navigate('/vehicles')}>Click to See Live Vehicles <ArrowIcon size={18} /></button>
                  <button className="btn btn-outline-light-ps btn-lg-ps" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>Our Services <ArrowIcon size={18} /></button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="hero-indicators" aria-label="Choose hero slide">
        <button
          className="hero-control"
          type="button"
          aria-label="Previous slide"
          onClick={(event) => { event.currentTarget.blur(); goTo(active - 1); }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        {slides.map((slide, index) => (
          <button
            type="button"
            key={`hero-indicator-${index}`}
            className={index === active ? 'active' : ''}
            aria-label={`Go to slide ${index + 1}`}
            aria-current={index === active ? 'true' : undefined}
            onClick={(event) => { event.currentTarget.blur(); goTo(index); }}
          />
        ))}
        <button
          className="hero-control"
          type="button"
          aria-label="Next slide"
          onClick={(event) => { event.currentTarget.blur(); goTo(active + 1); }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </div>

      <div className="container hero-stats-wrap">
        <div className="hero-stats">
          {config.stats.map((s, i) => {
            const Ic = STAT_ICONS[i % STAT_ICONS.length];
            return (
              <div className="hero-stat" key={s.label}>
                <Ic size={30} strokeWidth={1.5} />
                <div>
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function LiveVehicles() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const cols = useColumns();

  useEffect(() => {
    api
      .get('/vehicles/featured')
      .then((r) => setItems(r.data.items))
      .catch(() => {
        setItems([]);
        setError('Could not load vehicles right now. Please refresh in a moment.');
      });
  }, []);

  const pages = items ? Math.max(Math.ceil(items.length / cols), 1) : 1;
  useEffect(() => {
    if (page > pages - 1) setPage(0);
  }, [pages, page]);
  const visible = useMemo(() => (items || []).slice(page * cols, page * cols + cols), [items, page, cols]);

  return (
    <section className="section" id="vehicles">
      <div className="container">
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <h2 className="section-title-sm">Click to See <span className="accent">Live Vehicles</span></h2>
          <Link to="/vehicles" className="link-ps">View All Vehicles <ArrowIcon size={15} /></Link>
        </div>

        {items === null && <div className="text-muted py-4">Loading vehicles…</div>}
        {error && <div className="alert alert-warning">{error}</div>}
        {items && !error && items.length === 0 && (
          <div className="empty-state">No live auctions right now. New vehicles are posted regularly — check back soon.</div>
        )}

        {items && items.length > 0 && (
          <>
            <div className="v-grid" style={{ '--cols': cols }}>
              {visible.map((v) => <VehicleCard key={v._id} vehicle={v} />)}
            </div>
            {pages > 1 && (
              <div className="dots" role="tablist" aria-label="Vehicle pages">
                {Array.from({ length: pages }).map((_, i) => (
                  <button key={i} className={i === page ? 'on' : ''} onClick={() => setPage(i)} aria-label={`Page ${i + 1}`} aria-selected={i === page} role="tab" />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

const FEATURES = [
  [CarIcon, 'Wide Vehicle Network', 'Access to a wide range of salvage vehicles.'],
  [ShieldIcon, 'Fair & Transparent', '100% transparent auction process.'],
  [RupeeIcon, 'Best Market Value', 'Get maximum value for every vehicle.'],
  [UsersIcon, 'Trusted Platform', 'Reliable & secure platform for all members.'],
];

function About() {
  return (
    <section className="section section-tight" id="about">
      <div className="container">
        <div className="row g-4 align-items-center">
          <div className="col-lg-5">
            <h2 className="section-title text-start">About <span className="accent">Planet Salvages</span></h2>
            <div className="title-bar" />
            <p className="body-copy">Planet Salvages is a leading Salvage Auction platform that connects insurance companies, buyers, and sellers in a transparent and trustworthy environment.</p>
            <p className="body-copy">We deal in accidental, damaged, flood, and total-loss vehicles through well-structured auctions, ensuring the best value for every deal.</p>
          </div>
          <div className="col-lg-7">
            <div className="feature-grid">
              {FEATURES.map(([Ic, t, d]) => (
                <div className="feature" key={t}>
                  <span className="icon-circle"><Ic size={26} strokeWidth={1.5} /></span>
                  <div><h4>{t}</h4><p>{d}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SERVICES = [
  [GavelIcon, 'Salvage Auctions', 'Regular auctions of damaged, accidental, flood and total-loss vehicles.'],
  [CarIcon, 'Vehicle Sourcing', 'Sourcing vehicles from leading insurance companies and partners.'],
  [DocIcon, 'Documentation Support', 'Complete support for NOC, documents and auction formalities.'],
  [HandshakeIcon, 'Buyer Support', 'End-to-end support for buyers for smooth and hassle-free transactions.'],
];

function Services() {
  return (
    <section className="section section-tight" id="services">
      <div className="container">
        <h2 className="section-title">Our <span className="accent">Services</span></h2>
        <div className="title-bar mx-auto" />
        <div className="row g-3 mt-2">
          {SERVICES.map(([Ic, t, d]) => (
            <div className="col-lg-3 col-sm-6" key={t}>
              <div className="service-card">
                <span className="icon-box"><Ic size={30} strokeWidth={1.5} /></span>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BankBanner({ bank }) {
  const rows = [
    [BankIcon, 'Bank Name', bank.bankName],
    [UserIcon, 'Account Name', bank.accountName],
    [CardIcon, 'Account Number', bank.accountNumber],
    [ShieldIcon, 'IFSC Code', bank.ifsc],
    [DocIcon, 'Account Type', bank.accountType],
  ];
  return (
    <section className="section section-tight" id="bank">
      <div className="container">
        <div className="bank-banner">
          <div className="bank-badge"><BankIcon size={56} strokeWidth={1.3} /></div>
          <div className="bank-text">
            <h3>Bank Details</h3>
            <p className="mb-2">For payments and transactions</p>
            <div className="bank-rule" />
            <p className="small mb-0 opacity-75">All payments should be made to the official Planet Salvages bank account only.</p>
          </div>
          <dl className="bank-kv">
            {rows.map(([Ic, k, v]) => (
              <div key={k}>
                <dt><Ic size={15} /> {k}</dt>
                <dd>: {v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function ContactStrip({ contact, onOpen }) {
  return (
    <section className="section section-tight pb-5" id="contact">
      <div className="container">
        <div className="contact-strip">
          <div className="d-flex align-items-center gap-3 flex-grow-1">
            <span className="phone-badge"><PhoneIcon size={26} /></span>
            <div>
              <h3>Have Questions?</h3>
              <p className="mb-0">We're here to help. Reach out to us anytime.</p>
            </div>
          </div>
          <div className="contact-rows">
            <a href={`tel:${contact.phone.replace(/\s/g, '')}`}><PhoneIcon size={17} /> {contact.phone}</a>
            <a href={`mailto:${contact.email}`}><MailIcon size={17} /> {contact.email}</a>
          </div>
          <button className="btn btn-ps px-4" onClick={onOpen}>Contact Us <ArrowIcon size={16} /></button>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { config } = useOutletContext();
  const location = useLocation();
  const [inquiry, setInquiry] = useState(false);

  useEffect(() => {
    if (location.hash) {
      const t = setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80);
      return () => clearTimeout(t);
    }
    window.scrollTo({ top: 0 });
    return undefined;
  }, [location.hash]);

  return (
    <>
      <Hero config={config} />
      <LiveVehicles />
      <About />
      <Services />
      <BankBanner bank={config.bank} />
      <ContactStrip contact={config.contact} onOpen={() => setInquiry(true)} />
      <InquiryModal show={inquiry} onClose={() => setInquiry(false)} />
    </>
  );
}
