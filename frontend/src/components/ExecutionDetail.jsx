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
          }}
        >
          <span>Started: {formatDate(execution.startedAt)}</span>
          {execution.completedAt && (
            <span>Completed: {formatDate(execution.completedAt)}</span>
          )}
        </div>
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
                    })
                  }
                >
                  View Output
                </button>
              )}
            </div>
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
