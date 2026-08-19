import { Link } from 'react-router-dom';
import { DELIVERY_FEE_SAR } from '@estore/types';
import { Wordmark } from './Wordmark';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <Wordmark />
          <p>
            Technology hardware and digital goods. Flat {DELIVERY_FEE_SAR} SAR delivery on physical
            orders, nothing on digital.
          </p>
        </div>

        <nav className="site-footer__links" aria-label="Footer">
          <div>
            <h3>Store</h3>
            <Link to="/explore">Explore</Link>
            <Link to="/search">Search</Link>
            <Link to="/cart">Cart</Link>
            <Link to="/orders">Orders</Link>
          </div>
          <div>
            <h3>Help</h3>
            <Link to="/faq">FAQ</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/settings">Settings</Link>
          </div>
          <div>
            <h3>Account</h3>
            <Link to="/account">Your account</Link>
            <Link to="/auth">Sign in</Link>
          </div>
        </nav>
      </div>

      <div className="site-footer__base">
        <p>© {year} techPlus. A demonstration storefront.</p>
        <p className="u-mono">Prices in SAR · Totals calculated server-side</p>
      </div>
    </footer>
  );
}
