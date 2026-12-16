import {
  apiService,
  useGetCarTasksQuery, useGetArchivedCarTasksQuery, useCreateCarTaskMutation, useUpdateCarTaskMutation,
  useToggleCarTaskMutation, useDeleteCarTaskMutation,
} from '../../api/apiService';
import {
  partsApi,
  useGetCarPartsQuery, useGetArchivedCarPartsQuery, useCreateCarPartMutation, useUpdateCarPartMutation,
  useToggleCarPartMutation, useDeleteCarPartMutation,
  type CarPart,
} from '../../parts/api';

/**
 * The two checklists a car keeps: its tasks and its parts list. One list
 * (CarTaskList), one screen, one all-cars pane — this says which.
 */
export type CarListKind = 'task' | 'part';

/** An entry on either list — a part is a task with a price. */
export type CarListEntry = CarPart;

type Query = (carId: string, opts?: { skip?: boolean }) => { data?: { entries: CarListEntry[] }; isLoading: boolean; refetch: () => any };
type Mutation<A> = () => readonly [(arg: A) => { unwrap: () => Promise<any> }, { isLoading: boolean }];
type Write = Partial<Omit<CarListEntry, 'price'>> & { price?: number | string | null };

/** A kind's words, its data, and how to reach the cache behind it. */
export interface CarListApi {
  /** "task" / "part" — in sentences. */
  noun: string;
  /** "Task" / "Part" — on buttons and menus. */
  Noun: string;
  /** The list's name — "Tasks" / "Parts List". */
  title: string;
  /** The empty list's words. */
  empty: { title: string; message: string };
  useList: Query;
  useArchived: Query;
  useCreate: Mutation<Write & { car_id: string }>;
  useUpdate: Mutation<Write & { internal_id: string }>;
  useToggle: Mutation<{ internal_id: string; car_id: string; completed?: boolean }>;
  /** Delete by id — the two servers' delete paths take it differently. */
  useRemove: () => (id: string, carId: string) => Promise<any>;
  /** For the all-cars tally: subscribe to a car's list, and read it from the store. */
  initiate: (carId: string) => any;
  select: (carId: string) => (state: any) => { data?: { entries: CarListEntry[] } };
  /** Drop a car's archived entries from the cache (pull to refresh). */
  invalidateArchived: (carId: string) => any;
}

const useTaskRemove = () => {
  const [del] = useDeleteCarTaskMutation();
  return (id: string, carId: string) => del({ taskId: id, car_id: carId }).unwrap();
};
const usePartRemove = () => {
  const [del] = useDeleteCarPartMutation();
  return (id: string, carId: string) => del({ id, car_id: carId }).unwrap();
};

export const CAR_LISTS: Record<CarListKind, CarListApi> = {
  task: {
    noun: 'task',
    Noun: 'Task',
    title: 'Tasks',
    empty: { title: 'No tasks', message: 'Add your first task to get started.' },
    useList: useGetCarTasksQuery as unknown as Query,
    useArchived: useGetArchivedCarTasksQuery as unknown as Query,
    useCreate: useCreateCarTaskMutation as unknown as CarListApi['useCreate'],
    useUpdate: useUpdateCarTaskMutation as unknown as CarListApi['useUpdate'],
    useToggle: useToggleCarTaskMutation as unknown as CarListApi['useToggle'],
    useRemove: useTaskRemove,
    initiate: (carId) => apiService.endpoints.getCarTasks.initiate(carId),
    select: (carId) => apiService.endpoints.getCarTasks.select(carId) as any,
    invalidateArchived: (carId) => apiService.util.invalidateTags([{ type: 'CarTask', id: `${carId}-archived` }]),
  },
  part: {
    noun: 'part',
    Noun: 'Part',
    title: 'Parts List',
    empty: { title: 'No parts', message: 'Add the parts you need for this car — with a price and where to buy them.' },
    useList: useGetCarPartsQuery as unknown as Query,
    useArchived: useGetArchivedCarPartsQuery as unknown as Query,
    useCreate: useCreateCarPartMutation as unknown as CarListApi['useCreate'],
    useUpdate: useUpdateCarPartMutation as unknown as CarListApi['useUpdate'],
    useToggle: useToggleCarPartMutation as unknown as CarListApi['useToggle'],
    useRemove: usePartRemove,
    initiate: (carId) => partsApi.endpoints.getCarParts.initiate(carId),
    select: (carId) => partsApi.endpoints.getCarParts.select(carId) as any,
    invalidateArchived: (carId) => partsApi.util.invalidateTags([{ type: 'CarPart', id: `${carId}-archived` }]),
  },
};
