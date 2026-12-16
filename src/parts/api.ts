import { orsApi } from '../api/orsApi';
import type { CarTask } from '../types/api';

/**
 * A part on a car's parts list: a car task with a price (horacio's CarPart,
 * /api/carpart). Done means bought. The same list, sections and menus as a
 * car's tasks — CarTaskList draws both, by `kind`.
 */
export interface CarPart extends CarTask {
  /** What it costs. Null when none was given. */
  price?: number | null;
}

/** As the form sends it: the price as typed (the server parses "$1,299.99"). */
type PartWrite = Omit<Partial<CarPart>, 'price'> & { price?: number | string | null };

export const partsApi = orsApi.enhanceEndpoints({ addTagTypes: ['CarPart'] }).injectEndpoints({
  endpoints: (builder) => ({
    getCarParts: builder.query<{ entries: CarPart[] }, string>({
      query: (carId) => `api/carpart/car/${carId}`,
      providesTags: (r, e, carId) => [{ type: 'CarPart', id: carId }],
    }),
    getArchivedCarParts: builder.query<{ entries: CarPart[] }, string>({
      query: (carId) => `api/carpart/car/${carId}/archived`,
      providesTags: (r, e, carId) => [{ type: 'CarPart', id: `${carId}-archived` }],
    }),
    createCarPart: builder.mutation<{ _id: string }, PartWrite>({
      query: (body) => ({ url: 'api/carpart/create', method: 'POST', body }),
      invalidatesTags: (r, e, { car_id }) => [{ type: 'CarPart', id: car_id }],
    }),
    updateCarPart: builder.mutation<CarPart, PartWrite & { internal_id: string }>({
      query: (body) => ({ url: 'api/carpart/update', method: 'POST', body }),
      invalidatesTags: (r, e, { car_id }) => [
        { type: 'CarPart', id: car_id },
        { type: 'CarPart', id: `${car_id}-archived` },
      ],
    }),
    toggleCarPart: builder.mutation<CarPart, { internal_id: string; car_id: string; completed?: boolean }>({
      query: (body) => ({ url: 'api/carpart/toggle-completion', method: 'POST', body }),
      // Instant, as a task's box is — see apiService's toggleCarTask.
      async onQueryStarted({ internal_id, car_id, completed }, { dispatch, queryFulfilled }) {
        if (completed === undefined) return;
        const undo = dispatch(partsApi.util.updateQueryData('getCarParts', car_id, (draft) => {
          const part = draft.entries.find((t) => t.internal_id === internal_id);
          if (part) part.completed = completed;
        }));
        try { await queryFulfilled; } catch { undo.undo(); }
      },
      invalidatesTags: (r, e, { car_id }) => [{ type: 'CarPart', id: car_id }],
    }),
    updateCarPartPositions: builder.mutation<void, { entries: { internal_id: string; position: number; category?: string }[]; car_id: string }>({
      query: (body) => ({ url: 'api/carpart/update-positions', method: 'POST', body }),
      invalidatesTags: (r, e, { car_id }) => [{ type: 'CarPart', id: car_id }],
    }),
    deleteCarPart: builder.mutation<void, { id: string; car_id: string }>({
      query: ({ id }) => ({ url: `api/carpart/delete/${id}`, method: 'DELETE' }),
      invalidatesTags: (r, e, { car_id }) => [
        { type: 'CarPart', id: car_id },
        { type: 'CarPart', id: `${car_id}-archived` },
      ],
    }),
  }),
});

export const {
  useGetCarPartsQuery,
  useGetArchivedCarPartsQuery,
  useCreateCarPartMutation,
  useUpdateCarPartMutation,
  useToggleCarPartMutation,
  useUpdateCarPartPositionsMutation,
  useDeleteCarPartMutation,
} = partsApi;
