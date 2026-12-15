import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { profileRepo, questionRepo } from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { questions, suggestedQuestion, type Question } from './questions';

export const suggestionKey = ['researchSuggestion', false] as const;

export function useQuestion() {
  const demo = usePreferences((s) => s.demoMode);
  const client = useQueryClient();
  const key = ['researchQuestion', demo] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async () => demo ? null : questionRepo.get(),
    enabled: !demo,
  });
  const selected = questions.find((q) => q.id === query.data);
  const suggestion = useQuery({
    queryKey: suggestionKey,
    queryFn: async () => {
      const profile = await profileRepo.get();
      return suggestedQuestion(profile?.goals ?? [])?.id ?? null;
    },
    enabled: !demo && query.isSuccess && !selected,
  });
  const suggested = !demo && query.isSuccess && !selected && suggestion.isSuccess
    ? questions.find((q) => q.id === suggestion.data)
    : undefined;
  const mutation = useMutation({
    mutationFn: async ({ id, sample }: { id: Question['id'] | null; sample: boolean }) => {
      if (!sample) await questionRepo.set(id);
    },
    onSuccess: (_, { id, sample }) => client.setQueryData(['researchQuestion', sample], id),
  });
  return {
    demo, query, mutation,
    selected, suggested, suggestion,
    choose: (id: Question['id'] | null) => mutation.mutateAsync({ id, sample: demo }),
  };
}
