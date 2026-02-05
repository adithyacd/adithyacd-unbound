import { useState, useEffect } from "react";
import OutputModal from "./OutputModal";

function ExecutionDetail({ executionId, apiBase, onBack }) {
  const [execution, setExecution] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedOutput, setSelectedOutput] = useState(null);

  useEffect(() => {
    fetchExecution();
  }, [executionId]);

  const fetchExecution = async () => {
    try {
      const res = await fetch(`${apiBase}/executions/${executionId}`);
      const data = await res.json();
      setExecution(data);
    } catch (err) {
      console.error("Failed to fetch execution:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const formatCost = (cost) => {
    if (cost === undefined || cost === null) return "-";
    return `$${cost.toFixed(6)}`;
  };

  const formatTokens = (tokens) => {
    if (!tokens) return "-";
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
    return tokens.toString();
  };

  if (loading) {
    return (
      <div className="history-page">
        <button className="btn btn-secondary" onClick={onBack}>
          ← Back
        </button>
        <div className="empty-state" style={{ marginTop: "2rem" }}>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (!execution) {
    return (
      <div className="history-page">
        <button className="btn btn-secondary" onClick={onBack}>
          ← Back
        </button>
        <div className="empty-state" style={{ marginTop: "2rem" }}>
          <p>Execution not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="history-page">
      <button
        className="btn btn-secondary"
        onClick={onBack}
        style={{ marginBottom: "1.5rem" }}
      >
        ← Back to History
      </button>

      <div
        style={{
          background: "var(--bg-secondary)",
          borderRadius: "12px",
          padding: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "1rem",
          }}
        >
          <h2 style={{ margin: 0 }}>{execution.workflowName}</h2>
          <span className={`status-badge ${execution.status}`}>
            {execution.status}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            gap: "2rem",
            color: "var(--text-secondary)",
            fontSize: "0.9rem",
            flexWrap: "wrap",
          }}
        >
          <span>Started: {formatDate(execution.startedAt)}</span>
          {execution.completedAt && (
            <span>Completed: {formatDate(execution.completedAt)}</span>
          )}
        </div>

        {/* Cost Summary */}
        {(execution.totalCost > 0 || execution.totalTokens > 0) && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "1rem",
              marginTop: "1rem",
              padding: "1rem",
              background: "var(--bg-tertiary)",
              borderRadius: "8px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-secondary)",
                  marginBottom: "0.25rem",
                }}
              >
                Total Cost
              </div>
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: 600,
                  color: "var(--primary)",
                }}
              >
                {formatCost(execution.totalCost)}
              </div>
            </div>
            <div>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-secondary)",
                  marginBottom: "0.25rem",
                }}
              >
                Total Tokens
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                {formatTokens(execution.totalTokens)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Steps */}
      <div
        style={{
          background: "var(--bg-secondary)",
          borderRadius: "12px",
          padding: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <h3 style={{ marginBottom: "1rem" }}>Steps</h3>
        {execution.steps.map((step, index) => (
          <div
            key={step.stepId}
            style={{
              background: "var(--bg-tertiary)",
              borderRadius: "8px",
              padding: "1rem",
              marginBottom: "0.75rem",
              border: "1px solid var(--border)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.5rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <span
                  className={`progress-step-number ${step.status}`}
                  style={{ width: "28px", height: "28px", fontSize: "0.8rem" }}
                >
                  {step.status === "completed" ? "✓" : step.order}
                </span>
                <span style={{ fontWeight: "500" }}>Step {step.order}</span>
                {step.modelUsed && (
                  <span
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    ({step.modelUsed})
                  </span>
                )}
              </div>
              {step.output && (
                <button
                  className="btn btn-secondary"
                  style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
                  onClick={() =>
                    setSelectedOutput({
                      index,
                      output: step.output,
                      validation: step.validation,
                      usage: step.generationUsage,
                      cost: step.stepCost,
                    })
                  }
                >
                  View Output
                </button>
              )}
            </div>

            {/* Step Cost Info */}
            {(step.stepCost > 0 || step.generationUsage) && (
              <div
                style={{
                  display: "flex",
                  gap: "1rem",
                  marginBottom: "0.5rem",
                  flexWrap: "wrap",
                }}
              >
                {step.stepCost > 0 && (
                  <span
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--primary)",
                      background: "var(--bg-primary)",
                      padding: "0.2rem 0.5rem",
                      borderRadius: "4px",
                    }}
                  >
                    💰 {formatCost(step.stepCost)}
                  </span>
                )}
                {step.generationUsage?.total_tokens && (
                  <span
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                      background: "var(--bg-primary)",
                      padding: "0.2rem 0.5rem",
                      borderRadius: "4px",
                    }}
                  >
                    🔢 {formatTokens(step.generationUsage.total_tokens)} gen
                    tokens
                  </span>
                )}
                {step.validationUsage?.total_tokens && (
                  <span
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                      background: "var(--bg-primary)",
                      padding: "0.2rem 0.5rem",
                      borderRadius: "4px",
                    }}
                  >
                    🔢 {formatTokens(step.validationUsage.total_tokens)} val
                    tokens
                  </span>
                )}
              </div>
            )}

            {step.validation && (
              <div
                style={{
                  fontSize: "0.85rem",
                  color: step.validation.passed
                    ? "var(--success)"
                    : "var(--warning)",
                }}
              >
                Validation:{" "}
                {step.validation.passed ? "✓ Passed" : "⚠ Issues found"}
                {step.validationCost > 0 && (
                  <span style={{ marginLeft: "0.5rem", opacity: 0.8 }}>
                    (+{formatCost(step.validationCost)})
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Logs */}
      <div
        style={{
          background: "var(--bg-secondary)",
          borderRadius: "12px",
          padding: "1.5rem",
        }}
      >
        <h3 style={{ marginBottom: "1rem" }}>Execution Logs</h3>
        <div className="logs-container" style={{ maxHeight: "400px" }}>
          {execution.logs.map((log, index) => (
            <div key={index} className={`log-entry ${log.type}`}>
              <span className="timestamp">
                [{new Date(log.timestamp).toLocaleTimeString()}]
              </span>
              <span className="message">{log.message}</span>
            </div>
          ))}
        </div>
      </div>

      {selectedOutput && (
        <OutputModal
          stepIndex={selectedOutput.index}
          output={selectedOutput.output}
          validation={selectedOutput.validation}
          onClose={() => setSelectedOutput(null)}
        />
      )}
    </div>
  );
}

export default ExecutionDetail;
