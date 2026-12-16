import { orsApi } from '../api/orsApi';
import type { BuildSheetItem } from 'gandini';

/**
 * A car's build sheet (horacio's BuildSheet, /api/buildsheet): what's been
 * done to it, section by section. One per car; its owner and co-owner make
 * and change it (Pro), any signed-in member can read it and have it emailed
 * to them as a PDF.
 */
export interface BuildSheet {
  internal_id: string;
  car_id: string;
  user_id?: string;
  title?: string;
  body?: string;
  items: BuildSheetItem[];
  categories?: string[];
  shared_users?: string[];
  shared_groups?: string[];
  updated_at?: string;
  /** The car, as the server attaches it — `name` is its title or year make model. */
  car?: { internal_id: string; name: string; profile_image?: string; gallery?: any[]; user_id?: string; coowner_id?: string } | null;
  /** The car's owner. */
  owner?: { user_id: string; username?: string; gallery?: any[]; profilePicture?: string; accountType?: string; avatarColor?: string } | null;
  /** This viewer is the car's owner or co-owner. */
  can_edit?: boolean;
}

/** What the form saves. */
export interface BuildSheetWrite {
  title: string;
  body: string;
  items: { id: string; title: string; body: string; category: string }[];
  categories: string[];
}

export const buildSheetsApi = orsApi.enhanceEndpoints({ addTagTypes: ['BuildSheet'] }).injectEndpoints({
  endpoints: (builder) => ({
    getCarBuildSheet: builder.query<{ entry: BuildSheet | null }, string>({
      query: (carId) => `api/buildsheet/car/${carId}`,
      providesTags: (r, e, carId) => [{ type: 'BuildSheet', id: `car-${carId}` }],
    }),
    getBuildSheet: builder.query<{ entry: BuildSheet }, string>({
      query: (id) => `api/buildsheet/detail/${id}`,
      providesTags: (r, e, id) => [{ type: 'BuildSheet', id }],
    }),
    getMyBuildSheets: builder.query<{ entries: BuildSheet[] }, void>({
      query: () => 'api/buildsheet/mine',
      providesTags: [{ type: 'BuildSheet', id: 'MINE' }],
    }),
    getGroupBuildSheets: builder.query<{ entries: BuildSheet[] }, string>({
      query: (groupId) => `api/buildsheet/group/${groupId}`,
      providesTags: (r, e, groupId) => [{ type: 'BuildSheet', id: `group-${groupId}` }],
    }),
    createBuildSheet: builder.mutation<{ entry: BuildSheet }, BuildSheetWrite & { car_id: string }>({
      query: (body) => ({ url: 'api/buildsheet/create', method: 'POST', body }),
      invalidatesTags: (r, e, { car_id }) => [{ type: 'BuildSheet', id: `car-${car_id}` }, { type: 'BuildSheet', id: 'MINE' }],
    }),
    updateBuildSheet: builder.mutation<{ entry: BuildSheet }, Partial<BuildSheetWrite> & { internal_id: string; car_id: string }>({
      query: ({ car_id, ...body }) => ({ url: 'api/buildsheet/update', method: 'POST', body }),
      invalidatesTags: (r, e, { internal_id, car_id }) => [
        { type: 'BuildSheet', id: internal_id }, { type: 'BuildSheet', id: `car-${car_id}` }, { type: 'BuildSheet', id: 'MINE' },
      ],
    }),
    deleteBuildSheet: builder.mutation<void, { internal_id: string; car_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/buildsheet/delete', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { internal_id, car_id }) => [
        { type: 'BuildSheet', id: internal_id }, { type: 'BuildSheet', id: `car-${car_id}` }, { type: 'BuildSheet', id: 'MINE' },
      ],
    }),
    shareBuildSheet: builder.mutation<{ entry: BuildSheet }, { internal_id: string; user_id?: string; group_id?: string; unshare?: boolean }>({
      query: (body) => ({ url: 'api/buildsheet/share', method: 'POST', body }),
      invalidatesTags: (r, e, { internal_id, group_id }) => [
        { type: 'BuildSheet', id: internal_id },
        ...(group_id ? [{ type: 'BuildSheet' as const, id: `group-${group_id}` }] : []),
      ],
    }),
    emailBuildSheet: builder.mutation<{ success: boolean; email: string }, { internal_id: string }>({
      query: (body) => ({ url: 'api/buildsheet/email', method: 'POST', body }),
    }),
  }),
});

export const {
  useGetCarBuildSheetQuery,
  useGetBuildSheetQuery,
  useGetMyBuildSheetsQuery,
  useGetGroupBuildSheetsQuery,
  useCreateBuildSheetMutation,
  useUpdateBuildSheetMutation,
  useDeleteBuildSheetMutation,
  useShareBuildSheetMutation,
  useEmailBuildSheetMutation,
} = buildSheetsApi;
