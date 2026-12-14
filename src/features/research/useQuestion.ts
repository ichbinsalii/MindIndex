import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { questionRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { questions, type Question } from './questions';

export function useQuestion() {
  const demo = usePreferences((s) => s.demoMode);
  const client = useQueryClient();
  const key = ['researchQuestion', demo] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async () => demo ? null : questionRepo.get(),
    enabled: !demo,
  });
  const mutation = useMutation({
    mutationFn: async ({ id, sample }: { id: Question['id'] | null; sample: boolean }) => {
      if (!sample) await questionRepo.set(id);
    },
    onSuccess: (_, { id, sample }) => client.setQueryData(['researchQuestion', sample], id),
  });
  return {
    demo, query, mutation,
    selected: questions.find((q) => q.id === query.data),
    choose: (id: Question['id'] | null) => mutation.mutateAsync({ id, sample: demo }),
  };
}
