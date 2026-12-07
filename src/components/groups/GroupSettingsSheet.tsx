import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { Text } from '../../theme/Text';
import { TextField } from 'gandini';
import GroupCarsField from './GroupCarsField';
import { groupCarsOf } from '../../utils/groupCars';
import type { GroupCar } from '../../types/api';
import FormScrollView from '../../keyboard/FormScrollView';
import { Image } from '../ui/AppImage';
import * as ImagePicker from 'expo-image-picker';
import { Camera, X, MessageCircle, LogOut, ChevronRight } from 'lucide-react-native';
import {
  useGetGroupQuery,
  useGetGroupMembersQuery,
  useUpdateGroupMutation,
  useDeleteGroupMutation,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import Spinner from '../ui/Spinner';
import SharedModal, { PANE_GUTTER } from '../ui/SharedModal';
import PhotoPickerField from '../ui/PhotoPickerField';
import { JoinRequestsList } from './JoinRequests';
import { useStackedUserSummary } from '../members/useStackedUserSummary';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import { uploadFile } from '../../utils/upload';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { alertPermissionDenied } from '../../utils/permissionAlert';

type PickedImage = { uri: string; name: string; type: string };

/**
 * Group settings as a sheet.
 *
 * Reachable from anywhere in the group without leaving the section you're in —
 * settings is a detour, and pushing a screen for it means coming back to the top
 * of a list you'd scrolled.
 *
 * For an admin this is where the group is actually run: its name, its two
 * images, and who holds the keys. It used to only *report* those things — the
 * name was a row of text you couldn't touch, and the one action was removing
 * people — so renaming a group or handing over admin had no route through the
 * app at all.
 *
 * ## Why the whole group is submitted
 *
 * `POST /api/group/update` writes every field it names from the body, so a
 * request carrying only `title` would blank the description, the region and the
 * rest. Everything the sheet doesn't edit is sent back unchanged rather than
 * omitted — see `submit`.
 */
/**
 * One image slot — what's there now, or the picker when there's nothing.
 *
 * At module scope deliberately. Declared inside the sheet it would be a new
 * component type on every render, so React would unmount and remount the
 * preview on each keystroke in the name field — the images visibly blinking
 * while an admin typed.
 */
function ImageSlot({
  uri, onPick, onClear, label, tall,
}: {
  uri: string | null;
  onPick: () => void;
  onClear?: () => void;
  label: string;
  tall?: boolean;
}) {
  if (!uri) {
    return (
      <View style={styles.imageSlot}>
        <PhotoPickerField onPress={onPick} title={label} />
      </View>
    );
  }
  return (
    <View style={styles.imageSlot}>
      <Image
        source={{ uri }}
        style={[styles.imagePreview, tall && styles.bannerPreview]}
        contentFit="cover"
      />
      <TouchableOpacity
        style={styles.imageChange}
        onPress={onPick}
        accessibilityRole="button"
        accessibilityLabel={`Change ${label}`}
      >
        <Camera size={13} color={COLOR_WHITE} />
        <Text style={styles.imageChangeText}>Change</Text>
      </TouchableOpacity>
      {onClear && (
        <TouchableOpacity
          style={styles.imageClear}
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel={`Undo ${label} change`}
        >
          <X size={13} color={COLOR_WHITE} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export interface GroupSettingsProps {
  groupId: string;
  visible: boolean;
  onClose: () => void;
  /**
   * The group is gone. The caller has to navigate away — every screen behind
   * this sheet is a view of something that no longer exists.
   */
  onDeleted?: () => void;
}

export default function GroupSettingsSheet({ groupId, visible, onClose, onDeleted }: GroupSettingsProps) {
  const { openUser, stacked: stackedUser } = useStackedUserSummary(visible);
  return (
    <SharedModal visible={visible} onClose={onClose} title="Group Settings" heightRatio={0.9}>
      <FormScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <GroupSettingsBody
          groupId={groupId}
          visible={visible}
          onClose={onClose}
          onDeleted={onDeleted}
          onOpenUser={openUser}
        />
      </FormScrollView>
      {/* Inside the sheet's own Modal, so the profile presents over it — a
          sibling would be asked of the root controller, which is busy showing
          this sheet. */}
      {stackedUser}
    </SharedModal>
  );
}

/**
 * The settings themselves, with no scroller or modal of their own.
 *
 * Split from the sheet so the group home can show the same thing in a summary
 * panel, which brings its own scroller — a second one inside it would leave
 * the panel unable to measure how tall it wants to be.
 */
export function GroupSettingsBody({
  groupId,
  visible,
  onClose,
  onDeleted,
  onOpenUser,
  onMessageAdmin,
  onLeave,
}: GroupSettingsProps & {
  /** Opens a member's profile — a join request's, mostly. The host stacks it. */
  onOpenUser: (userId: string, origin: SummaryOrigin | null) => void;
  /**
   * The two things a member does about their own membership. Optional, for a
   * host with nowhere else to put them — the group home's ⋮ menu used to
   * carry both, and the cog that replaced it opens this instead.
   */
  onMessageAdmin?: () => void;
  onLeave?: () => void;
}) {
  const c = useColors();

  // Nothing to fetch until it's opened.
  const { data: group, isLoading } = useGetGroupQuery(groupId, { skip: !visible });
  const { data: members = [] } = useGetGroupMembersQuery(groupId, { skip: !visible });
  const [updateGroup, { isLoading: isSaving }] = useUpdateGroupMutation();
  const [deleteGroup, { isLoading: isDeleting }] = useDeleteGroupMutation();
  const { userInfo } = useAppSelector((s) => s.auth);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [groupCars, setGroupCars] = useState<GroupCar[]>([]);
  const [newImage, setNewImage] = useState<PickedImage | null>(null);
  const [newBanner, setNewBanner] = useState<PickedImage | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');

  // Seeded from the group each time it opens, so an abandoned edit doesn't
  // survive to the next opening as a change the admin didn't make.
  useEffect(() => {
    if (!visible || !group) return;
    setTitle(group.title ?? '');
    setSubtitle(group.subtitle ?? '');
    setGroupCars(groupCarsOf(group));
    setNewImage(null);
    setNewBanner(null);
    setDeleteConfirm('');
  }, [visible, group]);

  const pending = members.filter((m) => m.status === 'pending');
  const active  = members.filter((m) => m.status === 'active');
  const isAdmin = active.some(
    (m) => m.user_id === userInfo?.user_id && m.member_type === 'admin',
  );

  const existingImage = imageUrl(group?.gallery?.[0]?.filename);
  const existingBanner = imageUrl(group?.banners?.[0]?.filename);

  // The cars count too — they were left out, so an edit to only the make or
  // model never enabled Save and had no way to be kept.
  const carsKey = (cars: GroupCar[]) => JSON.stringify(cars.map((c) => [c.make ?? '', c.model ?? '']));
  const dirty =
    !!newImage || !!newBanner ||
    title.trim() !== (group?.title ?? '') ||
    subtitle.trim() !== (group?.subtitle ?? '') ||
    (!!group && carsKey(groupCars) !== carsKey(groupCarsOf(group)));

  const pick = (onPicked: (img: PickedImage) => void, label: string) => {
    const take = (asset: ImagePicker.ImagePickerAsset) => onPicked({
      uri: asset.uri,
      name: asset.fileName ?? `group_${Date.now()}.jpg`,
      type: asset.mimeType ?? 'image/jpeg',
    });

    Alert.alert(label, 'How would you like to add one?', [
      {
        text: 'Take Photo',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            alertPermissionDenied('Camera access is required to take photos.');
            return;
          }
          const result = await ImagePicker.launchCameraAsync({ quality: 0.85 });
          if (!result.canceled) take(result.assets[0]);
        },
      },
      {
        text: 'Choose from Library',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
          });
          if (!result.canceled) take(result.assets[0]);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const submit = async () => {
    const name = title.trim();
    if (!name) {
      Alert.alert('Name required', 'A group needs a name.');
      return;
    }
    if (!group) return;

    const fd = new FormData();
    fd.append('internal_id', group.internal_id);
    fd.append('title', name);
    fd.append('subtitle', subtitle.trim());
    // Always sent, so removing them all here clears them. The first goes as
    // the single pair too, for a server that predates the list.
    fd.append('group_cars', JSON.stringify(groupCars));
    fd.append('group_make', groupCars[0]?.make ?? '');
    fd.append('group_model', groupCars[0]?.model ?? '');

    // Sent back as they are. The endpoint rewrites every field it names, so
    // leaving these out would clear them rather than leave them alone.
    if (group.body) fd.append('body', group.body);
    if (group.type) fd.append('type', group.type);
    if (group.category) fd.append('category', group.category);
    if (group.region) fd.append('region', group.region);

    // A replacement is an upload plus the removal of the one it replaces —
    // without the remove the old picture stays at index 0 and the new one
    // lands behind it, so nothing appears to have changed.
    if (newImage) {
      fd.append('gallery', uploadFile(newImage.uri));
      const current = group.gallery?.[0]?.filename;
      if (current) fd.append('modifyImage:remove:0', current);
    }
    if (newBanner) {
      fd.append('banners', uploadFile(newBanner.uri));
      const current = group.banners?.[0]?.filename;
      if (current) fd.append('modifyImageBanner:remove:0', current);
    }

    try {
      await updateGroup(fd).unwrap();
      setNewImage(null);
      setNewBanner(null);
    } catch (err: any) {
      Alert.alert("Couldn't save", err?.data?.error ?? 'Please try again.');
    }
  };

  /**
   * Delete the group.
   *
   * Guarded by typing the name rather than by a confirm dialog. This takes the
   * group's posts, its discussions, its news and its resources with it and can't be
   * undone — a destructive button and an "Are you sure?" is the same two taps
   * as any harmless action, and this isn't one.
   */
  const handleDelete = async () => {
    try {
      await deleteGroup(groupId).unwrap();
      onClose();
      onDeleted?.();
    } catch (err: any) {
      Alert.alert("Couldn't delete", err?.data?.error ?? 'Please try again.');
    }
  };

  if (isLoading) return <Spinner />;

  return (
    <>
          {/* ── Group info ─────────────────────────────────────────── */}
          <View style={[styles.section, { borderBottomColor: c.borderDark }]}>
            <Text style={[styles.sectionTitle, { backgroundColor: c.secondary, color: c.grey }]}>Group Info</Text>

            {isAdmin ? (
              <View style={styles.editBlock}>
                <TextField
                  label="Name"
                  value={title}
                  onChange={setTitle}
                  placeholder="Group name"
                />

                <View style={styles.nextField}>
                  <TextField
                    label="Tagline"
                    value={subtitle}
                    onChange={setSubtitle}
                    placeholder="A short line under the name"
                  />
                </View>

                {/* The cars it's about — each puts it on that make's page, and
                    the model's too when there is one. All optional. */}
                <Text style={[styles.fieldLabel, { color: c.grey, marginTop: 14 }]}>Cars (optional)</Text>
                <GroupCarsField value={groupCars} onChange={setGroupCars} />
              </View>
            ) : (
              <View style={[styles.infoRow, { borderTopColor: c.borderDark }]}>
                <Text style={[styles.infoLabel, { color: c.grey }]}>Name</Text>
                <Text style={[styles.infoValue, { color: c.fg }]}>{group?.title}</Text>
              </View>
            )}

            {group?.region && (
              <View style={[styles.infoRow, { borderTopColor: c.borderDark }]}>
                <Text style={[styles.infoLabel, { color: c.grey }]}>Region</Text>
                <Text style={[styles.infoValue, { color: c.fg }]}>{group.region}</Text>
              </View>
            )}
            <View style={[styles.infoRow, { borderTopColor: c.borderDark }]}>
              <Text style={[styles.infoLabel, { color: c.grey }]}>Members</Text>
              <Text style={[styles.infoValue, { color: c.fg }]}>{active.length}</Text>
            </View>
          </View>

          {/* ── Images ─────────────────────────────────────────────── */}
          {isAdmin && (
            <View style={[styles.section, { borderBottomColor: c.borderDark }]}>
              <Text style={[styles.sectionTitle, { backgroundColor: c.secondary, color: c.grey }]}>Images</Text>

              <Text style={[styles.fieldLabel, { color: c.grey, paddingHorizontal: PANE_GUTTER, paddingTop: 12 }]}>
                Group photo
              </Text>
              <ImageSlot
                uri={newImage?.uri ?? existingImage}
                onPick={() => pick(setNewImage, 'Group Photo')}
                onClear={newImage ? () => setNewImage(null) : undefined}
                label="Add a group photo"
              />

              <Text style={[styles.fieldLabel, { color: c.grey, paddingHorizontal: PANE_GUTTER }]}>
                Banner
              </Text>
              <ImageSlot
                uri={newBanner?.uri ?? existingBanner}
                onPick={() => pick(setNewBanner, 'Banner')}
                onClear={newBanner ? () => setNewBanner(null) : undefined}
                label="Add a banner"
                tall
              />
            </View>
          )}

          {/* One save for the name and both images — they go up as one
              request, and separate buttons would imply they don't. */}
          {isAdmin && (
            <View style={[styles.saveWrap, { borderBottomColor: c.borderDark }]}>
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  { backgroundColor: c.primaryAlt },
                  (!dirty || isSaving) && styles.saveBtnDisabled,
                ]}
                onPress={submit}
                disabled={!dirty || isSaving}
                activeOpacity={0.85}
              >
                {isSaving
                  ? <ActivityIndicator color={COLOR_WHITE} size="small" />
                  : <Text style={styles.saveText}>Save Changes</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* ── Pending requests ───────────────────────────────────── */}
          {pending.length > 0 && (
            <View style={[styles.section, { borderBottomColor: c.borderDark }]}>
              <Text style={[styles.sectionTitle, { backgroundColor: c.secondary, color: c.grey }]}>
                Pending Requests ({pending.length})
              </Text>
              {/* The same rows the group home's panel uses: a profile to look
                  at and an answer to give. This was a list of names with
                  neither — somewhere you could see that people were waiting
                  and do nothing about it. */}
              <JoinRequestsList groupId={groupId} pending={pending} onOpenUser={onOpenUser} />
            </View>
          )}

          {/* ── Membership — what you do about your own place in the group.
              Only when the host supplies them; the section screen's sheet
              leaves them to its own chrome. ─────────────────────────── */}
          {(onMessageAdmin || onLeave) && (
            <View style={[styles.section, { borderBottomColor: c.borderDark }]}>
              <Text style={[styles.sectionTitle, { backgroundColor: c.secondary, color: c.grey }]}>Membership</Text>
              {onMessageAdmin && (
                <TouchableOpacity
                  style={[styles.actionRow, { borderTopColor: c.borderDark }]}
                  onPress={onMessageAdmin}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                >
                  <MessageCircle size={17} color={c.fg} />
                  <Text style={[styles.actionText, { color: c.fg }]}>Message admin</Text>
                  <ChevronRight size={16} color={c.grey} />
                </TouchableOpacity>
              )}
              {onLeave && (
                <TouchableOpacity
                  style={[styles.actionRow, { borderTopColor: c.borderDark }]}
                  onPress={onLeave}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                >
                  <LogOut size={17} color={colors.red} />
                  <Text style={[styles.actionText, { color: colors.red }]}>Leave group</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* ── Danger zone ─────────────────────────────────────────
              Leaving is above, in its own section, not here: it's a normal
              thing a member does, and putting it beside a permanent delete
              invites the wrong tap. This section is for the one action that
              can't be taken back. */}
          {isAdmin && (
            <View style={[styles.section, { borderBottomColor: c.borderDark }]}>
              <Text style={[styles.sectionTitle, { backgroundColor: c.secondary, color: c.grey }]}>Danger Zone</Text>
              <View style={[styles.dangerBlock, { borderTopColor: c.borderDark }]}>
                <Text style={[styles.dangerHeading, { color: colors.red }]}>Delete this group</Text>
                <Text style={[styles.dangerBody, { color: c.grey }]}>
                  Permanently removes the group, its members, its discussions, news and
                  resources, and any post made only to this group. Cars, events
                  and rallies are kept — they just stop being linked here.
                </Text>

                <Text style={[styles.dangerBody, { color: c.grey, marginTop: 12 }]}>
                  Type <Text style={{ color: c.fg, fontWeight: '700' }}>{group?.title}</Text> to confirm.
                </Text>
                <View style={styles.confirmField}>
                  <TextField
                    value={deleteConfirm}
                    onChange={setDeleteConfirm}
                    placeholder={group?.title}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <TouchableOpacity
                  style={[
                    styles.deleteBtn,
                    (deleteConfirm !== group?.title || isDeleting) && styles.saveBtnDisabled,
                  ]}
                  onPress={handleDelete}
                  disabled={deleteConfirm !== group?.title || isDeleting}
                  activeOpacity={0.85}
                >
                  {isDeleting
                    ? <ActivityIndicator color={COLOR_WHITE} size="small" />
                    : <Text style={styles.deleteText}>Delete Group Permanently</Text>}
                </TouchableOpacity>
              </View>
            </View>
          )}
    </>
  );
}

const styles = StyleSheet.create({
  nextField: { marginTop: 14 },
  confirmField: { marginTop: 8 },
  scroll:      { paddingBottom: 40 },
  section:     { borderBottomWidth: StyleSheet.hairlineWidth },
  sectionTitle:{ paddingHorizontal: PANE_GUTTER, paddingVertical: 8, fontSize: 12, fontFamily: FONT_INTER.extrabold, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow:     { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: PANE_GUTTER, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  infoLabel:   { fontSize: 14 },
  infoValue:   { fontSize: 14, fontFamily: FONT_INTER.semibold },

  editBlock:   { paddingHorizontal: PANE_GUTTER, paddingTop: 12, paddingBottom: 14 },
  fieldLabel:  { fontSize: 12, fontFamily: FONT_INTER.bold, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },

  imageSlot:   { paddingHorizontal: PANE_GUTTER, paddingBottom: 14, position: 'relative' },
  imagePreview:{ width: '100%', height: 150, borderRadius: 10, backgroundColor: COLOR_BLACK },
  bannerPreview: { height: 110 },
  imageChange: {
    position: 'absolute', bottom: 24, right: 26,
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.65)',
  },
  imageChangeText: { fontSize: 12, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },
  imageClear: {
    position: 'absolute', top: 8, right: 26,
    width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },

  saveWrap:    { paddingHorizontal: PANE_GUTTER, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  saveBtn:     { paddingVertical: 12, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveText:    { fontSize: 15, fontFamily: FONT_INTER.extrabold, color: COLOR_WHITE },

  actionRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: PANE_GUTTER, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth },
  actionText:  { flex: 1, fontSize: 14, fontFamily: FONT_INTER.semibold },

  dangerBlock:   { paddingHorizontal: PANE_GUTTER, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  dangerHeading: { fontSize: 15, fontFamily: FONT_INTER.bold, marginBottom: 6 },
  dangerBody:    { fontSize: 13, lineHeight: 19 },
  deleteBtn: {
    marginTop: 14, paddingVertical: 12, borderRadius: COMMON_RADIUS,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.red,
  },
  deleteText:  { fontSize: 15, fontFamily: FONT_INTER.extrabold, color: COLOR_WHITE },
});
