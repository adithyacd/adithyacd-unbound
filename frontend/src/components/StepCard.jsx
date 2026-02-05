function StepCard({ 
  step, 
  index, 
  models, 
  onUpdate, 
  onRemove, 
  onMoveUp, 
  onMoveDown,
  isFirst,
  isLast 
}) {
  return (
    <div className="step-card">
      <div className="step-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className="step-number">{index + 1}</span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Step</span>
        </div>
        <div className="step-actions">
          <button 
            className="btn-icon" 
            onClick={onMoveUp} 
            disabled={isFirst}
            title="Move Up"
          >
            ↑
          </button>
          <button 
            className="btn-icon" 
            onClick={onMoveDown} 
            disabled={isLast}
            title="Move Down"
          >
            ↓
          </button>
          <button 
            className="btn-icon delete" 
            onClick={onRemove}
            title="Remove Step"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="form-group">
        <label>Prompt</label>
        <textarea
          value={step.prompt}
          onChange={(e) => onUpdate({ prompt: e.target.value })}
          placeholder="Describe what this step should generate..."
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div className="form-group">
          <label>Generation Model</label>
          <select
            value={step.model}
            onChange={(e) => onUpdate({ model: e.target.value })}
          >
            {models.map(model => (
              <option key={model} value={model}>{model}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Validation Model</label>
          <select
            value={step.validationModel}
            onChange={(e) => onUpdate({ validationModel: e.target.value })}
          >
            {models.map(model => (
              <option key={model} value={model}>{model}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label>Completion Criteria (optional)</label>
        <textarea
          value={step.completionCriteria}
          onChange={(e) => onUpdate({ completionCriteria: e.target.value })}
          placeholder="Define when this step is considered complete..."
          style={{ minHeight: '70px' }}
        />
      </div>
    </div>
  )
}

export default StepCard
