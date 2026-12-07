import React, { useEffect, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { Text } from '../../theme/Text';
import { TextField, Switch } from 'gandini';
import GroupCarsField from './GroupCarsField';
import FormScrollView from '../../keyboard/FormScrollView';
import { Image } from '../ui/AppImage';
import * as ImagePicker from 'expo-image-picker';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SharedModal, { PANE_GUTTER, PaneHeaderSpacer } from '../ui/SharedModal';
import { StepFormNav, StepFormProgress } from '../ui/StepFormHeader';
import PhotoPickerField from '../ui/PhotoPickerField';
import GroupInvitePicker from './GroupInvitePicker';
import { useCreateGroupMutation } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useBrandColor, contrastText } from '../../hooks/useBrandColor';
import { uploadFile } from '../../utils/upload';
import { blockProfanity } from '../../utils/profanity';
import { GROUP_TYPES, groupCategoriesFor } from '../../constants/groupTypes';
import { REGIONS } from '../../constants/regions';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import type { GroupCar, User } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts'
import { alertPermissionDenied } from '../../utils/permissionAlert';

interface PickedImage { uri: string; name: string; type: string }

/**
 * The steps, named in the header rather than inside each one — the same
 * arrangement every multi-step form in the app uses. The header itself is
 * ui/StepFormHeader, shared with the garage and marketplace create forms.
 */
const STEP_TITLES = [
  'Group Details',
  'Invite Members',
];

/**
 * Start a group.
 *
 * The button that opened this used to be admin-only and raised a "coming soon"
 * alert — there was no group creation on the phone at all, even though the
 * server has had the endpoint the whole time and doesn't restrict it beyond
 * being signed in. Pro membership is the gate the product wants, so that lives
 * on the button rather than in here.
 *
 * The form asks for what a group needs to be findable and nothing else: a name,
 * a line about it, what kind it is. Description, region and a cover photo are
 * all optional — a group with an empty description is a group people can still
 * join, and making them fill one in is how you get "asdf".
 *
 * Two steps: the group, then who to ask into it. A new group is empty, and the
 * first thing its admin did was open it, find the roster and invite people one
 * at a time. The second step is optional — Create works with nobody picked —
 * and the invitations ride along with the create call rather than following
 * it, because the group has to exist before anyone can be invited to it and
 * the server is the one that knows when it does.
 */
export default function NewGroupSheet({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  /** Handed the new group's id once the server has it. */
  onCreated?: (groupId: string) => void;
}) {
  const colors = useColors();
  const brand = useBrandColor();
  const onBrand = contrastText(brand);
  const insets = useSafeAreaInsets();
  const [createGroup, { isLoading }] = useCreateGroupMutation();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState('regional');
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('');
  // Optional: the car this group is about. A make alone is a make-wide group.
  const [groupCars, setGroupCars] = useState<GroupCar[]>([]);
  const [isPrivate, setIsPrivate] = useState(false);
  const [image, setImage] = useState<PickedImage | null>(null);
  const [invitees, setInvitees] = useState<User[]>([]);
  const [step, setStep] = useState(1);

  // Back at the first step on every open, even with the answers remembered —
  // reopening onto the invite search hides the form you came back to finish.
  useEffect(() => {
    if (visible) setStep(1);
  }, [visible]);

  const categories = groupCategoriesFor(type);

  const reset = () => {
    setTitle(''); setSubtitle(''); setBody('');
    setType('regional'); setCategory(''); setRegion('');
    setIsPrivate(false); setImage(null); setInvitees([]); setGroupCars([]);
  };

  const close = () => { onClose(); };

  const pickImage = () => {
    Alert.alert('Cover Photo', 'How would you like to add one?', [
      {
        text: 'Take Photo',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            alertPermissionDenied('Camera access is required to take photos.');
            return;
          }
          const result = await ImagePicker.launchCameraAsync({ quality: 0.85 });
          if (!result.canceled) {
            const a = result.assets[0];
            setImage({
              uri: a.uri,
              name: a.fileName ?? `group_${Date.now()}.jpg`,
              type: a.mimeType ?? 'image/jpeg',
            });
          }
        },
      },
      {
        text: 'Choose from Library',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
          });
          if (!result.canceled) {
            const a = result.assets[0];
            setImage({
              uri: a.uri,
              name: a.fileName ?? `group_${Date.now()}.jpg`,
              type: a.mimeType ?? 'image/jpeg',
            });
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const submit = async () => {
    const name = title.trim();
    if (!name || isLoading) return;
    if (blockProfanity({ name: title, tagline: subtitle })) return;

    const fd = new FormData();
    fd.append('title', name);
    if (subtitle.trim()) fd.append('subtitle', subtitle.trim());
    if (body.trim()) fd.append('body', body.trim());
    fd.append('type', type);
    // Only "Car Type" offers a list and only "Other" takes free text. The rest
    // are a type on their own, and a category for them would be a value the web
    // form never sets.
    if (category.trim() && (categories.length > 0 || type === 'other')) {
      fd.append('category', category.trim());
    }
    // Cleared when the type changes, so this is belt and braces.
    if (type === 'regional' && region.trim()) fd.append('region', region.trim());
    // The server reads this as `body.private || false`, and a FormData value is
    // always a string — so it's appended only when it's actually true, or every
    // group would come out private.
    if (isPrivate) fd.append('private', 'true');
    // Lists the group on that make's page, and the model's when there is one.
    if (groupCars.length) {
      fd.append('group_cars', JSON.stringify(groupCars));
      // The first, as the single pair — for a server that predates the list.
      fd.append('group_make', groupCars[0].make);
      if (groupCars[0].model) fd.append('group_model', groupCars[0].model);
    }
    if (image) fd.append('gallery', uploadFile(image.uri));
    // One JSON field, the way tags and group_ids travel in other multipart
    // calls — a repeated field is easy to get wrong on both ends. The server
    // skips anyone already in the group and never fails the create over one.
    if (invitees.length > 0) {
      fd.append('invite_user_ids', JSON.stringify(invitees.map((u) => u.user_id)));
    }

    try {
      const result = await createGroup(fd).unwrap();
      reset();
      onClose();
      if (result?._id) onCreated?.(result._id);
    } catch (err: any) {
      // The sheet stays open with everything typed still in it.
      Alert.alert(
        'Could not create group',
        err?.data?.error ?? err?.message ?? 'Please try again.',
      );
    }
  };

  const canSubmit = !!title.trim() && !isLoading;
  /** Only the name is required, and it's on the first step. */
  const canAdvance = !!title.trim();

  return (
    <SharedModal
      // The head floats over the form on a half-strength ground, and the form
      // runs the pane's full height under it — top and bottom.
      overlayHeader
      edgeToEdge
      visible={visible}
      onClose={close}
      heightRatio={0.9}
      titleContent={(
        <StepFormNav
          title="New Group"
          step={step}
          totalSteps={STEP_TITLES.length}
          onBack={() => setStep((s) => s - 1)}
          // Checked on the way past each step — see utils/profanity.
          onNext={() => { if (!blockProfanity({ name: title, tagline: subtitle })) setStep((s) => s + 1); }}
          canAdvance={canAdvance}
          onSubmit={submit}
          submitLabel="Create"
          submitAccessibilityLabel="Create group"
          canSubmit={canSubmit}
          submitting={isLoading}
        />
      )}
    >
      <FormScrollView
        // The pane's foot is the device's edge now (edgeToEdge): clear the
        // home indicator here instead.
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <PaneHeaderSpacer />
        {/* In the scroller, under the floating head, so it scrolls away with the form. */}
        <StepFormProgress caption={STEP_TITLES[step - 1]} style={styles.caption} />

        {step === 1 && (
          <>
            <TextField
              label="Name"
              value={title}
              onChange={setTitle}
              placeholder="e.g. Pacific Northwest Air-cooled"
              maxLength={80}
              // Only while empty: coming back from the invite step shouldn't
              // throw the keyboard up over a name that's already there.
              autoFocus={!title}
            />

            <View style={styles.field}>
              <TextField
                label="Tagline"
                value={subtitle}
                onChange={setSubtitle}
                placeholder="One line about the group"
                maxLength={120}
              />
            </View>

            <Label colors={colors}>Type</Label>
            <View style={styles.chips}>
              {GROUP_TYPES.map((t) => {
                const on = type === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => {
                      setType(t.key);
                      // The old category belongs to the old type — keeping it would
                      // file the group under something that isn't offered any more.
                      // "Other" writes free text into the same field, so it's the
                      // same clear.
                      setCategory('');
                      // Region is only asked of regional groups. Left alone, one
                      // picked before switching away would be submitted from a
                      // field no longer on screen.
                      if (t.key !== 'regional') setRegion('');
                    }}
                    style={[
                      styles.chip,
                      on ? { backgroundColor: brand, borderColor: brand } : { borderColor: colors.border },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, { color: on ? onBrand : colors.fg }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {categories.length > 0 && (
              <>
                <Label colors={colors}>Category</Label>
                <View style={styles.chips}>
                  {categories.map((c) => {
                    const on = category === c.key;
                    return (
                      <TouchableOpacity
                        key={c.key}
                        onPress={() => setCategory(on ? '' : c.key)}
                        style={[
                          styles.chip,
                          on ? { backgroundColor: brand, borderColor: brand } : { borderColor: colors.border },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.chipText, { color: on ? onBrand : colors.fg }]}>{c.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {type === 'other' && (
              <View style={styles.field}>
                {/* The one type with nothing to pick from — "Other" is by
                    definition what the five didn't cover, so the only way to say
                    what it is, is to say it. Written to the same `category` the
                    Car Type chips set, which the server stores as free text. */}
                <TextField
                  label="Category"
                  value={category}
                  onChange={setCategory}
                  placeholder="e.g. Autocross, Track days, Photography"
                  maxLength={40}
                />
              </View>
            )}

            {/* Only a regional group is asked where it is. A single-make
                register or a national club answers "which region" with a shrug,
                and asking anyway is how a Porsche register ends up filed under
                the Northwest because its founder lives there.

                The set, not free text: typed, this produced "PNW", "Pacific NW"
                and "pacific northwest" as three different regions, none of which
                matched what the groups list filters by or what a member's own
                region is derived from. Picking from the set is what makes
                "groups near me" answerable. */}
            {type === 'regional' && (
              <>
                <Label colors={colors}>Region</Label>
                <View style={styles.chips}>
                  {/* Even a regional group can be between regions — a border
                      chapter, a touring club — so this stays a choice rather
                      than a field left empty. */}
                  <TouchableOpacity
                    onPress={() => setRegion('')}
                    style={[
                      styles.chip,
                      !region ? { backgroundColor: brand, borderColor: brand } : { borderColor: colors.border },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !region }}
                  >
                    <Text style={[styles.chipText, { color: !region ? onBrand : colors.fg }]}>No region</Text>
                  </TouchableOpacity>
                  {REGIONS.map((r) => {
                    const on = region === r.key;
                    return (
                      <TouchableOpacity
                        key={r.key}
                        onPress={() => setRegion(on ? '' : r.key)}
                        style={[
                          styles.chip,
                          on ? { backgroundColor: brand, borderColor: brand } : { borderColor: colors.border },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.chipText, { color: on ? onBrand : colors.fg }]}>{r.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Label colors={colors}>Car</Label>
            <Text style={[styles.carHint, { color: colors.grey }]}>
              Optional. Add as many as it's about. A make puts the group on that make's page; with a model, on the model's too.
            </Text>
            <GroupCarsField value={groupCars} onChange={setGroupCars} />

            <View style={styles.field}>
              <TextField
                label="About"
                value={body}
                onChange={setBody}
                placeholder="What the group is for, who it's for, how you run it."
                multiline
                minLines={4}
              />
            </View>

            <Label colors={colors}>Cover photo</Label>
            {image ? (
              <View style={styles.coverWrap}>
                <Image source={{ uri: image.uri }} style={styles.cover} contentFit="cover" />
                <TouchableOpacity
                  style={styles.coverRemove}
                  onPress={() => setImage(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Remove cover photo"
                >
                  <X size={15} color={COLOR_WHITE} />
                </TouchableOpacity>
              </View>
            ) : (
              <PhotoPickerField onPress={pickImage} title="Add a cover photo" />
            )}

            <View style={[styles.privateRow, { borderColor: colors.border }]}>
              <Switch
                label="Private group"
                description="Hidden from the public list — members join by invitation."
                value={isPrivate}
                onChange={setIsPrivate}
                accent={brand}
              />
            </View>

            {/* The way on, at the end of the form as well as in the header — it's
                where the thumb is after the last field. */}
            <TouchableOpacity
              style={[styles.submit, { backgroundColor: brand }, !canAdvance && styles.submitOff]}
              onPress={() => { if (!blockProfanity({ name: title, tagline: subtitle })) setStep(2); }}
              disabled={!canAdvance}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Text style={[styles.submitText, { color: onBrand }]}>Next: Invite Members</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={[styles.stepSub, { color: colors.grey }]}>
              Optional. Everyone you pick gets an invitation once the group is made — you can
              always invite more from the group later.
            </Text>
            {/* Grows to fill the step, so its search sits low — its results
                open upward, over the room above it. */}
            <GroupInvitePicker selected={invitees} onChange={setInvitees} style={styles.picker} />

            <TouchableOpacity
              style={[styles.submit, { backgroundColor: brand }, !canSubmit && styles.submitOff]}
              onPress={submit}
              disabled={!canSubmit}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {isLoading
                ? <ActivityIndicator size="small" color={onBrand} />
                : (
                  <Text style={[styles.submitText, { color: onBrand }]}>
                    {invitees.length > 0
                      ? `Create & Invite ${invitees.length}`
                      : 'Create Group'}
                  </Text>
                )}
            </TouchableOpacity>
          </>
        )}
      </FormScrollView>
    </SharedModal>
  );
}

function Label({ children, colors }: { children: React.ReactNode; colors: any }) {
  return <Text style={[styles.label, { color: colors.grey }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  carHint: { fontSize: 12, lineHeight: 17, marginBottom: 8 },
  // flexGrow: a short step (Invite Members) still fills the pane, so its
  // search can sit at the foot.
  content: { flexGrow: 1, paddingHorizontal: PANE_GUTTER },
  // The caption's own 16 from the pane's edge, less the content's gutter; and
  // the gap the form used to open with, under it.
  caption: { paddingHorizontal: 16 - PANE_GUTTER, paddingBottom: 30 },
  picker: { flex: 1 },
  label: {
    fontSize: 11, fontFamily: FONT_INTER.bold, textTransform: 'uppercase',
    letterSpacing: 0.5, marginTop: 18, marginBottom: 8,
  },
  // A labelled field's gap from what's above — a Label's.
  field: { marginTop: 18 },
  stepSub: { fontSize: 14, lineHeight: 20, marginBottom: 16 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13, paddingVertical: 8,
    borderRadius: 999, borderWidth: 1.5,
  },
  chipText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  coverWrap: { position: 'relative' },
  cover:     { width: '100%', height: 150, borderRadius: 12 },
  coverRemove: {
    position: 'absolute', top: 8, right: 8,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },

  privateRow: {
    marginTop: 22, paddingVertical: 14, paddingHorizontal: 14,
    borderWidth: 1, borderRadius: 12,
  },

  submit: {
    marginTop: 24, height: 50, borderRadius: COMMON_RADIUS,
    alignItems: 'center', justifyContent: 'center',
  },
  submitOff:  { opacity: 0.45 },
  submitText: { fontSize: 16, fontFamily: FONT_INTER.bold },
});
