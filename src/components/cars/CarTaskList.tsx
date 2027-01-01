import React, { useState, useEffect, useMemo, useRef, forwardRef, useImperativeHandle } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Animated, Alert, Linking } from 'react-native';
import { Text } from '../../theme/Text';
import Reanimated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Trash2, Archive, Settings } from 'lucide-react-native';
import { taskToggleHaptic } from '../../utils/haptics';
import { TaskCard, TaskForm, TaskRow as GTaskRow, TASK_CATEGORIES, taskCategoryLabel, taskCategoryOrder, taskPriorityRank, formatPartPrice, usePalette } from 'gandini';
import { CAR_LISTS, type CarListKind, type CarListEntry } from './carListKinds';
import type { TaskPriority } from 'gandini';
import EmptyState from '../ui/EmptyState';
import Spinner from '../ui/Spinner';
import ActionSheet from '../ui/ActionSheet';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { firstGalleryUrl } from '../../utils/image';
/** A task, or a part (a task with a price) — the list draws both. */
type CarTask = CarListEntry;

// The list's priorities, sections and their colours are gandini's (tokens/tasks), shared with murray.
type Priority = TaskPriority;
const CAT_LABEL = taskCategoryLabel;
const CAT_ORDER = taskCategoryOrder;

/**
 * A section's heading and its tasks — one dark ground, so the cards sit
 * quiet on the page; done tasks are told apart by their fade, not a second
 * grey. The cogs on it take a lighter step, to read as buttons rather than
 * more row. Both are the theme's card (`colors.card`).
 */

/**
 * How the list moves when it changes: a task sliding to its section's foot
 * as it's ticked, one opening out, archived ones fading as their section
 * closes up — and every section below easing to its new place.
 */
const LIST_MS = 240;
const LIST_LAYOUT = LinearTransition.duration(LIST_MS);
const ROW_EXIT = FadeOut.duration(LIST_MS * 0.75);

/** How far a category card is held off the screen edges, and its corner radius. */
const GROUP_INSET = 12;

/** A task's section — its category, General when it has none. */
const categoryOf = (t: CarTask) => t.category || 'general';

/** Every section the car's tasks are in — the built-in ones in their order, then any others. */
function sectionKeys(tasks: CarTask[]): string[] {
  const used = new Set(tasks.map(categoryOf));
  const builtIn = TASK_CATEGORIES.map((c) => c.key).filter((k) => used.has(k));
  const custom = [...used].filter((k) => CAT_ORDER(k) === 999).sort((a, b) => a.localeCompare(b));
  return [...builtIn, ...custom];
}

const PRIORITY_RANK = taskPriorityRank;

/**
 * A section per category, each sorted by priority — critical always at the
 * top — then by when it was added. A done task stays where it is, greyed and
 * struck through, until the section's ⋯ archives it.
 */
function buildSections(tasks: CarTask[]): { category: string; tasks: CarTask[] }[] {
  return sectionKeys(tasks).map((category) => ({
    category,
    tasks: tasks
      .filter((t) => categoryOf(t) === category)
      .sort((a, b) =>
        PRIORITY_RANK(a.priority) - PRIORITY_RANK(b.priority)
        || (a.position ?? 0) - (b.position ?? 0)),
  }));
}

/** Open and done, for a car's pie — the list and the all-cars pane alike. */
export function taskTally(tasks: CarTask[]) {
  const done = tasks.filter((t) => t.completed).length;
  return { done, open: tasks.length - done, total: tasks.length };
}


/** What the form saves — a part's price as typed (the server parses it). */
type ListFormValues = { title: string; body: string; link: string; priority: Priority | null; category: string; price?: string };

// ── Task Dialog ───────────────────────────────────────────────────────────────
/**
 * Adding *or* editing a task, in a summary panel grown from the + that opened
 * it and settled in the middle of the screen.
 *
 * Everything at once, nothing behind an accordion: the title, then how urgent
 * (optional — pills, none to start) and where it goes (sub tabs, starting on
 * the section it was added from), then a description and a link,
 * each saying in its placeholder that it's optional. No labels — the tabs and
 * placeholders say what each is. Deleting is the task's cog, not this form.
 */
function TaskDialog({
  visible,
  origin,
  onClose,
  onSave,
  saving,
  initial,
  initialCategory = 'general',
  categories = [],
  part = false,
}: {
  visible: boolean;
  /** A parts list's: the price field, and a part's words. */
  part?: boolean;
  /** The + it grew out of. */
  origin?: SummaryOrigin | null;
  onClose: () => void;
  /** Resolves true once it's saved — the dialog then clears for the next one (Save and add another). */
  onSave: (data: ListFormValues, another?: boolean) => Promise<boolean> | void;
  saving: boolean;
  /** The task being edited. Absent means this is a new one. */
  initial?: Partial<CarTask>;
  /** Preselected for a new task — the section whose + opened it; still changeable. */
  initialCategory?: string;
  /** The car's sections, any outside the built-in set included, to offer beside them. */
  categories?: string[];
}) {
  // Memoised so the form seeds once per opening, not on every render.
  const seed = useMemo(() => (initial ? {
    editing: !!initial.internal_id,
    title: initial.title ?? '',
    body: initial.body ?? '',
    link: initial.link ?? '',
    price: initial.price != null ? String(initial.price) : '',
    priority: (initial.priority as Priority) ?? null,
    category: initial.category ?? undefined,
  } : null), [initial]);
  return (
    <SummaryModal visible={visible} origin={origin} onClose={onClose}>
      {/* gandini's task form — the same one murray's dialog holds. */}
      <TaskForm
        visible={visible}
        initial={seed}
        initialCategory={initialCategory}
        categories={categories}
        part={part}
        saving={saving}
        onSave={(v, another) => onSave(v, another)}
        onCancel={onClose}
      />
    </SummaryModal>
  );
}

// ── Task Row ──────────────────────────────────────────────────────────────────
/**
 * One task: a square to tick it off, its title, how urgent it is, and a link
 * icon when it has a link.
 *
 * A tap on the row opens it out — the description, its photo, the link's
 * button, and the cog. Opened, the title row is what closes it again; the rest
 * is content to read. The cog is also a swipe left away, without opening it.
 */
function TaskRow({
  task,
  onToggle,
  onOptions,
  isFirst,
  isLast,
  part = false,
}: {
  task: CarTask;
  /** A part: its price after the title, and its link as a View → button on the row. */
  part?: boolean;
  onToggle: () => void;
  /** The task's options — edit, archive, delete. */
  onOptions: () => void;
  /** First row of its section — rounds the card's top; every row after is ruled off from the one above. */
  isFirst?: boolean;
  /** Last row of its section — rounds off the section's card. */
  isLast?: boolean;
}) {
  const p = usePalette();
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const swipeRef = useRef<SwipeableMethods>(null);
  const photo = firstGalleryUrl(task.gallery, 'thumb');
  const priority = task.priority as Priority | null | undefined;

  /**
   * Ticking a task off should feel like something.
   *
   * The box pops past its own size and springs back, and a wash of the brand
   * colour sweeps across the row — enough to register in peripheral vision
   * when you're working down a list, short enough not to hold up the next tap.
   * Both are fired from the press rather than from `task.completed` changing, so
   * the feedback is immediate; the mutation patches the cache optimistically, so
   * the box fills on the same frame.
   *
   * Un-completing gets the pop and a light tick, but no flash and no success
   * notification — undoing isn't an achievement.
   */
  const checkScale = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;

  const handleToggle = () => {
    const completing = !task.completed;

    taskToggleHaptic(completing);

    checkScale.setValue(1);
    Animated.sequence([
      Animated.timing(checkScale, { toValue: 1.35, duration: 110, useNativeDriver: true }),
      Animated.spring(checkScale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();

    if (completing) {
      flash.setValue(0);
      Animated.sequence([
        Animated.timing(flash, { toValue: 0.22, duration: 90, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start();
    }

    onToggle();
  };

  // Eased by the row's layout transition below.
  const setOpen = (open: boolean) => setExpanded(open);

  const openOptions = () => { swipeRef.current?.close(); onOptions(); };

  // Swiped left: the cog, a step lighter than the row so it reads as
  // something revealed rather than more of it.
  const renderCog = () => (
    <TouchableOpacity
      style={[taskRow.swipeCog, { backgroundColor: colors.card }]}
      onPress={openOptions}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Options for ${task.title ?? (part ? 'part' : 'task')}`}
    >
      <Settings size={18} color={colors.fg} />
    </TouchableOpacity>
  );

  return (
    // Its own place in the list, eased when it moves or changes height, and a
    // fade on the way out (archived, deleted). The row itself is gandini's
    // TaskRow; the swipe to the cog, the pop and the wash are the phone's.
    <Reanimated.View layout={LIST_LAYOUT} exiting={ROW_EXIT}>
    <ReanimatedSwipeable
      ref={swipeRef}
      renderRightActions={renderCog}
      friction={2}
      rightThreshold={30}
      overshootRight={false}
    >
      <View style={{ backgroundColor: p.raised }}>
        <GTaskRow
          title={task.title ?? ''}
          done={!!task.completed}
          priority={priority ?? null}
          link={!!task.link}
          price={part ? formatPartPrice(task.price) : null}
          viewLink={part}
          body={task.body}
          photo={photo}
          expanded={expanded}
          first={isFirst}
          onToggleDone={handleToggle}
          onExpand={setOpen}
          onOpenLink={() => Linking.openURL(task.link as string).catch(() => {})}
          onOptions={openOptions}
          wrapCheck={(box) => <Animated.View style={{ transform: [{ scale: checkScale }] }}>{box}</Animated.View>}
          overlay={
            // Completion flash — a wash of the brand colour that sweeps out as
            // the row settles into its done state; it can't eat the taps under it.
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.primaryAlt, opacity: flash }]} />
          }
        />
      </View>
    </ReanimatedSwipeable>
    </Reanimated.View>
  );
}

const taskRow = StyleSheet.create({
  // Swiped left: the cog, revealed at the row's end (the card clips it to its corners).
  swipeCog: { width: 64, alignItems: 'center', justifyContent: 'center' },
});

// ── Task List ─────────────────────────────────────────────────────────────────
export type CarTaskListHandle = { openNewTask: (category?: string, origin?: SummaryOrigin | null) => void };

/**
 * A car's tasks: a card per section, each with its add and its cog menu, the
 * tasks inside, and the archived ones under them — with every dialog and
 * options sheet they open.
 *
 * Not a scroller of its own, so it sits in whatever holds it: the car's tasks
 * screen, or a car's accordion in the all-cars pane (AllCarTasksSheet).
 */
const CarTaskList = forwardRef<CarTaskListHandle, { carId: string; kind?: CarListKind }>(function CarTaskList({ carId, kind = 'task' }, ref) {
  // Fixed for the list's life, so the hooks below are always the same ones.
  const list = CAR_LISTS[kind];
  const isPart = kind === 'part';
  const { noun, Noun } = list;
  const colors = useColors();
  const p = usePalette();
  const [showArchived, setShowArchived] = useState(false);
  // One dialog for both adding and editing — `editingTask` is the only thing
  // that differs between the two.
  const [dialogVisible, setDialogVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<CarTask | undefined>(undefined);
  const [newTaskCategory, setNewTaskCategory] = useState('general');
  /** The + the form grows out of. */
  const [dialogOrigin, setDialogOrigin] = useState<SummaryOrigin | null>(null);
  /** The task whose options are open (the cog). */
  const [optionsTask, setOptionsTask] = useState<CarTask | null>(null);
  /** The section whose options are open (its cog). */
  const [sectionMenu, setSectionMenu] = useState<string | null>(null);

  // Opened from a section header, the dialog starts on that section — the
  // common case is adding another task where you're already looking.
  const openNewTask = (category = 'general', origin: SummaryOrigin | null = null) => {
    setEditingTask(undefined);
    setNewTaskCategory(category);
    setDialogOrigin(origin);
    setDialogVisible(true);
  };

  const closeDialog = () => {
    setDialogVisible(false);
    // Cleared on close so the next "new task" doesn't briefly show the last
    // edited one while the dialog fades in.
    setEditingTask(undefined);
  };

  useImperativeHandle(ref, () => ({ openNewTask }));

  const { data: tasksData, isLoading } = list.useList(carId);
  const tasks = tasksData?.entries ?? [];
  const { data: archivedData, refetch: refetchArchived } = list.useArchived(carId, { skip: !showArchived });
  const archived = archivedData?.entries ?? [];

  const [createTask, { isLoading: creating }] = list.useCreate();
  const [updateTask, { isLoading: updating }] = list.useUpdate();
  const [toggleTask] = list.useToggle();
  const removeEntry = list.useRemove();

  const done = tasks.filter((t) => t.completed);
  const sections = buildSections(tasks);

  const handleSave = async (data: ListFormValues, another = false) => {
    try {
      if (editingTask?.internal_id) {
        await updateTask({ ...editingTask, ...data }).unwrap();
      } else {
        await createTask({ car_id: carId, position: tasks.length, ...data }).unwrap();
      }
      // Adding another keeps the form up — it clears itself for the next.
      if (!another) closeDialog();
      return true;
    } catch (err: any) {
      // Leave the dialog open with its text intact so nothing typed is lost.
      Alert.alert(
        editingTask ? `Could not save ${noun}` : `Could not add ${noun}`,
        // Why, when the server said — a word it won't take, a limit reached.
        err?.data?.error ?? 'Please try again.',
      );
      return false;
    }
  };

  const handleEdit = (task: CarTask) => {
    setEditingTask(task);
    setDialogVisible(true);
  };

  const handleToggle = (task: CarTask) => {
    // Send the intended state explicitly rather than relying on the server's
    // flip, so rapid taps can't race into the wrong value.
    toggleTask({ internal_id: task.internal_id, car_id: carId, completed: !task.completed });
  };

  // Confirmed rather than immediate — the options sit an inch apart.
  const confirmDelete = (task: CarTask) => Alert.alert(
    `Delete ${noun}?`,
    `"${task.title ?? `This ${noun}`}" will be removed. This can't be undone.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => removeEntry(task.internal_id, carId)
          .catch(() => Alert.alert(`Could not delete ${noun}`, 'Please try again.')),
      },
    ],
  );

  const setArchived = (task: CarTask, on: boolean) => updateTask({ ...task, status: on ? 'archived' : '' }).unwrap()
    .then(() => { if (showArchived) refetchArchived(); })
    .catch(() => Alert.alert(on ? `Could not archive ${noun}` : `Could not restore ${noun}`, 'Please try again.'));

  // ── Section options ──
  /** Archives tasks — kept, under Archived, just out of the section. */
  const archiveAll = (list: CarTask[], failed: string) =>
    Promise.all(list.map((t) => updateTask({ ...t, status: 'archived' }).unwrap()))
      .then(() => { if (showArchived) refetchArchived(); })
      .catch(() => Alert.alert(failed, 'Please try again.'));
  const archiveCompleted = (category: string) =>
    archiveAll(done.filter((t) => categoryOf(t) === category), `Could not archive completed ${noun}s`);
  /**
   * Removing a section hides it, not its work: every task in it is archived,
   * so nothing is lost and each can be restored from Archived.
   */
  const removeSection = (category: string) => {
    const gone = tasks.filter((t) => categoryOf(t) === category);
    Alert.alert(
      `Remove ${CAT_LABEL(category)}?`,
      `Its ${gone.length} ${gone.length === 1 ? noun : `${noun}s`} will move to Archived.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => archiveAll(gone, 'Could not remove section') },
      ],
    );
  };

  if (isLoading) return <Spinner />;

  const optionsIsArchived = optionsTask?.status === 'archived';
  const sectionDone = sectionMenu ? done.filter((t) => categoryOf(t) === sectionMenu).length : 0;

  return (
    // The cards held off the edges, so the group reads as objects on the screen.
    <View style={styles.list}>
      {sections.length === 0 && (
        // The sections' + is the way to add one, and there are none yet.
      <EmptyState title={list.empty.title} message={list.empty.message} actionLabel={`Add ${Noun}`} onAction={() => openNewTask()} />
      )}

      {sections.map((section) => (
        // Eases to its new height as tasks leave it, and fades out whole
        // when the last one does.
        <Reanimated.View key={section.category} layout={LIST_LAYOUT} exiting={ROW_EXIT}>
          {/* gandini's section card: the heading — its + Add grows the form —
              then the rows. */}
          <TaskCard
            label={CAT_LABEL(section.category)}
            onAdd={(o) => openNewTask(section.category, o as SummaryOrigin | null)}
            onMore={() => setSectionMenu(section.category)}
          >
          {section.tasks.map((task, i) => (
            <TaskRow
              key={task.internal_id}
              task={task}
              onToggle={() => handleToggle(task)}
              onOptions={() => setOptionsTask(task)}
              isFirst={i === 0}
              isLast={i === section.tasks.length - 1}
              part={isPart}
            />
          ))}
          </TaskCard>
        </Reanimated.View>
      ))}

      {/* Archived — its query stays skipped until it's opened. */}
      <Reanimated.View layout={LIST_LAYOUT}>
        <TaskCard
          label="Archived"
          icon="archive"
          open={showArchived}
          onToggle={() => setShowArchived((v) => !v)}
        >
        {showArchived && archived.map((task, i) => (
          <TaskRow
            key={task.internal_id}
            task={task}
            onToggle={() => handleToggle(task)}
            onOptions={() => setOptionsTask(task)}
            isFirst={i === 0}
            isLast={i === archived.length - 1}
            part={isPart}
          />
        ))}
        </TaskCard>
      </Reanimated.View>

      {/* A task's options — the cog, open or swiped to. */}
      <ActionSheet
        visible={!!optionsTask}
        onClose={() => setOptionsTask(null)}
        title={optionsTask?.title}
        // The grabber and a tap outside close it; a Cancel row was a fifth
        // option that does nothing.
        showCancel={false}
        options={optionsTask ? [
          { label: `Edit ${Noun}`, onPress: () => handleEdit(optionsTask) },
          // A part is done when it's bought.
          isPart
            ? { label: optionsTask.completed ? 'Mark as Not Bought' : 'Mark as Bought', onPress: () => handleToggle(optionsTask) }
            : { label: optionsTask.completed ? 'Mark as Not Done' : 'Mark as Done', onPress: () => handleToggle(optionsTask) },
          optionsIsArchived
            ? { label: `Restore ${Noun}`, Icon: Archive, onPress: () => setArchived(optionsTask, false) }
            : { label: `Archive ${Noun}`, Icon: Archive, onPress: () => setArchived(optionsTask, true) },
          { label: `Delete ${Noun}`, Icon: Trash2, destructive: true, onPress: () => confirmDelete(optionsTask) },
        ] : []}
      />

      {/* A section's options — the ⋯ on its heading. */}
      <ActionSheet
        visible={!!sectionMenu}
        onClose={() => setSectionMenu(null)}
        // No title — it opened from the section's own heading — and no Cancel.
        showCancel={false}
        options={sectionMenu ? [
          ...(sectionDone > 0 ? [{ label: isPart ? 'Archive Bought Parts' : 'Archive Completed Tasks', Icon: Archive, onPress: () => archiveCompleted(sectionMenu) }] : []),
          { label: 'Remove Section', Icon: Trash2, destructive: true, onPress: () => removeSection(sectionMenu) },
        ] : []}
      />

      <TaskDialog
        visible={dialogVisible}
        origin={editingTask ? null : dialogOrigin}
        onClose={closeDialog}
        onSave={handleSave}
        saving={creating || updating}
        initial={editingTask}
        initialCategory={newTaskCategory}
        categories={sectionKeys(tasks)}
        part={isPart}
      />
    </View>
  );
});

export default CarTaskList;

const styles = StyleSheet.create({
  list: { marginHorizontal: GROUP_INSET },
});
