import UniversityCarousel from '../components/UniversityCarousel';
import PortalGrid from '../components/PortalGrid';
import Sidebar from '../components/Sidebar';

export default function Dashboard() {
  return (
    <>
      <UniversityCarousel />
      <div className="content-grid">
        <main><PortalGrid /></main>
        <Sidebar />
      </div>
    </>
  );
}
