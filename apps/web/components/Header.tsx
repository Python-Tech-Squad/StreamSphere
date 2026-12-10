import { getMe } from '@/lib/api';
import { HeaderBar } from './HeaderBar';

export async function Header() {
  const me = await getMe();
  return <HeaderBar user={me ? { name: me.name ?? me.email, isAdmin: me.role === 'ADMIN' } : null} />;
}
