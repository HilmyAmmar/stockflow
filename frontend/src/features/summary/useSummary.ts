import { fetchSummary } from '../../api/client'
import { useRemoteData } from '../../lib/hooks'

export function useSummary(refreshToken: number) {
  return useRemoteData(fetchSummary, String(refreshToken), () => false)
}
