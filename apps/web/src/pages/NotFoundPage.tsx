import { useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, EmptyState } from '@estore/ui';
import { usePageMeta } from '../hooks/usePageMeta';

export function NotFoundPage() {
  const navigate = useNavigate();
  usePageMeta('Page not found — techPlus');

  return (
    <div className="page page--narrow">
      <EmptyState
        title="That page does not exist"
        message="The link may be out of date, or the product may have been removed from the store."
        icon={<Compass size={22} aria-hidden="true" />}
        action={
          <>
            <Button variant="primary" onClick={() => navigate('/explore')}>
              Explore the store
            </Button>
            <Button variant="ghost" onClick={() => navigate(-1)}>
              Go back
            </Button>
          </>
        }
      />
    </div>
  );
}
