# Workflow Builder

A web application for creating and running AI-powered code generation workflows.

## Features

- **Create Workflows**: Build multi-step workflows with custom prompts
- **Configure Models**: Select different AI models for generation and validation
- **Completion Criteria**: Define when each step is considered "done"
- **Real-time Progress**: Watch workflow execution with live updates
- **Execution History**: View past runs and their outputs

## Project Structure

```
unbound/
├── backend/          # Express.js API server
│   ├── server.js     # Main server file
│   └── package.json
├── frontend/         # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── WorkflowBuilder.jsx
│   │   │   ├── StepCard.jsx
│   │   │   ├── ExecutionPanel.jsx
│   │   │   ├── ExecutionHistory.jsx
│   │   │   ├── ExecutionDetail.jsx
│   │   │   └── OutputModal.jsx
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   └── package.json
├── executions/       # Saved execution results (auto-created)
└── .env              # API key configuration
```

## Setup

### 1. Configure API Key

Make sure your `.env` file contains your Unbound API key:

```
UNBOUND_API_KEY=your_api_key_here
```

### 2. Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Start the Application

**Terminal 1 - Backend:**

```bash
cd backend
npm start
```

The API server will run on http://localhost:3001

**Terminal 2 - Frontend:**

```bash
cd frontend
npm run dev
```

The frontend will run on http://localhost:5173

## Usage

1. **Create a Workflow**

   - Enter a workflow name
   - Click "Add Step" to add steps
   - For each step, configure:
     - Prompt (what the AI should generate)
     - Generation Model
     - Validation Model
     - Completion Criteria (optional)

2. **Save the Workflow**

   - Click "Save Workflow" to save your configuration

3. **Run the Workflow**

   - Select a saved workflow
   - Click "Run Workflow"
   - Watch real-time progress in the Execution panel
   - View logs as they stream in

4. **View Results**
   - Click "View Output" on any completed step
   - Check the History tab for past executions

## API Endpoints

| Method | Endpoint                   | Description             |
| ------ | -------------------------- | ----------------------- |
| GET    | /api/models                | Get available AI models |
| GET    | /api/workflows             | List all workflows      |
| POST   | /api/workflows             | Create a new workflow   |
| GET    | /api/workflows/:id         | Get a specific workflow |
| PUT    | /api/workflows/:id         | Update a workflow       |
| DELETE | /api/workflows/:id         | Delete a workflow       |
| GET    | /api/workflows/:id/execute | Execute workflow (SSE)  |
| GET    | /api/executions            | List execution history  |
| GET    | /api/executions/:id        | Get execution details   |
| GET    | /api/health                | Health check            |
