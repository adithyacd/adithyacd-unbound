import { useState, useEffect } from "react";
import StepCard from "./StepCard";
import ExecutionPanel from "./ExecutionPanel";

function WorkflowBuilder({ models, apiBase }) {
  const [workflows, setWorkflows] = useState([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [workflowName, setWorkflowName] = useState("");
  const [steps, setSteps] = useState([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionState, setExecutionState] = useState(null);
  const [logs, setLogs] = useState([]);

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
  };

  const newWorkflow = () => {
    setSelectedWorkflow(null);
    setWorkflowName("");
    setSteps([]);
    setExecutionState(null);
    setLogs([]);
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
      steps: steps.map(() => ({ status: "pending", output: null })),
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
          return { ...prev, steps: newSteps };
        });
        break;
      case "complete":
        setExecutionState((prev) => ({ ...prev, status: "completed" }));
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
          <button className="btn btn-secondary" onClick={newWorkflow}>
            + New
          </button>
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
                onUpdate={(updates) => updateStep(index, updates)}
                onRemove={() => removeStep(index)}
                onMoveUp={() => moveStep(index, -1)}
                onMoveDown={() => moveStep(index, 1)}
                isFirst={index === 0}
                isLast={index === steps.length - 1}
              />
            ))
          )}
        </div>

        <button className="btn btn-secondary btn-block" onClick={addStep}>
          + Add Step
        </button>

        <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
          <button
            className="btn btn-primary"
            onClick={saveWorkflow}
            style={{ flex: 1 }}
          >
            💾 Save Workflow
          </button>
          <button
            className="btn btn-success"
            onClick={executeWorkflow}
            disabled={steps.length === 0 || isExecuting}
            style={{ flex: 1 }}
          >
            {isExecuting ? "⏳ Running..." : "▶️ Run Workflow"}
          </button>
        </div>
      </div>

      <ExecutionPanel
        steps={steps}
        executionState={executionState}
        logs={logs}
        isExecuting={isExecuting}
      />
    </div>
  );
}

export default WorkflowBuilder;
