import useFetch from '../hooks/useFetch';
import { Page, Loader, Empty } from '../components/ui';

const Row = ({ k, v }) => <div className="kv"><span>{k}</span><strong>{v || '-'}</strong></div>;

export default function BusPortal() {
  const s = useFetch('/bus/me');
  const a = s.data, bus = a?.bus;
  return (
    <Page title="Bus Details" subtitle="Your assigned transport">
      <Loader state={s}>
        {!a ? <Empty>No bus has been assigned to you yet. Please contact the transport office.</Empty> : (
          <div className="cols">
            <section className="panel"><h2>Bus and pickup</h2>
              <Row k="Bus number" v={bus.busNumber} /><Row k="Registration no." v={bus.registrationNo} /><Row k="Route" v={bus.route} />
              <Row k="Your bus stop" v={a.stop} /><Row k="Pickup location" v={a.pickupLocation} /><Row k="Pickup time" v={a.pickupTime} /><Row k="Reporting time" v={a.reportingTime} /><Row k="Assignment status" v={bus.status === 'available' ? 'Active' : 'Bus unavailable, contact Bus Incharge'} /><Row k="Drop location" v={bus.dropLocation} />
            </section>
            <section className="panel"><h2>Contacts</h2>
              <Row k="Driver" v={bus.driver?.name} /><Row k="Driver contact" v={bus.driver?.phone && <a href={`tel:${bus.driver.phone}`}>{bus.driver.phone}</a>} />
              <Row k="Route coordinator" v={bus.coordinator?.name} /><Row k="Coordinator contact" v={bus.coordinator?.phone && <a href={`tel:${bus.coordinator.phone}`}>{bus.coordinator.phone}</a>} />
            </section>
            <section className="panel full"><h2>Complete route</h2>
              {bus.routeDetails && <p>{bus.routeDetails}</p>}
              {bus.stops?.length > 0 && <ol className="route">{bus.stops.map((st) => <li key={st.name} className={st.name === a.stop ? 'is-mine' : ''}><strong>{st.name}</strong><span>{st.pickupTime}</span>{st.name === a.stop && <em>Your stop</em>}</li>)}<li><strong>{bus.dropLocation || 'Campus'}</strong><span>Drop</span></li></ol>}
            </section>
          </div>
        )}
      </Loader>
    </Page>
  );
}
