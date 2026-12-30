'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { WatchlistRow } from '@/lib/types'
import { OPENING_MIN_MEAN } from '@/lib/watchlist-analyzer'
import { Download, Search, TrendingUp, Calendar, Plane, ChevronDown, ChevronUp, Eye, Check, Filter, Info, ExternalLink } from 'lucide-react'
import { format } from 'date-fns'

// Small "i" info icon with a hover/click popover explaining a metric,
// plus a link to the full illustrated explanation in a new tab.
function InfoTip({ title, text, href }: { title: string; text: string; href: string }) {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const show = () => { if (timer.current) clearTimeout(timer.current); setOpen(true) }
  // Delay the close so moving the cursor across the small gap into the popover
  // (e.g. to click the link) doesn't dismiss it.
  const hide = () => { timer.current = setTimeout(() => setOpen(false), 180) }
  return (
    <span className="relative inline-flex" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-gray-400 hover:text-primary-600"
        aria-label={`About ${title}`}
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          onMouseEnter={show}
          onMouseLeave={hide}
          className="absolute z-40 top-4 left-0 pt-1 w-60"
        >
          <span className="block bg-white border border-gray-200 rounded-lg shadow-xl p-3 text-xs font-normal normal-case tracking-normal text-gray-700 whitespace-normal">
            <span className="block font-semibold text-gray-900 mb-1">{title}</span>
            <span className="block mb-2 leading-snug">{text}</span>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-600 hover:text-primary-700 font-medium inline-flex items-center gap-1"
            >
              Detailed explanation <ExternalLink className="w-3 h-3" />
            </a>
          </span>
        </span>
      )}
    </span>
  )
}

interface FilterState {
  searchTerm: string
  filterATA: string[]
  filterMinCount: number
  filterMinMeanSimilarity: number
  filterMinTopKSimilarity: number
  sortBy: 'ata4' | 'clusterId' | 'count' | 'date' | 'ac' | 'meanSimilarity' | 'topkSimilarity'
  sortOrder: 'asc' | 'desc'
}

interface ResultsViewProps {
  results: WatchlistRow[]
  excludedRoutine?: number
  onDownload: () => void
  onClusterClick: (clusterId: string) => void
  filterState: FilterState
  onFilterStateChange: (state: FilterState) => void
}

// The filters the results screen opens with. "Clear" sets them to 0 = show all.
export const DEFAULT_RESULT_FILTERS = {
  filterMinCount: 3,
  filterMinMeanSimilarity: OPENING_MIN_MEAN,
  filterMinTopKSimilarity: 0.3,
}

export function ResultsView({ results, excludedRoutine = 0, onDownload, onClusterClick, filterState, onFilterStateChange }: ResultsViewProps) {
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set())
  const [ataOpen, setAtaOpen] = useState(false)       // header (in-column) filter
  const [ataSearch, setAtaSearch] = useState('')
  const [ataPos, setAtaPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const ataBtnRef = useRef<HTMLButtonElement>(null)     // funnel button in the ATA4 header
  const ataPanelRef = useRef<HTMLDivElement>(null)      // the portaled dropdown panel
  const [topAtaOpen, setTopAtaOpen] = useState(false)  // top filter-bar dropdown
  const topAtaRef = useRef<HTMLDivElement>(null)

  // Open/close the header ATA filter, computing a fixed position for the
  // portaled panel so it is never clipped by the table's overflow container.
  const openAtaFilter = () => {
    const r = ataBtnRef.current?.getBoundingClientRect()
    if (r) setAtaPos({ top: r.bottom + 4, left: r.left })
    setAtaOpen((o) => !o)
  }

  // Close the header ATA multi-select on outside click, scroll, or resize.
  useEffect(() => {
    if (!ataOpen) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      const inBtn = ataBtnRef.current?.contains(t)
      const inPanel = ataPanelRef.current?.contains(t)
      if (!inBtn && !inPanel) setAtaOpen(false)
    }
    // Close on page scroll (position would go stale) or resize — but NOT when
    // the scroll happens inside the panel's own list.
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && ataPanelRef.current?.contains(e.target)) return
      setAtaOpen(false)
    }
    const onResize = () => setAtaOpen(false)
    document.addEventListener('mousedown', onClick)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onClick)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [ataOpen])

  // Close the top-bar ATA multi-select when clicking outside it
  useEffect(() => {
    if (!topAtaOpen) return
    const onClick = (e: MouseEvent) => {
      if (topAtaRef.current && !topAtaRef.current.contains(e.target as Node)) setTopAtaOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [topAtaOpen])

  // Use the filter state from props
  const { searchTerm, filterATA, filterMinCount, filterMinMeanSimilarity, filterMinTopKSimilarity, sortBy, sortOrder } = filterState

  // Update filter state helper
  const updateFilterState = (updates: Partial<FilterState>) => {
    onFilterStateChange({ ...filterState, ...updates })
  }

  // Get unique ATA codes
  const ataCodes = useMemo(() =>
    Array.from(new Set(results.map((r) => r.ata4))).sort(),
    [results]
  )

  // ATA codes currently visible in the filter dropdown (after its search box)
  const ataVisible = useMemo(
    () => ataCodes.filter((a) => a.toLowerCase().includes(ataSearch.toLowerCase())),
    [ataCodes, ataSearch]
  )
  const allVisibleSelected = ataVisible.length > 0 && ataVisible.every((a) => filterATA.includes(a))

  // Toggle every currently-visible (searched) ATA code on/off at once
  const toggleVisibleAta = () => {
    if (allVisibleSelected) {
      onFilterStateChange({ ...filterState, filterATA: filterState.filterATA.filter((a) => !ataVisible.includes(a)) })
    } else {
      onFilterStateChange({ ...filterState, filterATA: Array.from(new Set([...filterState.filterATA, ...ataVisible])) })
    }
  }

  // Filter and sort results
  const filteredResults = useMemo(() => {
    return results
      .filter((r) => {
        const matchesSearch =
          searchTerm === '' ||
          r.representativeDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.representativeAction.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.clusterId.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.acList.toLowerCase().includes(searchTerm.toLowerCase())

        const matchesATA = filterATA.length === 0 || filterATA.includes(r.ata4)
        const matchesCount = r.count >= filterMinCount
        // Rule-based groups are defined by their words, not by similarity, so the
        // two similarity filters do not hide them.
        const matchesMeanSimilarity = r.byRule || r.meanIntraCosSim >= filterMinMeanSimilarity
        const matchesTopKSimilarity = r.byRule || r.medoidTopKAvgCosSim >= filterMinTopKSimilarity

        return matchesSearch && matchesATA && matchesCount && matchesMeanSimilarity && matchesTopKSimilarity
      })
      .sort((a, b) => {
        let comparison = 0
        switch (sortBy) {
          case 'ata4':
            comparison = a.ata4.localeCompare(b.ata4)
            break
          case 'clusterId':
            comparison = a.clusterId.localeCompare(b.clusterId, undefined, { numeric: true })
            break
          case 'count':
            comparison = a.count - b.count
            break
          case 'date':
            comparison = new Date(a.dateTo).getTime() - new Date(b.dateTo).getTime()
            break
          case 'ac':
            comparison = a.uniqueAC - b.uniqueAC
            break
          case 'meanSimilarity':
            comparison = a.meanIntraCosSim - b.meanIntraCosSim
            break
          case 'topkSimilarity':
            comparison = a.medoidTopKAvgCosSim - b.medoidTopKAvgCosSim
            break
        }
        return sortOrder === 'desc' ? -comparison : comparison
      })
  }, [results, searchTerm, filterATA, filterMinCount, filterMinMeanSimilarity, filterMinTopKSimilarity, sortBy, sortOrder])

  // Statistics
  const totalClusters = results.length
  const totalRecords = results.reduce((sum, r) => sum + r.count, 0)
  const avgClusterSize = totalRecords / totalClusters || 0
  const avgMeanSimilarity = results.reduce((sum, r) => sum + r.meanIntraCosSim, 0) / totalClusters || 0
  const avgTopKSimilarity = results.reduce((sum, r) => sum + r.medoidTopKAvgCosSim, 0) / totalClusters || 0

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      if (isNaN(date.getTime())) return dateStr
      return format(date, 'dd-MM-yyyy')
    } catch {
      return dateStr
    }
  }

  const toggleSort = (newSortBy: typeof sortBy) => {
    if (sortBy === newSortBy) {
      updateFilterState({ sortOrder: sortOrder === 'asc' ? 'desc' : 'asc' })
    } else {
      updateFilterState({ sortBy: newSortBy, sortOrder: 'desc' })
    }
  }

  const clearFilters = () => {
    updateFilterState({
      searchTerm: '',
      filterATA: [],
      filterMinCount: 0,
      filterMinMeanSimilarity: 0,
      filterMinTopKSimilarity: 0
    })
  }

  const toggleAta = (ata: string) => {
    updateFilterState({
      filterATA: filterATA.includes(ata)
        ? filterATA.filter((a) => a !== ata)
        : [...filterATA, ata],
    })
  }

  const toggleRowExpansion = (idx: number) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(idx)) {
      newExpanded.delete(idx)
    } else {
      newExpanded.add(idx)
    }
    setExpandedRows(newExpanded)
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="card bg-gradient-to-br from-blue-500 to-blue-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">Total Clusters</p>
              <p className="text-3xl font-bold mt-1">{totalClusters}</p>
            </div>
            <div className="bg-blue-400 bg-opacity-30 p-3 rounded-lg">
              <TrendingUp className="w-8 h-8" />
            </div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-green-500 to-green-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100 text-sm font-medium">Total Records</p>
              <p className="text-3xl font-bold mt-1">{totalRecords}</p>
            </div>
            <div className="bg-green-400 bg-opacity-30 p-3 rounded-lg">
              <Calendar className="w-8 h-8" />
            </div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-purple-500 to-purple-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm font-medium">Avg Cluster Size</p>
              <p className="text-3xl font-bold mt-1">{avgClusterSize.toFixed(1)}</p>
            </div>
            <div className="bg-purple-400 bg-opacity-30 p-3 rounded-lg">
              <Plane className="w-8 h-8" />
            </div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-orange-100 text-sm font-medium">Avg Mean Sim</p>
              <p className="text-3xl font-bold mt-1">{(avgMeanSimilarity * 100).toFixed(1)}%</p>
            </div>
            <div className="bg-orange-400 bg-opacity-30 p-3 rounded-lg">
              <TrendingUp className="w-8 h-8" />
            </div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-pink-500 to-pink-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-pink-100 text-sm font-medium">Avg TopK Sim</p>
              <p className="text-3xl font-bold mt-1">{(avgTopKSimilarity * 100).toFixed(1)}%</p>
            </div>
            <div className="bg-pink-400 bg-opacity-30 p-3 rounded-lg">
              <TrendingUp className="w-8 h-8" />
            </div>
          </div>
        </div>
      </div>

      {excludedRoutine > 0 && (
        <p className="text-sm text-gray-600">
          {excludedRoutine.toLocaleString('en-US')} routine entries (pitot covers, gear pins, oil servicing, tyre wear,
          window and fuselage washing) were left out before clustering.
        </p>
      )}

      {/* Filters and Actions */}
      <div className="card">
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search descriptions, actions, cluster IDs, or aircraft..."
                value={searchTerm}
                onChange={(e) => updateFilterState({ searchTerm: e.target.value })}
                className="input pl-10 w-full"
              />
            </div>

            <button onClick={onDownload} className="btn-primary inline-flex items-center whitespace-nowrap">
              <Download className="w-4 h-4 mr-2" />
              Download Excel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="relative" ref={topAtaRef}>
              <label className="label">ATA Code</label>
              <button
                type="button"
                onClick={() => setTopAtaOpen((o) => !o)}
                className="input w-full flex items-center justify-between text-left"
              >
                <span className="truncate">
                  {filterATA.length === 0 ? 'All ATA Codes' : `${filterATA.length} selected`}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 flex-none transition-transform ${topAtaOpen ? 'rotate-180' : ''}`} />
              </button>
              {topAtaOpen && (
                <div className="absolute z-20 mt-1 w-full min-w-[12rem] bg-white border border-gray-200 rounded-lg shadow-lg">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 text-xs">
                    <span className="text-gray-500">{filterATA.length}/{ataCodes.length} selected</span>
                    <div className="space-x-3">
                      <button type="button" className="text-primary-600 hover:text-primary-700 font-medium" onClick={() => updateFilterState({ filterATA: [...ataCodes] })}>All</button>
                      <button type="button" className="text-gray-500 hover:text-gray-700 font-medium" onClick={() => updateFilterState({ filterATA: [] })}>None</button>
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto py-1">
                    {ataCodes.map((ata) => {
                      const checked = filterATA.includes(ata)
                      return (
                        <button
                          key={ata}
                          type="button"
                          onClick={() => toggleAta(ata)}
                          className="w-full flex items-center px-3 py-1.5 text-sm hover:bg-gray-50 text-left"
                        >
                          <span className={`w-4 h-4 mr-2 flex-none rounded border flex items-center justify-center ${checked ? 'bg-primary-600 border-primary-600' : 'border-gray-300'}`}>
                            {checked && <Check className="w-3 h-3 text-white" />}
                          </span>
                          <span className="text-gray-800">{ata}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="label">Min Count: {filterMinCount}</label>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                value={filterMinCount}
                onChange={(e) => updateFilterState({ filterMinCount: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
              />
            </div>

            <div>
              <div className="label flex items-center gap-1">
                <span>Min Mean Sim: {(filterMinMeanSimilarity * 100).toFixed(0)}%</span>
                <InfoTip
                  title="Mean Similarity"
                  text="The group's overall tightness: average likeness across every pair of records in the group. Higher = more clearly the same defect. ≥40% = High, 30–40% = Medium. Groups made by a fixed rule always stay listed."
                  href="https://pezetel.github.io/aircraft-technical-log-book-entries-clustering/similarity-metrics.html"
                />
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={filterMinMeanSimilarity}
                onChange={(e) => updateFilterState({ filterMinMeanSimilarity: parseFloat(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider slider-orange"
              />
            </div>

            <div>
              <div className="label flex items-center gap-1">
                <span>Min TopK Sim: {(filterMinTopKSimilarity * 100).toFixed(0)}%</span>
                <InfoTip
                  title="TopK Similarity"
                  text="How strong the group's core is: the most central record's average likeness to its 3 closest neighbours. High = a solid, unmistakable core. Groups made by a fixed rule always stay listed."
                  href="https://pezetel.github.io/aircraft-technical-log-book-entries-clustering/similarity-metrics.html"
                />
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={filterMinTopKSimilarity}
                onChange={(e) => updateFilterState({ filterMinTopKSimilarity: parseFloat(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider slider-pink"
              />
            </div>

            <div>
              <label className="label">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => updateFilterState({ sortBy: e.target.value as any })}
                className="input w-full"
              >
                <option value="ata4">ATA4</option>
                <option value="clusterId">Cluster ID</option>
                <option value="count">Count</option>
                <option value="date">Date</option>
                <option value="ac">Aircraft</option>
                <option value="meanSimilarity">Mean Similarity</option>
                <option value="topkSimilarity">TopK Similarity</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-200">
            <div className="text-sm text-gray-600">
              Showing <span className="font-semibold">{filteredResults.length}</span> of <span className="font-semibold">{totalClusters}</span> clusters
            </div>
            <button
              onClick={clearFilters}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="table-header">
              <tr>
                <th className="table-header-cell w-24">Actions</th>
                <th className="table-header-cell w-24">
                  <div className="flex items-center space-x-1">
                    <span
                      className="cursor-pointer hover:text-primary-600 flex items-center space-x-1"
                      onClick={() => toggleSort('ata4')}
                      title="Sort by ATA4"
                    >
                      <span>ATA4</span>
                      {sortBy === 'ata4' && (
                        sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                      )}
                    </span>
                    <button
                      ref={ataBtnRef}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); openAtaFilter() }}
                      className={`p-0.5 rounded ${filterATA.length > 0 ? 'text-primary-600 bg-primary-100' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                      title="Filter ATA chapters"
                    >
                      <Filter className="w-3.5 h-3.5" />
                    </button>
                    {filterATA.length > 0 && (
                      <span className="text-[10px] font-semibold text-primary-600">{filterATA.length}</span>
                    )}
                  </div>
                </th>
                <th
                  className="table-header-cell w-28 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('clusterId')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Cluster ID</span>
                    {sortBy === 'clusterId' && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th 
                  className="table-header-cell w-16 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('count')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Count</span>
                    {sortBy === 'count' && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th 
                  className="table-header-cell w-20 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('ac')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Unique AC</span>
                    {sortBy === 'ac' && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="table-header-cell w-32">Aircraft List</th>
                <th 
                  className="table-header-cell w-28 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('date')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Date Range</span>
                    {sortBy === 'date' && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="table-header-cell">Representative Description</th>
                <th className="table-header-cell">Representative Action</th>
                <th 
                  className="table-header-cell w-24 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('meanSimilarity')}
                >
                  <div className="flex items-center space-x-1">
                    <span>Similarity</span>
                    {sortBy === 'meanSimilarity' && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="table-header-cell w-20">Quality</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-xs">
              {filteredResults.map((row, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => onClusterClick(row.clusterId)}
                        className="inline-flex items-center px-2 py-1 text-xs bg-primary-100 hover:bg-primary-200 text-primary-700 rounded transition-colors"
                        title="View cluster details"
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        View
                      </button>
                      <button
                        onClick={() => toggleRowExpansion(idx)}
                        className="inline-flex items-center p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
                        title={expandedRows.has(idx) ? 'Collapse' : 'Expand'}
                      >
                        {expandedRows.has(idx) ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="badge badge-primary text-xs">{row.ata4}</span>
                  </td>
                  <td className="px-3 py-2 font-medium text-gray-900">{row.clusterId}</td>
                  <td className="px-3 py-2">
                    <span className="badge badge-info text-xs">{row.count}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="badge badge-success text-xs">{row.uniqueAC}</span>
                  </td>
                  <td className="px-3 py-2">
                    <div className={expandedRows.has(idx) ? 'whitespace-normal text-xs' : 'max-w-[8rem] truncate text-xs'} title={row.acList}>
                      {row.acList}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="text-xs space-y-1">
                      <div className="font-medium">{formatDate(row.dateFrom)}</div>
                      <div className="text-gray-500">to</div>
                      <div className="font-medium">{formatDate(row.dateTo)}</div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className={expandedRows.has(idx) ? 'max-w-3xl whitespace-normal text-xs' : 'max-w-md text-xs'}>
                      <div className={expandedRows.has(idx) ? '' : 'line-clamp-3'} title={row.representativeDescription}>
                        {row.representativeDescription}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {row.representativeAction ? (
                      <div className={expandedRows.has(idx) ? 'max-w-3xl whitespace-normal text-xs' : 'max-w-md text-xs'}>
                        <div className={expandedRows.has(idx) ? '' : 'line-clamp-3'} title={row.representativeAction}>
                          {row.representativeAction}
                        </div>
                      </div>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="space-y-1">
                      <div className="text-xs">
                        <span className="text-gray-500">Mean:</span>{' '}
                        <span className="font-medium">{(row.meanIntraCosSim * 100).toFixed(1)}%</span>
                      </div>
                      <div className="text-xs">
                        <span className="text-gray-500">TopK:</span>{' '}
                        <span className="font-medium">{(row.medoidTopKAvgCosSim * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center space-x-1">
                      {row.meanIntraCosSim >= 0.4 && (
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full" title="High quality"></div>
                          <span className="text-xs text-green-700 font-medium">High</span>
                        </div>
                      )}
                      {row.meanIntraCosSim >= 0.3 && row.meanIntraCosSim < 0.4 && (
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 bg-yellow-500 rounded-full" title="Medium quality"></div>
                          <span className="text-xs text-yellow-700 font-medium">Med</span>
                        </div>
                      )}
                      {row.meanIntraCosSim < 0.3 && (
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 bg-red-500 rounded-full" title="Lower quality"></div>
                          <span className="text-xs text-red-700 font-medium">Low</span>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ATA4 header filter panel — portaled to body with fixed position so the
          table's overflow container can never clip it (e.g. when few rows). */}
      {ataOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={ataPanelRef}
          style={{ position: 'fixed', top: ataPos.top, left: ataPos.left }}
          className="z-50 w-56 bg-white border border-gray-200 rounded-lg shadow-xl"
        >
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                autoFocus
                placeholder="Search ATA…"
                value={ataSearch}
                onChange={(e) => setAtaSearch(e.target.value)}
                className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>
          </div>
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-gray-100 text-xs">
            <span className="text-gray-500">{filterATA.length}/{ataCodes.length} selected</span>
            <div className="space-x-3">
              <button type="button" className="text-primary-600 hover:text-primary-700 font-medium" onClick={() => updateFilterState({ filterATA: [...ataCodes] })}>All</button>
              <button type="button" className="text-gray-500 hover:text-gray-700 font-medium" onClick={() => updateFilterState({ filterATA: [] })}>None</button>
            </div>
          </div>
          {ataVisible.length > 0 && (
            <button
              type="button"
              onClick={toggleVisibleAta}
              className="w-full flex items-center px-3 py-1.5 text-xs font-medium text-gray-700 border-b border-gray-100 hover:bg-gray-50 text-left"
            >
              <span className={`w-4 h-4 mr-2 flex-none rounded border flex items-center justify-center ${allVisibleSelected ? 'bg-primary-600 border-primary-600' : 'border-gray-300'}`}>
                {allVisibleSelected && <Check className="w-3 h-3 text-white" />}
              </span>
              {ataSearch ? `Select all ${ataVisible.length} result${ataVisible.length > 1 ? 's' : ''}` : 'Select all'}
            </button>
          )}
          <div className="max-h-60 overflow-y-auto py-1">
            {ataVisible.map((ata) => {
              const checked = filterATA.includes(ata)
              return (
                <button
                  key={ata}
                  type="button"
                  onClick={() => toggleAta(ata)}
                  className="w-full flex items-center px-3 py-1.5 text-xs hover:bg-gray-50 text-left"
                >
                  <span className={`w-4 h-4 mr-2 flex-none rounded border flex items-center justify-center ${checked ? 'bg-primary-600 border-primary-600' : 'border-gray-300'}`}>
                    {checked && <Check className="w-3 h-3 text-white" />}
                  </span>
                  <span className="text-gray-800">{ata}</span>
                </button>
              )
            })}
            {ataVisible.length === 0 && (
              <div className="px-3 py-2 text-xs text-gray-400">No match</div>
            )}
          </div>
        </div>,
        document.body
      )}

      {filteredResults.length === 0 && (
        <div className="card text-center py-12">
          <div className="text-gray-400 mb-4">
            <Search className="w-16 h-16 mx-auto" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No results found</h3>
          <p className="text-gray-600">Try adjusting your search or filter criteria</p>
          <button
            onClick={clearFilters}
            className="mt-4 btn-primary inline-flex items-center"
          >
            Clear All Filters
          </button>
        </div>
      )}

      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          background: #0284c7;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          background: #0284c7;
          cursor: pointer;
          border-radius: 50%;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .slider::-webkit-slider-thumb:hover {
          background: #0369a1;
        }

        .slider::-moz-range-thumb:hover {
          background: #0369a1;
        }

        .slider-orange::-webkit-slider-thumb {
          background: #f97316;
        }

        .slider-orange::-moz-range-thumb {
          background: #f97316;
        }

        .slider-orange::-webkit-slider-thumb:hover {
          background: #ea580c;
        }

        .slider-orange::-moz-range-thumb:hover {
          background: #ea580c;
        }

        .slider-pink::-webkit-slider-thumb {
          background: #ec4899;
        }

        .slider-pink::-moz-range-thumb {
          background: #ec4899;
        }

        .slider-pink::-webkit-slider-thumb:hover {
          background: #db2777;
        }

        .slider-pink::-moz-range-thumb:hover {
          background: #db2777;
        }
      `}</style>
    </div>
  )
}
