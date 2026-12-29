import { InfoTabs } from '@/components/InfoNav';

/** FAQ, Reviews, Terms and Privacy share this frame, so the tab thumb slides from one page to the next. */
export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell pt-28">
      <InfoTabs />
      {children}
    </div>
  );
}
