'use client'

import { useState, useMemo } from 'react'
import { DetailRow } from '@/lib/types'
import { Search, Filter, ArrowLeft } from 'lucide-react'
import { format } from 'date-fns'

interface DetailsViewProps {
  details: DetailRow[]
  selectedClusterId?: string | null
  onClusterIdChange?: (clusterId: string | null) => void
  onBackToResults?: () => void
}

export function DetailsView({ details, selectedClusterId, onClusterIdChange, onBackToResults }: DetailsViewProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCluster, setFilterCluster] = useState<string>(selectedClusterId || '')

  // Update local filter when selectedClusterId changes
  useMemo(() => {
    if (selectedClusterId) {
      setFilterCluster(selectedClusterId)
    }
  }, [selectedClusterId])

  // Get unique cluster IDs
  const clusterIds = useMemo(() => 
    Array.from(new Set(details.map((d) => d.clusterId))).sort(),
    [details]
  )

  // Filter details
  const filteredDetails = useMemo(() => {
    return details.filter((d) => {
      const matchesSearch =
        searchTerm === '' ||
        d.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.acReg.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.actionText && d.actionText.toLowerCase().includes(searchTerm.toLowerCase()))

      const matchesCluster = filterCluster === '' || d.clusterId === filterCluster

      return matchesSearch && matchesCluster
    })
  }, [details, searchTerm, filterCluster])

  const formatDate = (dateValue: any) => {
    try {
      let date: Date
      
      // If it's already a Date object
      if (dateValue instanceof Date) {
        date = dateValue
      } else {
        // Parse the date string or value
        const str = String(dateValue).trim()
        
        // Check if it's an Excel serial number — the whole string must be
        // numeric, or parseFloat("2026-04-05") misreads an ISO date as 2026
        const excelSerial = /^\d+(\.\d+)?$/.test(str) ? parseFloat(str) : NaN
        if (!isNaN(excelSerial) && excelSerial > 1000 && excelSerial < 100000) {
          // Excel serial date: days since 1900-01-01
          const excelEpoch = new Date(1900, 0, 1)
          const daysOffset = excelSerial - 2 // Adjust for Excel's 1900 leap year bug
          date = new Date(excelEpoch.getTime() + daysOffset * 24 * 60 * 60 * 1000)
        } else {
          date = new Date(dateValue)
        }
      }
      
      if (isNaN(date.getTime())) return String(dateValue)
      return format(date, 'dd-MM-yyyy')
    } catch {
      return String(dateValue)
    }
  }

  const clearClusterFilter = () => {
    setFilterCluster('')
    if (onClusterIdChange) {
      onClusterIdChange(null)
    }
  }

  const handleBackToResults = () => {
    if (onBackToResults) {
      onBackToResults()
    }
  }

  // Group by cluster for summary
  const clusterSummary = useMemo(() => {
    const summary = new Map<string, { count: number; ata4: string }>()
    filteredDetails.forEach(d => {
      if (!summary.has(d.clusterId)) {
        summary.set(d.clusterId, { count: 0, ata4: d.ata4 })
      }
      const current = summary.get(d.clusterId)!
      summary.set(d.clusterId, { ...current, count: current.count + 1 })
    })
    return summary
  }, [filteredDetails])

  return (
    <div className="space-y-6">
      {/* Header with cluster info and Back button */}
      {filterCluster && (
        <div className="card bg-primary-50 border-primary-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-primary-900">
                Viewing Cluster: {filterCluster}
              </h3>
              <p className="text-sm text-primary-700 mt-1">
                {filteredDetails.length} record{filteredDetails.length !== 1 ? 's' : ''} in this cluster
              </p>
            </div>
            <div className="flex gap-2">
              {onBackToResults && (
                <button
                  onClick={handleBackToResults}
                  className="btn-primary inline-flex items-center"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Results
                </button>
              )}
              <button
                onClick={clearClusterFilter}
                className="btn-secondary inline-flex items-center"
              >
                View All Clusters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cluster Summary Cards */}
      {!filterCluster && clusterSummary.size > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Cluster Summary</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {Array.from(clusterSummary.entries()).map(([clusterId, info]) => (
              <button
                key={clusterId}
                onClick={() => {
                  setFilterCluster(clusterId)
                  if (onClusterIdChange) {
                    onClusterIdChange(clusterId)
                  }
                }}
                className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-lg border border-blue-200 transition-all text-left group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="badge badge-primary text-xs">{info.ata4}</span>
                  <span className="badge badge-info text-xs">{info.count}</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 group-hover:text-primary-700 transition-colors">
                  {clusterId}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search descriptions, actions, or aircraft..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-10 w-full"
            />
          </div>

          <div className="relative lg:w-64">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={filterCluster}
              onChange={(e) => {
                setFilterCluster(e.target.value)
                if (onClusterIdChange) {
                  onClusterIdChange(e.target.value || null)
                }
              }}
              className="input pl-10 w-full appearance-none"
            >
              <option value="">All Clusters</option>
              {clusterIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 text-sm text-gray-600">
          Showing {filteredDetails.length} of {details.length} records
          {filterCluster && (
            <button
              onClick={clearClusterFilter}
              className="ml-3 text-primary-600 hover:text-primary-700 font-medium"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      {/* Details List Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="table-header">
              <tr>
                <th className="table-header-cell w-24">Cluster ID</th>
                <th className="table-header-cell w-20">ATA4</th>
                <th className="table-header-cell w-24">AC Reg</th>
                <th className="table-header-cell w-28">Issue Date</th>
                <th className="table-header-cell">Description</th>
                <th className="table-header-cell">Action Text</th>
                <th className="table-header-cell w-20">ATA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-xs">
              {filteredDetails.map((detail, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-3 py-2">
                    <span className="badge badge-primary text-xs font-medium">{detail.clusterId}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="badge badge-info text-xs">{detail.ata4}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="badge badge-success text-xs">{detail.acReg}</span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="text-xs font-medium">{formatDate(detail.issueDate)}</span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="max-w-2xl text-xs leading-relaxed">
                      {detail.description}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {detail.actionText ? (
                      <div className="max-w-2xl text-xs leading-relaxed">
                        {detail.actionText}
                      </div>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {detail.ata ? (
                      <span className="text-xs">{detail.ata}</span>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filteredDetails.length === 0 && (
        <div className="card text-center py-12">
          <div className="text-gray-400 mb-4">
            <Search className="w-16 h-16 mx-auto" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No details found</h3>
          <p className="text-gray-600">Try adjusting your search or filter criteria</p>
          {filterCluster && (
            <button
              onClick={clearClusterFilter}
              className="mt-4 btn-primary inline-flex items-center"
            >
              View All Clusters
            </button>
          )}
        </div>
      )}
    </div>
  )
}
