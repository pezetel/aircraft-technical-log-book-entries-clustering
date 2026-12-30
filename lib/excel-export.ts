import * as XLSX from 'xlsx'
import { WatchlistRow, DetailRow } from './types'
import { format } from 'date-fns'

function formatDateForExcel(dateStr: string): string {
  try {
    const str = String(dateStr).trim()
    // Excel serial number (whole string numeric, e.g. "46023"): convert from
    // days-since-1900 — new Date(46023) would read it as milliseconds and
    // render 01-01-1970.
    if (/^\d+(\.\d+)?$/.test(str)) {
      const serial = parseFloat(str)
      if (serial > 1000 && serial < 100000) {
        const excelEpoch = new Date(1900, 0, 1)
        const date = new Date(excelEpoch.getTime() + (serial - 2) * 24 * 60 * 60 * 1000)
        if (!isNaN(date.getTime())) return format(date, 'dd-MM-yyyy')
      }
      return str
    }
    const date = new Date(str)
    if (isNaN(date.getTime())) return str
    return format(date, 'dd-MM-yyyy')
  } catch {
    return String(dateStr)
  }
}

export async function generateExcelFile(
  watchlist: WatchlistRow[],
  details: DetailRow[]
): Promise<Uint8Array> {
  // Create a new workbook
  const workbook = XLSX.utils.book_new()

  // Prepare WATCHLIST sheet data
  const watchlistData = watchlist.map((row) => ({
    'ATA4': row.ata4,
    'Cluster ID': row.clusterId,
    'Count': row.count,
    'Unique AC': row.uniqueAC,
    'AC List': row.acList,
    'Date From': formatDateForExcel(row.dateFrom),
    'Date To': formatDateForExcel(row.dateTo),
    'Representative Description': row.representativeDescription,
    'Representative Action': row.representativeAction || '',
    'Mean Intra CosSim': parseFloat((row.meanIntraCosSim * 100).toFixed(2)),
    'Medoid TopK Avg CosSim': parseFloat((row.medoidTopKAvgCosSim * 100).toFixed(2)),
  }))

  // Create WATCHLIST sheet
  const watchlistSheet = XLSX.utils.json_to_sheet(watchlistData)

  // Set column widths for WATCHLIST
  watchlistSheet['!cols'] = [
    { wch: 10 },  // ATA4
    { wch: 15 },  // Cluster ID
    { wch: 8 },   // Count
    { wch: 10 },  // Unique AC
    { wch: 30 },  // AC List
    { wch: 12 },  // Date From
    { wch: 12 },  // Date To
    { wch: 50 },  // Representative Description
    { wch: 50 },  // Representative Action
    { wch: 12 },  // Mean Intra CosSim
    { wch: 15 },  // Medoid TopK Avg CosSim
  ]

  // Add WATCHLIST sheet to workbook
  XLSX.utils.book_append_sheet(workbook, watchlistSheet, 'WATCHLIST')

  // Prepare DETAILS sheet data
  const detailsData = details.map((row) => {
    const baseData: any = {
      'ATA4': row.ata4,
      'Cluster ID': row.clusterId,
      'AC Reg': row.acReg,
      'Issue Date': formatDateForExcel(row.issueDate),
      'Description': row.description,
    }

    // Add optional fields if they exist
    if (row.actionText) {
      baseData['Action Text'] = row.actionText
    }
    if (row.ata) {
      baseData['ATA'] = row.ata
    }
    if (row.ata2) {
      baseData['ATA2'] = row.ata2
    }

    return baseData
  })

  // Create DETAILS sheet
  const detailsSheet = XLSX.utils.json_to_sheet(detailsData)

  // Set column widths for DETAILS
  detailsSheet['!cols'] = [
    { wch: 10 },  // ATA4
    { wch: 15 },  // Cluster ID
    { wch: 12 },  // AC Reg
    { wch: 12 },  // Issue Date
    { wch: 50 },  // Description
    { wch: 50 },  // Action Text
    { wch: 10 },  // ATA
    { wch: 10 },  // ATA2
  ]

  // Add DETAILS sheet to workbook
  XLSX.utils.book_append_sheet(workbook, detailsSheet, 'DETAILS')

  // Generate the .xlsx bytes. Deliberately 'array' (ArrayBuffer) rather than
  // 'buffer' (Node Buffer) so this module stays runnable in the browser — the
  // offline single-file build calls it directly, with no server involved.
  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
  })

  return new Uint8Array(excelBuffer)
}
