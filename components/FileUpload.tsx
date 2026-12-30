'use client'

import { useCallback, useState } from 'react'
import { Upload, FileSpreadsheet, CheckCircle, Loader2 } from 'lucide-react'

interface FileUploadProps {
  onFileUpload: (file: File) => void
  loading: boolean
}

export function FileUpload({ onFileUpload, loading }: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setDragActive(false)

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        const file = e.dataTransfer.files[0]
        if (file.name.endsWith('.xlsx') || file.name.endsWith('.xlsm') || file.name.endsWith('.xls')) {
          setSelectedFile(file)
        } else {
          alert('Please upload an Excel file (.xlsx, .xlsm, or .xls)')
        }
      }
    },
    []
  )

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0])
    }
  }

  const handleUpload = () => {
    if (selectedFile) {
      onFileUpload(selectedFile)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Upload Excel File</h2>
          <p className="text-gray-600">
            Upload your aircraft maintenance data in Excel format. The system will automatically detect columns and analyze patterns.
          </p>
        </div>

        <div
          className={`relative border-2 border-dashed rounded-lg p-12 text-center transition-all ${
            dragActive
              ? 'border-primary-500 bg-primary-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            type="file"
            id="file-upload"
            className="hidden"
            accept=".xlsx,.xlsm,.xls"
            onChange={handleChange}
            disabled={loading}
          />

          <div className="space-y-4">
            {selectedFile ? (
              <div className="flex flex-col items-center space-y-3">
                <div className="bg-green-100 p-3 rounded-full">
                  <CheckCircle className="w-12 h-12 text-green-600" />
                </div>
                <div>
                  <p className="text-lg font-medium text-gray-900">{selectedFile.name}</p>
                  <p className="text-sm text-gray-500">
                    {(selectedFile.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-3">
                <div className="bg-primary-100 p-3 rounded-full">
                  <Upload className="w-12 h-12 text-primary-600" />
                </div>
                <div>
                  <p className="text-lg font-medium text-gray-900">
                    Drop your Excel file here
                  </p>
                  <p className="text-sm text-gray-500">or click to browse</p>
                </div>
              </div>
            )}

            <div className="flex justify-center space-x-3">
              <label
                htmlFor="file-upload"
                className="btn-secondary cursor-pointer inline-flex items-center"
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                {selectedFile ? 'Choose Different File' : 'Choose File'}
              </label>

              {selectedFile && (
                <button
                  onClick={handleUpload}
                  disabled={loading}
                  className="btn-primary inline-flex items-center"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Start Analysis
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
            <h3 className="font-medium text-blue-900 mb-2">Required Columns</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Aircraft Registration (AC Reg)</li>
              <li>• Issue Date</li>
              <li>• Description / Defect</li>
            </ul>
          </div>

          <div className="bg-green-50 p-4 rounded-lg border border-green-100">
            <h3 className="font-medium text-green-900 mb-2">Optional Columns</h3>
            <ul className="text-sm text-green-700 space-y-1">
              <li>• ATA Code / ATA Code 2</li>
              <li>• Action Text / Corrective</li>
              <li>• Rectification</li>
            </ul>
          </div>

          <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
            <h3 className="font-medium text-purple-900 mb-2">Date Format</h3>
            <ul className="text-sm text-purple-700 space-y-1">
              <li>• DD-MM-YYYY (preferred)</li>
              <li>• DD/MM/YYYY</li>
              <li>• YYYY-MM-DD</li>
            </ul>
          </div>
        </div>
      </div>

      {loading && (
        <div className="card">
          <div className="flex items-center space-x-4">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
            <div>
              <h3 className="font-medium text-gray-900">Processing your data...</h3>
              <p className="text-sm text-gray-600">This may take a few moments depending on file size</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex items-center text-sm text-gray-600">
              <div className="w-2 h-2 bg-primary-600 rounded-full mr-2 animate-pulse"></div>
              Detecting columns and validating data
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <div className="w-2 h-2 bg-primary-600 rounded-full mr-2 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
              Extracting ATA codes and normalizing text
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <div className="w-2 h-2 bg-primary-600 rounded-full mr-2 animate-pulse" style={{ animationDelay: '0.4s' }}></div>
              Applying TF-IDF vectorization
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <div className="w-2 h-2 bg-primary-600 rounded-full mr-2 animate-pulse" style={{ animationDelay: '0.6s' }}></div>
              Running DBSCAN and Connected Components
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <div className="w-2 h-2 bg-primary-600 rounded-full mr-2 animate-pulse" style={{ animationDelay: '0.8s' }}></div>
              Generating clusters and calculating metrics
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
