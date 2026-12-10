import logo from '../assets/itm-logo/itm-branding.png';

// Uses the original, unmodified ITM branding image supplied by the institute.
export default function ITMBranding() {
  return (
    <section className="branding">
      <img src={logo} alt="ITM - Institute of Technology & Management, Gwalior, MP, India. Think big... think beyond" />
    </section>
  );
}
