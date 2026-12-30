'use client'

import { ThresholdSettings, ClusteringEngine } from '@/lib/types'
import { DEFAULT_THRESHOLDS } from '@/lib/watchlist-analyzer'
import { Settings, RotateCcw, Sliders, Cpu } from 'lucide-react'
import { useState } from 'react'

interface ThresholdConfigProps {
  thresholds: ThresholdSettings
  onChange: (thresholds: ThresholdSettings) => void
  engine: ClusteringEngine
  onEngineChange: (engine: ClusteringEngine) => void
}

export function ThresholdConfig({ thresholds, onChange, engine, onEngineChange }: ThresholdConfigProps) {
  const handleChange = (key: keyof ThresholdSettings, value: number) => {
    onChange({ ...thresholds, [key]: value })
  }

  const handleReset = () => {
    onChange(DEFAULT_THRESHOLDS)
  }

  // Only the thresholds the coherence-first engine actually uses are exposed.
  // (The legacy dense-fraction / medoid-top-K / trim / soft-attach parameters
  // were dropped when clustering moved to the quality-threshold algorithm.)
  const configs = [
    {
      section: 'Coherence',
      items: [
        {
          key: 'pairSimThreshold' as const,
          label: 'Coherence Radius',
          description: 'How similar every record must be to its cluster centre. Higher = tighter, more coherent groups (fewer records grouped).',
          min: 0.2,
          max: 0.8,
          step: 0.01,
          isPercentage: true,
        },
        {
          key: 'minMeanIntra' as const,
          label: 'Min Mean Similarity',
          description: 'Rejects a cluster if its average internal similarity is below this. Prunes the loosest groups.',
          min: 0,
          max: 1,
          step: 0.01,
          isPercentage: true,
        },
      ],
    },
    {
      section: 'Cluster Acceptance',
      items: [
        {
          key: 'minClusterSize' as const,
          label: 'Min Cluster Size',
          description: 'Records needed to form a cluster',
          min: 2,
          max: 20,
          step: 1,
          isPercentage: false,
        },
        {
          key: 'minUniqueAC' as const,
          label: 'Min Unique Aircraft',
          description: 'Different aircraft a repeat must span',
          min: 1,
          max: 20,
          step: 1,
          isPercentage: false,
        },
      ],
    },
  ]

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <Sliders className="w-5 h-5 mr-2 text-primary-600" />
              Threshold Configuration
            </h2>
            <p className="text-xs text-gray-600 mt-1">
              Adjust settings to control clustering behavior
            </p>
          </div>
          <button
            onClick={handleReset}
            className="btn-secondary inline-flex items-center text-xs px-3 py-1.5"
          >
            <RotateCcw className="w-3 h-3 mr-1" />
            Reset
          </button>
        </div>

        {/* Clustering Engine Selection */}
        <div className="mb-4 p-3 bg-gradient-to-r from-primary-50 to-blue-50 rounded-lg border border-primary-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Cpu className="w-4 h-4 text-primary-600 mr-2" />
              <span className="text-sm font-semibold text-gray-900">Clustering Engine:</span>
            </div>
            <div className="flex gap-2">
              {([
                ['coherence', 'Coherence'],
                ['average', 'Average-Link'],
                ['ensemble', 'Ensemble'],
                ['tfidf', 'TF-IDF'],
                ['cc', 'CC'],
              ] as [ClusteringEngine, string][]).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => onEngineChange(value)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-all ${
                    engine === value
                      ? 'bg-primary-600 text-white shadow-md'
                      : 'bg-white text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-gray-600 mt-2">
            {engine === 'coherence' && '🎯 Coherence-first (default): every record stays within the Coherence Radius of its cluster centre — tight, meaningful groups, no chaining. Recommended.'}
            {engine === 'average' && '🧲 Average-Link (UPGMA): merges groups while their whole-group average similarity stays above the Coherence Radius. Most internally-similar groups (highest precision), slightly fewer records grouped.'}
            {engine === 'ensemble' && '🔀 Ensemble: union of TF-IDF/DBSCAN + Connected Components. Higher recall but can chain loosely related records.'}
            {engine === 'tfidf' && '📊 TF-IDF with DBSCAN density clustering'}
            {engine === 'cc' && '🔗 Connected-components (single-link) clustering — can chain loosely related records'}
          </p>
        </div>

        <div className="space-y-3">
          {configs.map((section) => (
            <div key={section.section} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <h3 className="text-xs font-semibold text-gray-700 mb-2">{section.section}</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {section.items.map((item) => (
                  <div key={item.key} className="bg-white p-2.5 rounded border border-gray-200">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-gray-900">{item.label}</label>
                      <span className="text-sm font-bold text-primary-600">
                        {item.isPercentage 
                          ? `${Math.round(thresholds[item.key] * 100)}%` 
                          : thresholds[item.key]}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mb-2">{item.description}</p>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      value={thresholds[item.key]}
                      onChange={(e) => handleChange(item.key, parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                    />
                    <div className="flex justify-between text-xs text-gray-400 mt-1">
                      <span>{item.isPercentage ? '0%' : item.min}</span>
                      <span>{item.isPercentage ? '100%' : item.max}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card bg-blue-50 border-blue-200 p-3">
          <div className="flex items-start space-x-2">
            <div className="text-lg">💡</div>
            <div className="flex-1">
              <h3 className="text-xs font-semibold text-blue-900 mb-1">Quick Tips</h3>
              <ul className="text-xs text-blue-800 space-y-1">
                <li>• <strong>Default values</strong> work well for most cases</li>
                <li>• <strong>Higher Coherence Radius</strong> = tighter, more similar groups</li>
                <li>• <strong>Lower radius</strong> = more records grouped, looser</li>
                <li>• <strong>Ensemble</strong> recommended for best results</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="card bg-yellow-50 border-yellow-200 p-3">
          <div className="flex items-start space-x-2">
            <div className="text-lg">⚠️</div>
            <div className="flex-1">
              <h3 className="text-xs font-semibold text-yellow-900 mb-1">Important</h3>
              <ul className="text-xs text-yellow-800 space-y-1">
                <li>• Changes apply to <strong>new analysis</strong> only</li>
                <li>• Re-upload file after adjusting settings</li>
                <li>• Start with small adjustments (±5%)</li>
                <li>• Use Reset button if needed</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 16px;
          height: 16px;
          background: #0284c7;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid white;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        }

        .slider::-moz-range-thumb {
          width: 16px;
          height: 16px;
          background: #0284c7;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid white;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        }

        .slider::-webkit-slider-thumb:hover {
          background: #0369a1;
          transform: scale(1.1);
        }

        .slider::-moz-range-thumb:hover {
          background: #0369a1;
          transform: scale(1.1);
        }
      `}</style>
    </div>
  )
}
