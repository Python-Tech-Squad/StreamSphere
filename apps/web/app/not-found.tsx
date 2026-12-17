import Link from 'next/link';
import { EmptyState } from '@/components/EmptyState';

export default function NotFound() {
  return (
    <div className="shell pt-28">
      <EmptyState figure="loupe" label="A magnifying glass finding nothing">
        We couldn&apos;t find that page.
        <Link href="/" className="btn-light mt-5">
          Back home
        </Link>
      </EmptyState>
    </div>
  );
}
