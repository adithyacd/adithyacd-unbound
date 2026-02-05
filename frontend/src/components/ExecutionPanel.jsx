import { useState } from 'react'
import OutputModal from './OutputModal'

function ExecutionPanel({ steps, executionState, logs, isExecuting }) {
  const [selectedOutput, setSelectedOutput] = useState(null)

  const getStatusText = () => {
    if (!executionState) return 'Idle'
    switch (executionState.status) {
      case 'running': return 'Running...'
      case 'completed': return 'Completed'
      case 'failed': return 'Failed'
      default: return 'Idle'
    }
  }

  const getStatusClass = () => {
    if (!executionState) return 'idle'
    return executionState.status
  }

  return (
    <div className="execution-panel">
      <h2>Execution Progress</h2>

      <div className="execution-status">
        <span className={`status-dot ${getStatusClass()}`}></span>
        <span>Status: {getStatusText()}</span>
      </div>

      {/* Progress Steps */}
      <div className="progress-steps">
        {steps.length === 0 ? (
          <div className="empty-state">
            <p>Add steps to your workflow to see execution progress here.</p>
          </div>
        ) : (
          steps.map((step, index) => {
            const stepState = executionState?.steps?.[index]
            const status = stepState?.status || 'pending'
            
            return (
              <div key={step.id} className="progress-step">
                <div className="progress-step-indicator">
                  <div className={`progress-step-number ${status}`}>
                    {status === 'completed' ? '✓' : index + 1}
                  </div>
                </div>
                <div className="progress-step-content">
                  <h4>Step {index + 1}: {step.prompt.substring(0, 40)}...</h4>
                  <p>Model: {step.model}</p>
                  {stepState?.validation && (
                    <p style={{ 
                      color: stepState.validation.passed ? 'var(--success)' : 'var(--warning)',
                      marginTop: '0.25rem'
                    }}>
                      Validation: {stepState.validation.passed ? '✓ Passed' : '⚠ Issues found'}
                    </p>
                  )}
                  {stepState?.output && (
                    <button 
                      className="btn btn-secondary"
                      style={{ marginTop: '0.5rem', padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
                      onClick={() => setSelectedOutput({ index, output: stepState.output, validation: stepState.validation })}
                    >
                      View Output
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Logs */}
      <div>
        <h3 style={{ fontSize: '0.95rem', marginBottom: '0.75rem' }}>Logs</h3>
        <div className="logs-container">
          {logs.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
              No logs yet. Run a workflow to see execution logs.
            </div>
          ) : (
            logs.map((log, index) => (
              <div key={index} className={`log-entry ${log.type}`}>
                <span className="timestamp">[{log.timestamp}]</span>
                <span className="message">{log.message}</span>
              </div>
            ))
          )}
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
  )
}

export default ExecutionPanel
