import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import PortalGrid from '../components/PortalGrid';

export default function PlaceholderPage({ title }) {
  return (
    <div className="content-grid">
      <main><section className="panel"><h2 className="section-title">{title}</h2><p>This page does not exist.</p><Link to="/" className="btn">Back to dashboard</Link></section></main>
      <Sidebar />
    </div>
  );
}

export function PortalsPage() {
  return <div className="content-grid"><main><PortalGrid /></main><Sidebar /></div>;
}
