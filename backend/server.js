import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from parent directory
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();
const PORT = process.env.PORT || 3001;

const API_URL = "https://api.getunbound.ai/v1/chat/completions";
const API_KEY = process.env.UNBOUND_API_KEY;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory storage for workflows and execution history
const workflows = new Map();
const executionHistory = [];
const activeExecutions = new Map();

// Available models with pricing and capabilities
const MODEL_CONFIG = {
  "kimi-k2p5": {
    name: "kimi-k2p5",
    tier: "premium",
    inputCostPer1K: 0.003, // $ per 1K input tokens
    outputCostPer1K: 0.015, // $ per 1K output tokens
    capabilities: [
      "complex-reasoning",
      "code-generation",
      "analysis",
      "creative",
    ],
    maxTokens: 128000,
    description: "Most capable model for complex tasks",
  },
  "kimi-k2-instruct-0905": {
    name: "kimi-k2-instruct-0905",
    tier: "standard",
    inputCostPer1K: 0.0005, // $ per 1K input tokens
    outputCostPer1K: 0.002, // $ per 1K output tokens
    capabilities: ["code-generation", "simple-tasks", "formatting"],
    maxTokens: 32000,
    description: "Fast and cost-effective for simpler tasks",
  },
};

const AVAILABLE_MODELS = Object.keys(MODEL_CONFIG);

// Budget caps (can be configured per user/workflow)
const DEFAULT_BUDGET_CAPS = {
  perStep: 1.0, // Max $ per step
  perWorkflow: 10.0, // Max $ per workflow
};

// Calculate cost from token usage
function calculateCost(model, usage) {
  const config = MODEL_CONFIG[model];
  if (!config || !usage) return 0;

  const inputCost = ((usage.prompt_tokens || 0) / 1000) * config.inputCostPer1K;
  const outputCost =
    ((usage.completion_tokens || 0) / 1000) * config.outputCostPer1K;
  return Math.round((inputCost + outputCost) * 1000000) / 1000000; // Round to 6 decimal places
}

// Analyze task complexity and recommend a model
function analyzeTaskComplexity(prompt) {
  const promptLower = prompt.toLowerCase();
  const promptLength = prompt.length;

  // Indicators of complex tasks
  const complexIndicators = [
    /\b(architect|design|refactor|optimize|complex|advanced|multi-step|algorithm)\b/i,
    /\b(system|infrastructure|database|security|performance)\b/i,
    /\b(analyze|evaluate|compare|review|debug)\b/i,
    /\b(integration|api|microservice|distributed)\b/i,
    /\b(machine learning|ai|neural|model training)\b/i,
  ];

  // Indicators of simple tasks
  const simpleIndicators = [
    /\b(simple|basic|straightforward|quick|small)\b/i,
    /\b(format|convert|rename|list|print|log)\b/i,
    /\b(hello world|example|template|boilerplate)\b/i,
    /\b(fix typo|add comment|update version)\b/i,
  ];

  let complexityScore = 0;

  // Check prompt length (longer = likely more complex)
  if (promptLength > 500) complexityScore += 2;
  else if (promptLength > 200) complexityScore += 1;

  // Check for complex indicators
  for (const pattern of complexIndicators) {
    if (pattern.test(promptLower)) complexityScore += 2;
  }

  // Check for simple indicators
  for (const pattern of simpleIndicators) {
    if (pattern.test(promptLower)) complexityScore -= 2;
  }

  // Determine recommended model
  if (complexityScore >= 3) {
    return {
      complexity: "high",
      score: complexityScore,
      recommendedModel: "kimi-k2p5",
      reason: "Complex task detected - using premium model for best results",
    };
  } else if (complexityScore <= -1) {
    return {
      complexity: "low",
      score: complexityScore,
      recommendedModel: "kimi-k2-instruct-0905",
      reason: "Simple task detected - using cost-effective model",
    };
  } else {
    return {
      complexity: "medium",
      score: complexityScore,
      recommendedModel: "kimi-k2-instruct-0905",
      reason:
        "Standard task - using cost-effective model (upgrade if quality issues)",
    };
  }
}

// API Endpoints

// Get available models with details
app.get("/api/models", (req, res) => {
  res.json({
    models: AVAILABLE_MODELS,
    modelConfig: MODEL_CONFIG,
    budgetCaps: DEFAULT_BUDGET_CAPS,
  });
});

// Analyze prompt and recommend model
app.post("/api/analyze-prompt", (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "Prompt is required" });
  }
  const analysis = analyzeTaskComplexity(prompt);
  res.json(analysis);
});

// Create a new workflow
app.post("/api/workflows", (req, res) => {
  const { name, steps } = req.body;

  if (!name || !steps || !Array.isArray(steps)) {
    return res.status(400).json({ error: "Invalid workflow data" });
  }

  const workflow = {
    id: uuidv4(),
    name,
    steps: steps.map((step, index) => ({
      id: uuidv4(),
      order: index + 1,
      prompt: step.prompt,
      model: step.model,
      completionCriteria: step.completionCriteria || "",
      validationModel: step.validationModel || step.model,
    })),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  workflows.set(workflow.id, workflow);
  res.status(201).json(workflow);
});

// Get all workflows
app.get("/api/workflows", (req, res) => {
  res.json({ workflows: Array.from(workflows.values()) });
});

// Get a specific workflow
app.get("/api/workflows/:id", (req, res) => {
  const workflow = workflows.get(req.params.id);
  if (!workflow) {
    return res.status(404).json({ error: "Workflow not found" });
  }
  res.json(workflow);
});

// Update a workflow
app.put("/api/workflows/:id", (req, res) => {
  const { name, steps } = req.body;
  const workflow = workflows.get(req.params.id);

  if (!workflow) {
    return res.status(404).json({ error: "Workflow not found" });
  }

  workflow.name = name || workflow.name;
  workflow.steps = steps
    ? steps.map((step, index) => ({
        id: step.id || uuidv4(),
        order: index + 1,
        prompt: step.prompt,
        model: step.model,
        completionCriteria: step.completionCriteria || "",
        validationModel: step.validationModel || step.model,
      }))
    : workflow.steps;
  workflow.updatedAt = new Date().toISOString();

  workflows.set(workflow.id, workflow);
  res.json(workflow);
});

// Delete a workflow
app.delete("/api/workflows/:id", (req, res) => {
  if (!workflows.has(req.params.id)) {
    return res.status(404).json({ error: "Workflow not found" });
  }
  workflows.delete(req.params.id);
  res.status(204).send();
});

// Generate code using AI
async function generateCode(prompt, model) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are a code generator. Return only code without markdown formatting.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    }),
  });

  const data = await response.json();
  const content = data.choices[0].message.content;

  // Extract usage data if available
  const usage = data.usage || {
    prompt_tokens: Math.ceil(prompt.length / 4), // Estimate if not provided
    completion_tokens: Math.ceil(content.length / 4),
    total_tokens: Math.ceil((prompt.length + content.length) / 4),
  };

  const cost = calculateCost(model, usage);

  return {
    content,
    usage,
    cost,
    model,
  };
}

// Validate code using AI
async function validateCode(code, model, criteria) {
  const promptText = `Validate this code against the criteria.\n\nCriteria: ${criteria}\n\nCode:\n${code}`;

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            'You are a code reviewer. Check the given code against the completion criteria. Return JSON with format: {"passed": boolean, "feedback": "string"}',
        },
        {
          role: "user",
          content: promptText,
        },
      ],
    }),
  });

  const data = await response.json();
  const content = data.choices[0].message.content;

  // Extract usage data if available
  const usage = data.usage || {
    prompt_tokens: Math.ceil(promptText.length / 4),
    completion_tokens: Math.ceil(content.length / 4),
    total_tokens: Math.ceil((promptText.length + content.length) / 4),
  };

  const cost = calculateCost(model, usage);

  // Try to parse as JSON, fallback to simple check
  let validation;
  try {
    validation = JSON.parse(content);
  } catch {
    validation = {
      passed:
        !content.toLowerCase().includes("error") &&
        !content.toLowerCase().includes("fail"),
      feedback: content,
    };
  }

  return {
    ...validation,
    usage,
    cost,
    model,
  };
}

// Helper function to execute a workflow
async function executeWorkflowInternal(workflow, res) {
  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const executionId = uuidv4();
  const execution = {
    id: executionId,
    workflowId: workflow.id || "unsaved",
    workflowName: workflow.name || "Unsaved Workflow",
    status: "running",
    startedAt: new Date().toISOString(),
    steps: [],
    logs: [],
    // Cost tracking
    totalCost: 0,
    totalTokens: 0,
    budgetCap: workflow.budgetCap || DEFAULT_BUDGET_CAPS.perWorkflow,
  };

  activeExecutions.set(executionId, execution);

  const sendEvent = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const addLog = (message, type = "info") => {
    const log = { timestamp: new Date().toISOString(), message, type };
    execution.logs.push(log);
    sendEvent("log", log);
  };

  sendEvent("start", {
    executionId,
    workflowName: workflow.name || "Unsaved Workflow",
  });
  addLog(`Starting workflow: ${workflow.name || "Unsaved Workflow"}`);

  try {
    let previousOutput = "";

    // Process steps - handle both saved workflow format and direct steps array
    const stepsToExecute = workflow.steps.map((step, index) => ({
      id: step.id || uuidv4(),
      order: index + 1,
      prompt: step.prompt,
      model: step.model,
      completionCriteria: step.completionCriteria || "",
      validationModel: step.validationModel || step.model,
    }));

    for (let i = 0; i < stepsToExecute.length; i++) {
      const step = stepsToExecute[i];
      const stepResult = {
        stepId: step.id,
        order: step.order,
        status: "running",
        startedAt: new Date().toISOString(),
      };

      execution.steps.push(stepResult);
      sendEvent("step-start", { stepIndex: i, step: stepResult });
      addLog(
        `Step ${step.order}: Starting - ${step.prompt.substring(0, 50)}...`
      );

      // Build prompt with context from previous step
      let fullPrompt = step.prompt;
      if (previousOutput) {
        fullPrompt = `Previous step output:\n${previousOutput}\n\nCurrent task: ${step.prompt}`;
      }

      // Determine model to use (auto-select if enabled)
      let modelToUse = step.model;
      if (step.autoSelectModel) {
        const analysis = analyzeTaskComplexity(fullPrompt);
        modelToUse = analysis.recommendedModel;
        addLog(
          `Step ${step.order}: Auto-selected ${modelToUse} (${analysis.reason})`,
          "info"
        );
      }

      // Check budget cap before generating
      const stepBudgetCap = step.budgetCap || DEFAULT_BUDGET_CAPS.perStep;
      if (execution.totalCost >= execution.budgetCap) {
        throw new Error(
          `Workflow budget cap of $${execution.budgetCap.toFixed(4)} exceeded`
        );
      }

      // Generate code
      addLog(`Step ${step.order}: Generating code with ${modelToUse}...`);
      const generationResult = await generateCode(fullPrompt, modelToUse);

      // Track costs
      stepResult.output = generationResult.content;
      stepResult.generationUsage = generationResult.usage;
      stepResult.generationCost = generationResult.cost;
      stepResult.modelUsed = generationResult.model;
      stepResult.stepCost = generationResult.cost;

      execution.totalCost += generationResult.cost;
      execution.totalTokens += generationResult.usage.total_tokens;

      sendEvent("step-output", {
        stepIndex: i,
        output: generationResult.content,
        usage: generationResult.usage,
        cost: generationResult.cost,
        model: generationResult.model,
      });
      addLog(
        `Step ${step.order}: Code generated (${
          generationResult.usage.total_tokens
        } tokens, $${generationResult.cost.toFixed(6)})`,
        "success"
      );

      // Check if step cost exceeds budget
      if (stepResult.stepCost > stepBudgetCap) {
        addLog(
          `Step ${
            step.order
          }: Warning - step cost $${stepResult.stepCost.toFixed(
            4
          )} exceeds cap $${stepBudgetCap.toFixed(4)}`,
          "warning"
        );
      }

      // Validate if criteria exists
      if (step.completionCriteria) {
        addLog(`Step ${step.order}: Validating against criteria...`);
        const validation = await validateCode(
          generationResult.content,
          step.validationModel,
          step.completionCriteria
        );

        // Track validation costs
        stepResult.validation = {
          passed: validation.passed,
          feedback: validation.feedback,
        };
        stepResult.validationUsage = validation.usage;
        stepResult.validationCost = validation.cost;
        stepResult.stepCost += validation.cost;

        execution.totalCost += validation.cost;
        execution.totalTokens += validation.usage.total_tokens;

        sendEvent("step-validation", {
          stepIndex: i,
          validation: stepResult.validation,
          usage: validation.usage,
          cost: validation.cost,
        });

        if (validation.passed) {
          addLog(
            `Step ${step.order}: Validation passed ($${validation.cost.toFixed(
              6
            )})`,
            "success"
          );
        } else {
          addLog(
            `Step ${step.order}: Validation failed - ${validation.feedback}`,
            "warning"
          );
        }
      }

      stepResult.status = "completed";
      stepResult.completedAt = new Date().toISOString();
      sendEvent("step-complete", {
        stepIndex: i,
        step: stepResult,
        runningTotalCost: execution.totalCost,
        runningTotalTokens: execution.totalTokens,
      });
      addLog(
        `Step ${
          step.order
        }: Completed (step total: $${stepResult.stepCost.toFixed(6)})`,
        "success"
      );

      previousOutput = generationResult.content;
    }

    execution.status = "completed";
    execution.completedAt = new Date().toISOString();
    sendEvent("complete", {
      execution,
      totalCost: execution.totalCost,
      totalTokens: execution.totalTokens,
    });
    addLog(
      `Workflow completed - Total cost: $${execution.totalCost.toFixed(
        6
      )}, Total tokens: ${execution.totalTokens}`,
      "success"
    );
  } catch (error) {
    execution.status = "failed";
    execution.error = error.message;
    execution.completedAt = new Date().toISOString();
    sendEvent("error", { error: error.message });
    addLog(`Workflow failed: ${error.message}`, "error");
  }

  // Save to history
  activeExecutions.delete(executionId);
  executionHistory.push(execution);

  // Save execution to file
  const outputDir = path.join(__dirname, "..", "executions");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  fs.writeFileSync(
    path.join(outputDir, `${executionId}.json`),
    JSON.stringify(execution, null, 2)
  );

  res.end();
}

// Execute a saved workflow with SSE for real-time updates
app.get("/api/workflows/:id/execute", async (req, res) => {
  const workflow = workflows.get(req.params.id);

  if (!workflow) {
    return res.status(404).json({ error: "Workflow not found" });
  }

  await executeWorkflowInternal(workflow, res);
});

// Execute an unsaved workflow directly (POST with workflow data)
app.post("/api/execute", async (req, res) => {
  const { name, steps } = req.body;

  if (!steps || !Array.isArray(steps) || steps.length === 0) {
    return res
      .status(400)
      .json({ error: "Invalid workflow data: steps are required" });
  }

  const workflow = { name, steps };
  await executeWorkflowInternal(workflow, res);
});

// Get execution history
app.get("/api/executions", (req, res) => {
  res.json({
    executions: executionHistory.map((e) => ({
      id: e.id,
      workflowId: e.workflowId,
      workflowName: e.workflowName,
      status: e.status,
      startedAt: e.startedAt,
      completedAt: e.completedAt,
      stepsCount: e.steps.length,
      totalCost: e.totalCost || 0,
      totalTokens: e.totalTokens || 0,
    })),
  });
});

// Get specific execution details
app.get("/api/executions/:id", (req, res) => {
  const execution = executionHistory.find((e) => e.id === req.params.id);
  if (!execution) {
    return res.status(404).json({ error: "Execution not found" });
  }
  res.json(execution);
});

// Export workflow as JSON or YAML
app.get("/api/workflows/:id/export", (req, res) => {
  const workflow = workflows.get(req.params.id);
  if (!workflow) {
    return res.status(404).json({ error: "Workflow not found" });
  }

  const format = req.query.format || "json";

  // Create exportable workflow (remove internal IDs, add metadata)
  const exportData = {
    version: "1.0",
    exportedAt: new Date().toISOString(),
    workflow: {
      name: workflow.name,
      steps: workflow.steps.map((step) => ({
        prompt: step.prompt,
        model: step.model,
        completionCriteria: step.completionCriteria || "",
        validationModel: step.validationModel,
        autoSelectModel: step.autoSelectModel || false,
        budgetCap: step.budgetCap || null,
      })),
      budgetCap: workflow.budgetCap || null,
    },
  };

  if (format === "yaml") {
    // Simple YAML conversion (no external dependency)
    const yamlContent = convertToYaml(exportData);
    res.setHeader("Content-Type", "text/yaml");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${workflow.name.replace(/[^a-z0-9]/gi, "_")}.yaml"`
    );
    res.send(yamlContent);
  } else {
    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${workflow.name.replace(/[^a-z0-9]/gi, "_")}.json"`
    );
    res.json(exportData);
  }
});

// Simple YAML converter (for basic structures)
function convertToYaml(obj, indent = 0) {
  const spaces = "  ".repeat(indent);
  let yaml = "";

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      yaml += `${spaces}${key}: null\n`;
    } else if (Array.isArray(value)) {
      yaml += `${spaces}${key}:\n`;
      for (const item of value) {
        if (typeof item === "object") {
          yaml += `${spaces}- \n`;
          const itemYaml = convertToYaml(item, indent + 2);
          yaml +=
            itemYaml
              .split("\n")
              .map((line) => (line ? `${spaces}  ${line}` : ""))
              .join("\n") + "\n";
        } else {
          yaml += `${spaces}  - ${JSON.stringify(item)}\n`;
        }
      }
    } else if (typeof value === "object") {
      yaml += `${spaces}${key}:\n`;
      yaml += convertToYaml(value, indent + 1);
    } else if (
      typeof value === "string" &&
      (value.includes("\n") || value.includes(":"))
    ) {
      yaml += `${spaces}${key}: |\n`;
      value.split("\n").forEach((line) => {
        yaml += `${spaces}  ${line}\n`;
      });
    } else {
      yaml += `${spaces}${key}: ${JSON.stringify(value)}\n`;
    }
  }

  return yaml;
}

// Import workflow from JSON or YAML
app.post("/api/workflows/import", (req, res) => {
  try {
    let importData = req.body;

    // If it's a string, try to parse as YAML (simple parser)
    if (typeof importData === "string") {
      try {
        importData = JSON.parse(importData);
      } catch {
        return res
          .status(400)
          .json({ error: "Invalid import format. Please provide valid JSON." });
      }
    }

    // Validate import structure
    if (
      !importData.workflow ||
      !importData.workflow.name ||
      !importData.workflow.steps
    ) {
      return res
        .status(400)
        .json({
          error:
            "Invalid workflow format. Must include workflow.name and workflow.steps",
        });
    }

    // Create new workflow from import
    const workflow = {
      id: uuidv4(),
      name: importData.workflow.name,
      steps: importData.workflow.steps.map((step, index) => ({
        id: uuidv4(),
        order: index + 1,
        prompt: step.prompt,
        model: step.model || AVAILABLE_MODELS[0],
        completionCriteria: step.completionCriteria || "",
        validationModel:
          step.validationModel || step.model || AVAILABLE_MODELS[0],
        autoSelectModel: step.autoSelectModel || false,
        budgetCap: step.budgetCap || null,
      })),
      budgetCap: importData.workflow.budgetCap || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      importedFrom: importData.version ? `v${importData.version}` : "unknown",
    };

    workflows.set(workflow.id, workflow);
    res.status(201).json(workflow);
  } catch (error) {
    res.status(400).json({ error: `Import failed: ${error.message}` });
  }
});

// Export current workflow configuration (for unsaved workflows)
app.post("/api/workflows/export", (req, res) => {
  const { name, steps, budgetCap } = req.body;

  if (!steps || !Array.isArray(steps)) {
    return res.status(400).json({ error: "Invalid workflow data" });
  }

  const format = req.query.format || "json";

  const exportData = {
    version: "1.0",
    exportedAt: new Date().toISOString(),
    workflow: {
      name: name || "Exported Workflow",
      steps: steps.map((step) => ({
        prompt: step.prompt,
        model: step.model,
        completionCriteria: step.completionCriteria || "",
        validationModel: step.validationModel,
        autoSelectModel: step.autoSelectModel || false,
        budgetCap: step.budgetCap || null,
      })),
      budgetCap: budgetCap || null,
    },
  };

  if (format === "yaml") {
    const yamlContent = convertToYaml(exportData);
    res.setHeader("Content-Type", "text/yaml");
    res.send(yamlContent);
  } else {
    res.json(exportData);
  }
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", apiKeyConfigured: !!API_KEY });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API Key configured: ${!!API_KEY}`);
});
