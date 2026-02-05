function OutputModal({ stepIndex, output, validation, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Step {stepIndex + 1} Output</h3>
          <button className="btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <h4 style={{ marginBottom: "0.75rem", fontSize: "0.95rem" }}>
            Generated Code
          </h4>
          <pre>{output}</pre>

          {validation && (
            <div style={{ marginTop: "1.5rem" }}>
              <h4
                style={{
                  marginBottom: "0.75rem",
                  fontSize: "0.95rem",
                  color: validation.passed
                    ? "var(--success)"
                    : "var(--warning)",
                }}
              >
                Validation Result:{" "}
                {validation.passed ? "✓ Passed" : "⚠ Issues Found"}
              </h4>
              <pre
                style={{
                  background: validation.passed
                    ? "rgba(34, 197, 94, 0.1)"
                    : "rgba(245, 158, 11, 0.1)",
                }}
              >
                {validation.feedback}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default OutputModal;
