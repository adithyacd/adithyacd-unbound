function OutputModal({ stepIndex, output, validation, usage, cost, onClose }) {
  const formatCost = (c) => {
    if (c === undefined || c === null) return "-";
    return `$${c.toFixed(6)}`;
  };

  const formatTokens = (tokens) => {
    if (!tokens) return "-";
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
    return tokens.toString();
  };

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
          {/* Usage Stats */}
          {(usage || cost !== undefined) && (
            <div
              style={{
                display: "flex",
                gap: "1rem",
                marginBottom: "1rem",
                padding: "0.75rem",
                background: "var(--bg-tertiary)",
                borderRadius: "8px",
                flexWrap: "wrap",
              }}
            >
              {cost !== undefined && (
                <div>
                  <div
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Cost
                  </div>
                  <div style={{ fontWeight: 600, color: "var(--primary)" }}>
                    {formatCost(cost)}
                  </div>
                </div>
              )}
              {usage?.prompt_tokens && (
                <div>
                  <div
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Input Tokens
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {formatTokens(usage.prompt_tokens)}
                  </div>
                </div>
              )}
              {usage?.completion_tokens && (
                <div>
                  <div
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Output Tokens
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {formatTokens(usage.completion_tokens)}
                  </div>
                </div>
              )}
              {usage?.total_tokens && (
                <div>
                  <div
                    style={{
                      fontSize: "0.7rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Total Tokens
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {formatTokens(usage.total_tokens)}
                  </div>
                </div>
              )}
            </div>
          )}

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
