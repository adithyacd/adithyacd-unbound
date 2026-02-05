import { useState, useEffect } from 'react';

function StepCard({ 
  step, 
  index, 
  models,
  modelConfig, 
  onUpdate, 
  onRemove, 
  onMoveUp, 
  onMoveDown,
  isFirst,
  isLast,
  apiBase
}) {
  const [recommendation, setRecommendation] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Analyze prompt when it changes and auto-select is enabled
  useEffect(() => {
    if (step.autoSelectModel && step.prompt && step.prompt.length > 20) {
      const debounceTimer = setTimeout(() => {
        analyzePrompt(step.prompt);
      }, 500);
      return () => clearTimeout(debounceTimer);
    }
  }, [step.prompt, step.autoSelectModel]);

  const analyzePrompt = async (prompt) => {
    if (!apiBase) return;
    setIsAnalyzing(true);
    try {
      const res = await fetch(`${apiBase}/analyze-prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data = await res.json();
      setRecommendation(data);
      if (step.autoSelectModel) {
        onUpdate({ model: data.recommendedModel });
      }
    } catch (err) {
      console.error('Failed to analyze prompt:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getModelCostInfo = (modelName) => {
    if (!modelConfig || !modelConfig[modelName]) return null;
    const config = modelConfig[modelName];
    return `$${config.inputCostPer1K}/1K in, $${config.outputCostPer1K}/1K out`;
  };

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

      {/* Auto Model Selection Toggle */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.75rem', 
        marginBottom: '1rem',
        padding: '0.75rem',
        background: 'var(--bg-tertiary)',
        borderRadius: '8px'
      }}>
        <label style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.5rem',
          cursor: 'pointer',
          margin: 0,
          fontSize: '0.9rem'
        }}>
          <input
            type="checkbox"
            checked={step.autoSelectModel || false}
            onChange={(e) => onUpdate({ autoSelectModel: e.target.checked })}
            style={{ width: '16px', height: '16px' }}
          />
          Auto-select model based on task complexity
        </label>
        {isAnalyzing && (
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Analyzing...
          </span>
        )}
      </div>

      {/* Model Recommendation */}
      {recommendation && step.autoSelectModel && (
        <div style={{
          padding: '0.75rem',
          background: recommendation.complexity === 'high' ? 'rgba(255, 193, 7, 0.1)' : 'rgba(76, 175, 80, 0.1)',
          border: `1px solid ${recommendation.complexity === 'high' ? 'var(--warning)' : 'var(--success)'}`,
          borderRadius: '8px',
          marginBottom: '1rem',
          fontSize: '0.85rem'
        }}>
          <div style={{ fontWeight: 500, marginBottom: '0.25rem' }}>
            {recommendation.complexity === 'high' ? '🔥' : recommendation.complexity === 'low' ? '⚡' : '📊'} 
            {' '}Complexity: {recommendation.complexity.toUpperCase()}
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            {recommendation.reason}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div className="form-group">
          <label>Generation Model</label>
          <select
            value={step.model}
            onChange={(e) => onUpdate({ model: e.target.value })}
            disabled={step.autoSelectModel}
            style={{ opacity: step.autoSelectModel ? 0.7 : 1 }}
          >
            {models.map(model => (
              <option key={model} value={model}>{model}</option>
            ))}
          </select>
          {modelConfig && modelConfig[step.model] && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'block' }}>
              {getModelCostInfo(step.model)}
            </span>
          )}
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
          {modelConfig && modelConfig[step.validationModel] && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'block' }}>
              {getModelCostInfo(step.validationModel)}
            </span>
          )}
        </div>
      </div>

      {/* Budget Cap */}
      <div className="form-group">
        <label>Step Budget Cap (optional)</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: 'var(--text-secondary)' }}>$</span>
          <input
            type="number"
            step="0.01"
            min="0"
            value={step.budgetCap || ''}
            onChange={(e) => onUpdate({ budgetCap: e.target.value ? parseFloat(e.target.value) : null })}
            placeholder="1.00"
            style={{ flex: 1 }}
          />
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          Maximum cost allowed for this step (leave empty for no limit)
        </span>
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
