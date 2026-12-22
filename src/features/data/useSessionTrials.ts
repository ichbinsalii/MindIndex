import { useQuery } from '@tanstack/react-query';

import { sessionsRepo } from '@/services/database/repositories';

/** One personal session with its trials. Loaded only where counts need them, never kept. */
export function useSessionTrials(id: string | null) {
  return useQuery({
    queryKey: ['sessionTrials', false, id],
    queryFn: () => (id === null ? null : sessionsRepo.get(id, true)),
    enabled: id !== null,
    gcTime: 0,
  });
}
