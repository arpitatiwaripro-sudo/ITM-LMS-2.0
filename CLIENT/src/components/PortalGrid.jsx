import PortalCard from './PortalCard';
import { portals } from '../config/site';

export default function PortalGrid() {
  return (
    <section aria-labelledby="portals-h">
      <h2 id="portals-h" className="section-title">Student portals</h2>
      <div className="portal-grid">
        {portals.map((p) => <PortalCard key={p.to} {...p} />)}
      </div>
    </section>
  );
}
