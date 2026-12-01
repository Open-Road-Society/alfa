import React, { useRef } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import SharedModal, { PANE_GRABBER_H } from '../ui/SharedModal';
import { measureOrigin } from '../ui/SummaryModal';
import CarTaskList, { taskTally, type CarTaskListHandle } from './CarTaskList';
import TaskProgressPie from './TaskProgressPie';
import { useGetCarTasksQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { COLOR_BLACK } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * One car's tasks in the standard slide-up pane — over whatever opened it,
 * which stays open underneath (the header's garage: tap a car's to-do pie and
 * its list comes up here rather than the garage closing for the Tasks page).
 * The same list as the page (CarTaskList), menus and all; its title row is
 * the car, how much is done, and a + for a new task.
 */
export default function CarTasksPane({ car, onClose }: {
  /** The car whose tasks to show, or null when closed. */
  car: { id: string; title: string } | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const listRef = useRef<CarTaskListHandle>(null);
  const addRef = useRef<View>(null);
  // Held through the close, so the list doesn't blank as the pane slides away.
  const shown = useRef(car);
  if (car) shown.current = car;
  const carId = shown.current?.id ?? '';
  const { data } = useGetCarTasksQuery(carId, { skip: !carId });
  const { done, total } = taskTally(data?.entries ?? []);

  return (
    <SharedModal visible={!!car} onClose={onClose} hideHeader heightRatio={0.9} edgeToEdge>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingTop: PANE_GRABBER_H + 4 },
          { paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 48 : 12) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.head}>
          <Text style={[styles.title, { color: colors.fg }]} numberOfLines={1}>{shown.current?.title || 'Tasks'}</Text>
          {total > 0 ? (
            <View accessible accessibilityLabel={`${done} of ${total} tasks done`}>
              <TaskProgressPie completed={done} total={total} size={28} color={colors.pro} solid />
            </View>
          ) : null}
          <TouchableOpacity
            ref={addRef}
            style={[styles.add, { backgroundColor: colors.pro }]}
            onPress={() => measureOrigin(addRef.current, (o) => listRef.current?.openNewTask('general', o))}
            hitSlop={8}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Add task"
          >
            <Plus size={18} color={COLOR_BLACK} strokeWidth={3} />
          </TouchableOpacity>
        </View>
        {carId ? <CarTaskList ref={listRef} carId={carId} /> : null}
      </ScrollView>
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  body:  { flexGrow: 1 },
  head:  { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 4 },
  title: { flex: 1, fontSize: 18, fontFamily: FONT_INTER.bold },
  add:   { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
