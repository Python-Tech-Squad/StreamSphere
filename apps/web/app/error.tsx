'use client';
import { RotateCw } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shell pt-28">
      <EmptyState figure="plug" label="A plug that stops short of its socket">
        Something went wrong loading this page.
        <button onClick={reset} className="btn-light mt-5">
          <RotateCw className="size-4" aria-hidden /> Try again
        </button>
      </EmptyState>
    </div>
  );
}
