import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 px-4 py-20 text-center">
      <h1 className="font-serif text-3xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">This address doesn’t point to a Lamplit page.</p>
      <Button asChild variant="outline">
        <Link to="/#dashboard">Go to Dashboard</Link>
      </Button>
    </section>
  );
}
