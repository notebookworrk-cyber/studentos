import { useOS } from "../../state/os";
import termsRaw from "../../../TERMS.md?raw";
import { Icon } from "../Icon";

export function TermsGate({ readOnly = false, onClose }: { readOnly?: boolean; onClose?: () => void }) {
  const { acceptTerms } = useOS();

  if (readOnly) {
    return (
      <div className="modal-overlay" onMouseDown={onClose}>
        <div className="terms-gate" onMouseDown={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <div className="modal-title">
              <Icon name="notes" />
              Terms and Conditions
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
          </div>
          <pre className="terms-text">{termsRaw}</pre>
        </div>
      </div>
    );
  }

  const handleDecline = () => window.close();

  return (
    <div className="terms-overlay">
      <div className="terms-gate">
        <div className="modal-head">
          <Icon name="home" size={18} />
          <h1>Welcome to StudentOS</h1>
        </div>
        <p className="terms-intro">
          Before you start, please read and accept the Terms and Conditions.
        </p>
        <pre className="terms-text">{termsRaw}</pre>
        <div className="terms-actions">
          <button className="btn btn-ghost" onClick={handleDecline}>Decline</button>
          <button className="btn btn-primary" onClick={acceptTerms}>I Agree</button>
        </div>
      </div>
    </div>
  );
}
