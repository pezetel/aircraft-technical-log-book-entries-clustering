export interface ThresholdSettings {
  minClusterSize: number
  minUniqueAC: number
  minMeanIntra: number
  pairSimThreshold: number
  minDenseFrac: number
  minMedoidTopKSim: number
  trimSimThreshold: number
  softAttachMedoidThreshold: number
  softAttachKNNThreshold: number
}

export type ClusteringEngine = 'coherence' | 'average' | 'ensemble' | 'tfidf' | 'cc'

export interface WatchlistRow {
  ata4: string
  clusterId: string
  count: number
  uniqueAC: number
  acList: string
  dateFrom: string
  dateTo: string
  representativeDescription: string
  representativeAction: string
  meanIntraCosSim: number
  medoidTopKAvgCosSim: number
  byRule: boolean // grouped by a fixed rule, so similarity does not judge it
}

export interface DetailRow {
  ata4: string
  clusterId: string
  acReg: string
  issueDate: string
  description: string
  actionText?: string
  ata2?: string
  ata?: string
  [key: string]: any
}

export interface WatchlistResult {
  watchlist: WatchlistRow[]
  details: DetailRow[]
  excludedRoutine: number // routine entries left out before clustering
}
