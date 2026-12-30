// The analyzer: one page that reads an Excel file, clusters it and writes the
// result back out, entirely inside the browser tab. Nothing is uploaded.
//
// Build with:  npm run build
// Output:      docs/watchlist-analyzer.html  (one self-contained file)

import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as XLSX from 'xlsx'

import { FileUpload } from '@/components/FileUpload'
import { ThresholdConfig } from '@/components/ThresholdConfig'
import { ResultsView, DEFAULT_RESULT_FILTERS } from '@/components/ResultsView'
import { DetailsView } from '@/components/DetailsView'
import { ThresholdSettings, WatchlistResult, ClusteringEngine } from '@/lib/types'
import { analyzeWatchlist, DEFAULT_THRESHOLDS } from '@/lib/watchlist-analyzer'
import { generateExcelFile } from '@/lib/excel-export'
import { Database, Settings, FileSpreadsheet, Info } from 'lucide-react'

function App() {
  const [thresholds, setThresholds] = useState<ThresholdSettings>({ ...DEFAULT_THRESHOLDS })
  const [engine, setEngine] = useState<ClusteringEngine>('coherence')
  const [results, setResults] = useState<WatchlistResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'upload' | 'config' | 'results' | 'details'>('upload')
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null)

  const [resultsFilterState, setResultsFilterState] = useState({
    searchTerm: '',
    filterATA: [] as string[],
    ...DEFAULT_RESULT_FILTERS,
    sortBy: 'count' as 'ata4' | 'clusterId' | 'count' | 'date' | 'ac' | 'meanSimilarity' | 'topkSimilarity',
    sortOrder: 'desc' as 'asc' | 'desc',
  })

  // Parse the workbook and cluster it, both in this tab.
  const handleFileUpload = async (file: File) => {
    setLoading(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet)

      if (!jsonData || jsonData.length === 0) {
        throw new Error('No data found in Excel file')
      }

      // Yield one frame so the spinner actually paints before the main thread
      // is blocked by the clustering pass.
      await new Promise((resolve) => setTimeout(resolve, 30))

      const data = analyzeWatchlist(jsonData, thresholds, engine)
      setResults(data)
      setActiveTab('results')
    } catch (err: any) {
      setError(err.message || 'An error occurred during analysis')
    } finally {
      setLoading(false)
    }
  }

  // Replaces POST /api/download — builds the .xlsx in the tab and saves it.
  const handleDownloadExcel = async () => {
    if (!results) return

    try {
      const bytes = await generateExcelFile(results.watchlist, results.details)
      // Hand Blob a plain ArrayBuffer sliced to exactly the bytes we own —
      // passing the Uint8Array view directly trips lib.dom's ArrayBufferLike
      // typing, and .buffer alone can be wider than the view.
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      const blob = new Blob([ab], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'WATCHLIST.xlsx'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err: any) {
      setError('Failed to generate Excel file: ' + err.message)
    }
  }

  const handleClusterClick = (clusterId: string) => {
    setSelectedClusterId(clusterId)
    setActiveTab('details')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-primary-600 p-2 rounded-lg">
                <Database className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Watchlist Analyzer</h1>
                <p className="text-sm text-gray-600 mt-1">
                  Aircraft technical log book entries clustering
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="badge badge-success">Offline — data stays on this computer</span>
              <span className="badge badge-primary">TF-IDF + Coherence</span>
            </div>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('upload')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'upload'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <FileSpreadsheet className="w-4 h-4" />
                <span>Upload Data</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'config'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Settings className="w-4 h-4" />
                <span>Threshold Config</span>
              </div>
            </button>
            <button
              onClick={() => {
                setActiveTab('results')
                setSelectedClusterId(null)
              }}
              disabled={!results}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                activeTab === 'results'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Database className="w-4 h-4" />
                <span>Results</span>
                {results && <span className="ml-2 badge badge-primary">{results.watchlist.length}</span>}
              </div>
            </button>
            <button
              onClick={() => setActiveTab('details')}
              disabled={!results}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                activeTab === 'details'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4" />
                <span>Details</span>
                {results && <span className="ml-2 badge badge-info">{results.details.length}</span>}
              </div>
            </button>
          </nav>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="ml-auto flex-shrink-0 text-red-400 hover:text-red-600"
              >
                <span className="sr-only">Close</span>
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'upload' && <FileUpload onFileUpload={handleFileUpload} loading={loading} />}

        {activeTab === 'config' && (
          <ThresholdConfig
            thresholds={thresholds}
            onChange={setThresholds}
            engine={engine}
            onEngineChange={setEngine}
          />
        )}

        {activeTab === 'results' && results && (
          <ResultsView
            results={results.watchlist}
            excludedRoutine={results.excludedRoutine}
            onDownload={handleDownloadExcel}
            onClusterClick={handleClusterClick}
            filterState={resultsFilterState}
            onFilterStateChange={setResultsFilterState}
          />
        )}

        {activeTab === 'details' && results && (
          <DetailsView
            details={results.details}
            selectedClusterId={selectedClusterId}
            onClusterIdChange={setSelectedClusterId}
            onBackToResults={() => setActiveTab('results')}
          />
        )}
      </main>

      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-500">
            <p>Watchlist Analyzer</p>
            <p className="mt-1">
              Runs entirely in this browser tab. No upload, no server, no network connection needed.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

const container = document.getElementById('root')
if (container) createRoot(container).render(<App />)
