import { useState, useEffect, useRef } from "react";
import StepCard from "./StepCard";
import ExecutionPanel from "./ExecutionPanel";

function WorkflowBuilder({ models, modelConfig, budgetCaps, apiBase }) {
  const [workflows, setWorkflows] = useState([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [workflowName, setWorkflowName] = useState("");
  const [steps, setSteps] = useState([]);
  const [workflowBudgetCap, setWorkflowBudgetCap] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionState, setExecutionState] = useState(null);
  const [logs, setLogs] = useState([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importData, setImportData] = useState("");
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef(null);

  // Fetch existing workflows
  useEffect(() => {
    fetchWorkflows();
  }, []);

  const fetchWorkflows = async () => {
    try {
      const res = await fetch(`${apiBase}/workflows`);
      const data = await res.json();
      setWorkflows(data.workflows);
    } catch (err) {
      console.error("Failed to fetch workflows:", err);
    }
  };

  const addStep = () => {
    setSteps([
      ...steps,
      {
        id: Date.now().toString(),
        prompt: "",
        model: models[0] || "",
        completionCriteria: "",
        validationModel: models[0] || "",
        autoSelectModel: false,
        budgetCap: null,
      },
    ]);
  };

  const updateStep = (index, updates) => {
    const newSteps = [...steps];
    newSteps[index] = { ...newSteps[index], ...updates };
    setSteps(newSteps);
  };

  const removeStep = (index) => {
    setSteps(steps.filter((_, i) => i !== index));
  };

  const moveStep = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= steps.length) return;

    const newSteps = [...steps];
    const [removed] = newSteps.splice(index, 1);
    newSteps.splice(newIndex, 0, removed);
    setSteps(newSteps);
  };

  const saveWorkflow = async () => {
    if (!workflowName.trim() || steps.length === 0) {
      alert("Please provide a workflow name and at least one step");
      return;
    }

    try {
      const method = selectedWorkflow ? "PUT" : "POST";
      const url = selectedWorkflow
        ? `${apiBase}/workflows/${selectedWorkflow.id}`
        : `${apiBase}/workflows`;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workflowName, steps }),
      });

      const workflow = await res.json();
      await fetchWorkflows();
      setSelectedWorkflow(workflow);
      alert("Workflow saved successfully!");
    } catch (err) {
      console.error("Failed to save workflow:", err);
      alert("Failed to save workflow");
    }
  };

  const loadWorkflow = (workflow) => {
    setSelectedWorkflow(workflow);
    setWorkflowName(workflow.name);
    setSteps(workflow.steps);
    setWorkflowBudgetCap(workflow.budgetCap || null);
  };

  const newWorkflow = () => {
    setSelectedWorkflow(null);
    setWorkflowName("");
    setSteps([]);
    setWorkflowBudgetCap(null);
    setExecutionState(null);
    setLogs([]);
  };

  // Export workflow
  const exportWorkflow = async (format = "json") => {
    try {
      let url, options;

      if (selectedWorkflow) {
        // Export saved workflow
        url = `${apiBase}/workflows/${selectedWorkflow.id}/export?format=${format}`;
        options = { method: "GET" };
      } else {
        // Export unsaved workflow
        url = `${apiBase}/workflows/export?format=${format}`;
        options = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: workflowName,
            steps,
            budgetCap: workflowBudgetCap,
          }),
        };
      }

      const res = await fetch(url, options);
      const data = format === "yaml" ? await res.text() : await res.json();

      // Create and download file
      const blob = new Blob(
        [format === "yaml" ? data : JSON.stringify(data, null, 2)],
        { type: format === "yaml" ? "text/yaml" : "application/json" }
      );
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `${(workflowName || "workflow").replace(
        /[^a-z0-9]/gi,
        "_"
      )}.${format === "yaml" ? "yaml" : "json"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Failed to export workflow:", err);
      alert("Failed to export workflow");
    }
  };

  // Import workflow
  const handleImport = async () => {
    setImportError("");
    try {
      let dataToImport;
      try {
        dataToImport = JSON.parse(importData);
      } catch {
        setImportError("Invalid JSON format");
        return;
      }

      const res = await fetch(`${apiBase}/workflows/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToImport),
      });

      if (!res.ok) {
        const error = await res.json();
        setImportError(error.error || "Import failed");
        return;
      }

      const workflow = await res.json();
      await fetchWorkflows();
      loadWorkflow(workflow);
      setShowImportModal(false);
      setImportData("");
      alert("Workflow imported successfully!");
    } catch (err) {
      console.error("Failed to import workflow:", err);
      setImportError("Failed to import workflow");
    }
  };

  // Handle file upload for import
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setImportData(event.target.result);
      setImportError("");
    };
    reader.readAsText(file);
  };

  const deleteWorkflow = async (id) => {
    if (!confirm("Are you sure you want to delete this workflow?")) return;

    try {
      await fetch(`${apiBase}/workflows/${id}`, { method: "DELETE" });
      await fetchWorkflows();
      if (selectedWorkflow?.id === id) {
        newWorkflow();
      }
    } catch (err) {
      console.error("Failed to delete workflow:", err);
    }
  };

  const executeWorkflow = async () => {
    if (steps.length === 0) {
      alert("Please add at least one step to run the workflow");
      return;
    }

    setIsExecuting(true);
    setLogs([]);
    setExecutionState({
      status: "running",
      currentStep: 0,
      steps: steps.map(() => ({
        status: "pending",
        output: null,
        cost: 0,
        usage: null,
      })),
      totalCost: 0,
      totalTokens: 0,
    });

    let eventSource;

    // If workflow is saved, use the GET endpoint with ID
    // If not saved, use POST endpoint with workflow data
    if (selectedWorkflow) {
      eventSource = new EventSource(
        `${apiBase}/workflows/${selectedWorkflow.id}/execute`
      );
    } else {
      // For unsaved workflows, we need to use fetch with POST and handle SSE manually
      // Since EventSource only supports GET, we'll use fetch with streaming
      const response = await fetch(`${apiBase}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workflowName || "Unsaved Workflow",
          steps,
        }),
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      const processStream = async () => {
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              const eventType = line.slice(7);
              const dataLine = lines[lines.indexOf(line) + 1];
              if (dataLine && dataLine.startsWith("data: ")) {
                const data = JSON.parse(dataLine.slice(6));
                handleSSEEvent(eventType, data);
              }
            }
          }
        }

        setIsExecuting(false);
      };

      processStream().catch((err) => {
        console.error("Stream error:", err);
        setIsExecuting(false);
      });

      return;
    }

    // For saved workflows, use EventSource
    eventSource.addEventListener("start", (e) =>
      handleSSEEvent("start", JSON.parse(e.data))
    );
    eventSource.addEventListener("log", (e) =>
      handleSSEEvent("log", JSON.parse(e.data))
    );
    eventSource.addEventListener("step-start", (e) =>
      handleSSEEvent("step-start", JSON.parse(e.data))
    );
    eventSource.addEventListener("step-output", (e) =>
      handleSSEEvent("step-output", JSON.parse(e.data))
    );
    eventSource.addEventListener("step-validation", (e) =>
      handleSSEEvent("step-validation", JSON.parse(e.data))
    );
    eventSource.addEventListener("step-complete", (e) =>
      handleSSEEvent("step-complete", JSON.parse(e.data))
    );

    eventSource.addEventListener("complete", () => {
      handleSSEEvent("complete", {});
      eventSource.close();
    });

    eventSource.addEventListener("error", (e) => {
      handleSSEEvent("error", e.data ? JSON.parse(e.data) : {});
      eventSource.close();
    });

    eventSource.onerror = () => {
      setIsExecuting(false);
      eventSource.close();
    };
  };

  const addLog = (message, type = "info") => {
    setLogs((prev) => [
      ...prev,
      {
        timestamp: new Date().toLocaleTimeString(),
        message,
        type,
      },
    ]);
  };

  // Handler for SSE events (used by both EventSource and fetch streaming)
  const handleSSEEvent = (eventType, data) => {
    switch (eventType) {
      case "start":
        addLog(`Started execution: ${data.workflowName}`, "info");
        break;
      case "log":
        addLog(data.message, data.type);
        break;
      case "step-start":
        setExecutionState((prev) => {
          const newSteps = [...prev.steps];
          newSteps[data.stepIndex] = {
            ...newSteps[data.stepIndex],
            status: "running",
          };
          return { ...prev, currentStep: data.stepIndex, steps: newSteps };
        });
        break;
      case "step-output":
        setExecutionState((prev) => {
          const newSteps = [...prev.steps];
          newSteps[data.stepIndex] = {
            ...newSteps[data.stepIndex],
            output: data.output,
            usage: data.usage,
            cost: data.cost,
            model: data.model,
          };
          return { ...prev, steps: newSteps };
        });
        break;
      case "step-validation":
        setExecutionState((prev) => {
          const newSteps = [...prev.steps];
          newSteps[data.stepIndex] = {
            ...newSteps[data.stepIndex],
            validation: data.validation,
            validationUsage: data.usage,
            validationCost: data.cost,
            cost: (newSteps[data.stepIndex].cost || 0) + (data.cost || 0),
          };
          return { ...prev, steps: newSteps };
        });
        break;
      case "step-complete":
        setExecutionState((prev) => {
          const newSteps = [...prev.steps];
          newSteps[data.stepIndex] = {
            ...newSteps[data.stepIndex],
            status: "completed",
          };
          return {
            ...prev,
            steps: newSteps,
            totalCost: data.runningTotalCost || prev.totalCost,
            totalTokens: data.runningTotalTokens || prev.totalTokens,
          };
        });
        break;
      case "complete":
        setExecutionState((prev) => ({
          ...prev,
          status: "completed",
          totalCost: data.totalCost || prev.totalCost,
          totalTokens: data.totalTokens || prev.totalTokens,
        }));
        setIsExecuting(false);
        break;
      case "error":
        if (data.error) {
          addLog(`Error: ${data.error}`, "error");
        }
        setExecutionState((prev) => ({ ...prev, status: "failed" }));
        setIsExecuting(false);
        break;
    }
  };

  return (
    <div className="workflow-builder">
      <div className="builder-panel">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1.5rem",
          }}
        >
          <h2>Workflow Configuration</h2>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowImportModal(true)}
              title="Import Workflow"
            >
              📥 Import
            </button>
            <button className="btn btn-secondary" onClick={newWorkflow}>
              + New
            </button>
          </div>
        </div>

        {/* Saved Workflows */}
        {workflows.length > 0 && (
          <div style={{ marginBottom: "1.5rem" }}>
            <label
              style={{
                fontSize: "0.85rem",
                color: "var(--text-secondary)",
                marginBottom: "0.5rem",
                display: "block",
              }}
            >
              Saved Workflows
            </label>
            <div className="workflow-list">
              {workflows.map((workflow) => (
                <div
                  key={workflow.id}
                  className={`workflow-item ${
                    selectedWorkflow?.id === workflow.id ? "active" : ""
                  }`}
                  onClick={() => loadWorkflow(workflow)}
                >
                  <div className="workflow-info">
                    <h3>{workflow.name}</h3>
                    <p>{workflow.steps.length} steps</p>
                  </div>
                  <button
                    className="btn-icon delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteWorkflow(workflow.id);
                    }}
                    title="Delete"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Workflow Name */}
        <div className="form-group">
          <label>Workflow Name</label>
          <input
            type="text"
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            placeholder="My Workflow"
          />
        </div>

        {/* Workflow Budget Cap */}
        <div className="form-group">
          <label>Workflow Budget Cap (optional)</label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ color: "var(--text-secondary)" }}>$</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={workflowBudgetCap || ""}
              onChange={(e) =>
                setWorkflowBudgetCap(
                  e.target.value ? parseFloat(e.target.value) : null
                )
              }
              placeholder={budgetCaps?.perWorkflow?.toString() || "10.00"}
              style={{ flex: 1 }}
            />
          </div>
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Maximum total cost for this workflow run (default: $
            {budgetCaps?.perWorkflow || 10})
          </span>
        </div>

        {/* Steps */}
        <div style={{ marginBottom: "1rem" }}>
          <label
            style={{
              fontSize: "0.85rem",
              color: "var(--text-secondary)",
              marginBottom: "0.75rem",
              display: "block",
            }}
          >
            Steps ({steps.length})
          </label>

          {steps.length === 0 ? (
            <div className="empty-state">
              <p>No steps yet. Add your first step to get started.</p>
            </div>
          ) : (
            steps.map((step, index) => (
              <StepCard
                key={step.id}
                step={step}
                index={index}
                models={models}
                modelConfig={modelConfig}
                onUpdate={(updates) => updateStep(index, updates)}
                onRemove={() => removeStep(index)}
                onMoveUp={() => moveStep(index, -1)}
                onMoveDown={() => moveStep(index, 1)}
                isFirst={index === 0}
                isLast={index === steps.length - 1}
                apiBase={apiBase}
              />
            ))
          )}
        </div>

        <button className="btn btn-secondary btn-block" onClick={addStep}>
          + Add Step
        </button>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
          <button
            className="btn btn-primary"
            onClick={saveWorkflow}
            style={{ flex: 1 }}
          >
            💾 Save
          </button>
          <button
            className="btn btn-success"
            onClick={executeWorkflow}
            disabled={steps.length === 0 || isExecuting}
            style={{ flex: 1 }}
          >
            {isExecuting ? "⏳ Running..." : "▶️ Run"}
          </button>
        </div>

        {/* Export Buttons */}
        {steps.length > 0 && (
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
            <button
              className="btn btn-secondary"
              onClick={() => exportWorkflow("json")}
              style={{ flex: 1, fontSize: "0.85rem" }}
            >
              📤 Export JSON
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => exportWorkflow("yaml")}
              style={{ flex: 1, fontSize: "0.85rem" }}
            >
              📤 Export YAML
            </button>
          </div>
        )}
      </div>

      <ExecutionPanel
        steps={steps}
        executionState={executionState}
        logs={logs}
        isExecuting={isExecuting}
      />

      {/* Import Modal */}
      {showImportModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowImportModal(false)}
        >
          <div
            style={{
              background: "var(--bg-secondary)",
              borderRadius: "12px",
              padding: "1.5rem",
              width: "90%",
              maxWidth: "600px",
              maxHeight: "80vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: "1rem" }}>Import Workflow</h3>

            {/* File Upload */}
            <div style={{ marginBottom: "1rem" }}>
              <input
                type="file"
                ref={fileInputRef}
                accept=".json,.yaml,.yml"
                onChange={handleFileUpload}
                style={{ display: "none" }}
              />
              <button
                className="btn btn-secondary btn-block"
                onClick={() => fileInputRef.current?.click()}
              >
                📁 Choose File (JSON or YAML)
              </button>
            </div>

            <div
              style={{
                textAlign: "center",
                color: "var(--text-secondary)",
                margin: "1rem 0",
                fontSize: "0.85rem",
              }}
            >
              — or paste JSON below —
            </div>

            {/* Text Input */}
            <textarea
              value={importData}
              onChange={(e) => {
                setImportData(e.target.value);
                setImportError("");
              }}
              placeholder="Paste workflow JSON here..."
              style={{
                width: "100%",
                minHeight: "200px",
                padding: "0.75rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                background: "var(--bg-tertiary)",
                color: "var(--text-primary)",
                fontFamily: "monospace",
                fontSize: "0.85rem",
                resize: "vertical",
              }}
            />

            {importError && (
              <div
                style={{
                  color: "var(--error)",
                  marginTop: "0.5rem",
                  fontSize: "0.85rem",
                }}
              >
                {importError}
              </div>
            )}

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setShowImportModal(false);
                  setImportData("");
                  setImportError("");
                }}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleImport}
                disabled={!importData.trim()}
                style={{ flex: 1 }}
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkflowBuilder;
