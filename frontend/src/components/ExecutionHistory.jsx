import { useState, useEffect } from "react";

function ExecutionHistory({ apiBase, onSelectExecution }) {
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchExecutions();
  }, []);

  const fetchExecutions = async () => {
    try {
      const res = await fetch(`${apiBase}/executions`);
      const data = await res.json();
      setExecutions(data.executions);
    } catch (err) {
      console.error("Failed to fetch executions:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const calculateDuration = (start, end) => {
    if (!end) return "In progress";
    const duration = new Date(end) - new Date(start);
    const seconds = Math.floor(duration / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${seconds % 60}s`;
  };

  const formatCost = (cost) => {
    if (cost === undefined || cost === null || cost === 0) return null;
    return `$${cost.toFixed(4)}`;
  };

  const formatTokens = (tokens) => {
    if (!tokens) return null;
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
    return tokens.toString();
  };

  if (loading) {
    return (
      <div className="history-page">
        <h2>Execution History</h2>
        <div className="empty-state">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="history-page">
      <h2>Execution History</h2>

      {executions.length === 0 ? (
        <div className="empty-state">
          <p>No execution history yet. Run a workflow to see it here.</p>
        </div>
      ) : (
        <div className="history-list">
          {executions.map((execution) => (
            <div
              key={execution.id}
              className="history-item"
              onClick={() => onSelectExecution(execution.id)}
            >
              <div className="history-item-header">
                <h3>{execution.workflowName}</h3>
                <span className={`status-badge ${execution.status}`}>
                  {execution.status}
                </span>
              </div>
              <div className="history-item-meta">
                <span>📅 {formatDate(execution.startedAt)}</span>
                <span>
                  ⏱️{" "}
                  {calculateDuration(
                    execution.startedAt,
                    execution.completedAt
                  )}
                </span>
                <span>📋 {execution.stepsCount} steps</span>
                {formatCost(execution.totalCost) && (
                  <span style={{ color: "var(--primary)" }}>
                    💰 {formatCost(execution.totalCost)}
                  </span>
                )}
                {formatTokens(execution.totalTokens) && (
                  <span>
                    🔢 {formatTokens(execution.totalTokens)} tokens
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ExecutionHistory;
