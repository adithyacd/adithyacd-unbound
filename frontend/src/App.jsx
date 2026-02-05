import { useState, useEffect } from 'react'
import './App.css'
import WorkflowBuilder from './components/WorkflowBuilder'
import ExecutionHistory from './components/ExecutionHistory'
import ExecutionDetail from './components/ExecutionDetail'

const API_BASE = 'http://localhost:3001/api'

function App() {
  const [activeTab, setActiveTab] = useState('builder')
  const [models, setModels] = useState([])
  const [modelConfig, setModelConfig] = useState({})
  const [budgetCaps, setBudgetCaps] = useState({})
  const [selectedExecution, setSelectedExecution] = useState(null)

  useEffect(() => {
    // Fetch available models with config
    fetch(`${API_BASE}/models`)
      .then(res => res.json())
      .then(data => {
        setModels(data.models)
        setModelConfig(data.modelConfig || {})
        setBudgetCaps(data.budgetCaps || {})
      })
      .catch(err => console.error('Failed to fetch models:', err))
  }, [])

  return (
    <div className="app">
      <header className="header">
        <h1><span>Workflow</span> Builder</h1>
        <nav className="nav-tabs">
          <button 
            className={activeTab === 'builder' ? 'active' : ''} 
            onClick={() => setActiveTab('builder')}
          >
            Builder
          </button>
          <button 
            className={activeTab === 'history' ? 'active' : ''} 
            onClick={() => { setActiveTab('history'); setSelectedExecution(null); }}
          >
            History
          </button>
        </nav>
      </header>

      <main className="main-content">
        {activeTab === 'builder' && (
          <WorkflowBuilder 
            models={models} 
            modelConfig={modelConfig}
            budgetCaps={budgetCaps}
            apiBase={API_BASE} 
          />
        )}
        {activeTab === 'history' && !selectedExecution && (
          <ExecutionHistory 
            apiBase={API_BASE} 
            onSelectExecution={setSelectedExecution}
          />
        )}
        {activeTab === 'history' && selectedExecution && (
          <ExecutionDetail 
            executionId={selectedExecution} 
            apiBase={API_BASE}
            onBack={() => setSelectedExecution(null)}
          />
        )}
      </main>
    </div>
  )
}

export default App
