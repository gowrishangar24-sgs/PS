import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import { useSiteConfig } from '../services/useSiteConfig.js';

export default function Layout() {
  const config = useSiteConfig();
  return (
    <div className="ps-layout">
      <Navbar />
      <main className="ps-main"><Outlet context={{ config }} /></main>
      <Footer config={config} />
    </div>
  );
}
