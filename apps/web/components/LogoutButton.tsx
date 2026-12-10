'use client';
import { useRouter } from 'next/navigation';
import { setToken } from '@/lib/client';

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      className="text-muted hover:text-text"
      onClick={() => {
        setToken(null);
        router.push('/');
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
