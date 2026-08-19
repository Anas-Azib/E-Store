import { useNavigate } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { Experience } from '../features/experience/Experience';
import { SiteFooter } from '../components/common/SiteFooter';

/**
 * The landing route is the story, and only the story: what techPlus does and
 * how buying works. It never turns into the shop by scrolling — the visitor
 * enters the store deliberately, which keeps the two experiences (and the two
 * shapes of the navigation) cleanly separated.
 */
export function LandingPage() {
  const navigate = useNavigate();

  usePageMeta(
    'techPlus — PC hardware and digital keys',
    'Choose the part, get the best price, buy it, and we deliver. Hardware to your door, digital codes to your account.',
  );

  return (
    <div>
      <Experience onEnterStore={() => navigate('/explore')} />
      <SiteFooter />
    </div>
  );
}
