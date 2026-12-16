import React, { useState } from 'react';
import { Alert, ScrollView, View, StyleSheet, TouchableOpacity } from 'react-native';
import { BuildSheetForm, BuildSheetView, BuildSheetRow, SearchBar, PaneScroll, usePalette } from 'gandini';
import { Pencil, Share2, Trash2 } from 'lucide-react-native';
import SharedModal, { PANE_GRABBER_H } from '../components/ui/SharedModal';
import ActionSheet from '../components/ui/ActionSheet';
import Spinner from '../components/ui/Spinner';
import { Text } from '../theme/Text';
import { FONT_INTER } from '../constants/fonts';
import { useAppSelector } from '../store/store';
import { useGetUserGroupsQuery, useSearchUsersQuery } from '../api/apiService';
import { activeGroups } from '../components/groups/MyGroupsSheet';
import { carHeroUrl, firstGalleryUrl } from '../utils/image';
import { toPerson } from '../utils/person';
import {
  useGetCarBuildSheetQuery, useCreateBuildSheetMutation, useUpdateBuildSheetMutation,
  useDeleteBuildSheetMutation, useShareBuildSheetMutation, useEmailBuildSheetMutation,
  type BuildSheet, type BuildSheetWrite,
} from './api';

/** The car a sheet is for, as the flows need it. */
export interface SheetCar { carId: string; carName: string; carPhoto?: string | null }

/** A car's name for a heading: its title, or year make model. */
export const carNameOf = (car?: { title?: string | null; year?: any; make?: string | null; model?: string | null } | null) =>
  car?.title || [car?.year, car?.make, car?.model].filter(Boolean).join(' ') || 'Car';

/**
 * Everything you do with a build sheet, from wherever you are — the menu's Build
 * Sheets pane, a car's page, a group's Build Sheets tab: read it (a pane,
 * with Email PDF), make or change it (the form, in a pane), share it (to a
 * group you're in, or a member) and delete it. Returns the calls, and the
 * panes to render once in the caller.
 */
export function useBuildSheetFlows() {
  const [viewing, setViewing] = useState<SheetCar | null>(null);
  const [editing, setEditing] = useState<(SheetCar & { sheet?: BuildSheet | null }) | null>(null);
  const [sharing, setSharing] = useState<BuildSheet | null>(null);
  const [menu, setMenu] = useState<(SheetCar & { sheet: BuildSheet }) | null>(null);
  const [deleteSheet] = useDeleteBuildSheetMutation();

  const remove = (sheet: BuildSheet, then?: () => void) => Alert.alert(
    'Delete build sheet?',
    'It will be gone for you, your co-owner and anyone it was shared with.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => deleteSheet({ internal_id: sheet.internal_id, car_id: sheet.car_id }).unwrap()
          .then(() => then?.())
          .catch(() => Alert.alert('Could not delete the build sheet', 'Please try again.')),
      },
    ],
  );

  const panes = (
    <>
      <BuildSheetPane
        car={viewing}
        onClose={() => setViewing(null)}
        onEdit={(sheet) => { const c = viewing!; setViewing(null); setEditing({ ...c, sheet }); }}
        onShare={(sheet) => setSharing(sheet)}
        onDelete={(sheet) => remove(sheet, () => setViewing(null))}
      />
      <BuildSheetEditor car={editing} onClose={() => setEditing(null)} onDelete={(sheet) => remove(sheet, () => setEditing(null))} />
      <ShareBuildSheet sheet={sharing} onClose={() => setSharing(null)} />
      {/* A sheet's ⋯ — the Build Sheets pane's rows. */}
      <ActionSheet
        visible={!!menu}
        onClose={() => setMenu(null)}
        title={menu?.carName}
        showCancel={false}
        options={menu ? [
          { label: 'Edit Build Sheet', Icon: Pencil, onPress: () => setEditing({ ...menu, sheet: menu.sheet }) },
          { label: 'Share', Icon: Share2, onPress: () => setSharing(menu.sheet) },
          { label: 'Delete Build Sheet', Icon: Trash2, destructive: true, onPress: () => remove(menu.sheet) },
        ] : []}
      />
    </>
  );

  return {
    /** Read a car's sheet. */
    view: (car: SheetCar) => setViewing(car),
    /** Make a car's sheet, or change the one it has. */
    edit: (car: SheetCar, sheet?: BuildSheet | null) => setEditing({ ...car, sheet }),
    share: (sheet: BuildSheet) => setSharing(sheet),
    /** A sheet's options — edit, share, delete. */
    options: (car: SheetCar, sheet: BuildSheet) => setMenu({ ...car, sheet }),
    panes,
  };
}

/**
 * A car's build sheet, to read, in a pane: gandini's BuildSheetView, with
 * Email PDF for anyone and, for the car's owner or co-owner, Edit, Share
 * and Delete.
 */
function BuildSheetPane({ car, onClose, onEdit, onShare, onDelete }: {
  car: SheetCar | null;
  onClose: () => void;
  onEdit: (sheet: BuildSheet) => void;
  onShare: (sheet: BuildSheet) => void;
  onDelete: (sheet: BuildSheet) => void;
}) {
  const { data, isLoading } = useGetCarBuildSheetQuery(car?.carId ?? '', { skip: !car });
  const [email, { isLoading: emailing }] = useEmailBuildSheetMutation();
  const sheet = data?.entry ?? null;
  const sendPdf = () => sheet && email({ internal_id: sheet.internal_id }).unwrap()
    .then((r) => Alert.alert('On its way', `The PDF is going to ${r.email}.`))
    .catch((e) => Alert.alert('Could not email the PDF', e?.status === 503 ? 'Email is switched off right now.' : 'Please try again.'));
  return (
    <SharedModal visible={!!car} onClose={onClose} hideHeader heightRatio={0.92}>
      <PaneScroll gap="md" padX="lg" padTop={PANE_GRABBER_H + 8}>
        {isLoading ? <Spinner /> : sheet ? (
          <BuildSheetView
            sheet={sheet}
            carName={sheet.car?.name ?? car?.carName ?? 'Car'}
            carPhoto={carHeroUrl(sheet.car as any, 'thumb') ?? car?.carPhoto}
            owner={toPerson(sheet.owner)}
            onEmail={sendPdf}
            emailing={emailing}
            onEdit={sheet.can_edit ? () => onEdit(sheet) : undefined}
            onShare={sheet.can_edit ? () => onShare(sheet) : undefined}
            onDelete={sheet.can_edit ? () => onDelete(sheet) : undefined}
          />
        ) : (
          <Text style={styles.note}>This car has no build sheet.</Text>
        )}
      </PaneScroll>
    </SharedModal>
  );
}

/** Making or changing a car's build sheet: gandini's BuildSheetForm, in a pane. */
function BuildSheetEditor({ car, onClose, onDelete }: {
  car: (SheetCar & { sheet?: BuildSheet | null }) | null;
  onClose: () => void;
  onDelete: (sheet: BuildSheet) => void;
}) {
  const [create, { isLoading: creating }] = useCreateBuildSheetMutation();
  const [update, { isLoading: updating }] = useUpdateBuildSheetMutation();
  const sheet = car?.sheet ?? null;
  const save = (v: BuildSheetWrite) => {
    if (!car) return;
    const done = sheet
      ? update({ internal_id: sheet.internal_id, car_id: car.carId, ...v }).unwrap()
      : create({ car_id: car.carId, ...v }).unwrap();
    done.then(onClose).catch((e) => Alert.alert(
      'Could not save the build sheet',
      e?.status === 409 ? 'This car already has one.' : e?.status === 403 ? 'Only the car\'s owner or co-owner, with Pro, can do that.' : 'Please try again.',
    ));
  };
  return (
    <SharedModal visible={!!car} onClose={onClose} hideHeader heightRatio={0.94} keyboardInert>
      {/* Taps go to the form's buttons with the keyboard up. */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: PANE_GRABBER_H, paddingBottom: 60 }}>
        <BuildSheetForm
          visible={!!car}
          carName={car?.carName}
          initial={sheet}
          saving={creating || updating}
          onSave={save}
          onCancel={onClose}
          onDelete={sheet ? () => onDelete(sheet) : undefined}
        />
      </ScrollView>
    </SharedModal>
  );
}

/**
 * Sharing a sheet: to a group you're in (it joins the group's Build Sheets
 * tab; again takes it back), or to a member, found by name, who's told.
 */
function ShareBuildSheet({ sheet, onClose }: { sheet: BuildSheet | null; onClose: () => void }) {
  const p = usePalette();
  const me = useAppSelector((s) => s.auth.userInfo);
  const { data: groupsData } = useGetUserGroupsQuery(me?.user_id ?? '', { skip: !sheet || !me?.user_id });
  const groups = activeGroups(groupsData);
  const [q, setQ] = useState('');
  const { data: found, isFetching } = useSearchUsersQuery(q.trim(), { skip: !sheet || q.trim().length < 2 });
  const members = (found?.entries ?? []).filter((u: any) => u.user_id !== me?.user_id);
  const [share] = useShareBuildSheetMutation();
  // The server's answer, so the group rows show what's shared now.
  const [current, setCurrent] = useState<BuildSheet | null>(null);
  const live = current?.internal_id === sheet?.internal_id ? current : sheet;

  const toGroup = (groupId: string, title: string, on: boolean) => live && share({ internal_id: live.internal_id, group_id: groupId, unshare: on }).unwrap()
    .then((r) => setCurrent(r.entry))
    .catch(() => Alert.alert(`Could not ${on ? 'unshare from' : 'share to'} ${title}`, 'Please try again.'));
  const toMember = (userId: string, username: string) => live && share({ internal_id: live.internal_id, user_id: userId }).unwrap()
    .then((r) => { setCurrent(r.entry); Alert.alert('Shared', `@${username} can see it now.`); })
    .catch(() => Alert.alert(`Could not share with @${username}`, 'Please try again.'));

  return (
    <SharedModal visible={!!sheet} onClose={() => { setQ(''); onClose(); }} title="Share build sheet" heightRatio={0.85}>
      <PaneScroll gap="md" padX="lg">
        <Text style={[styles.heading, { color: p.ink }]}>To a group</Text>
        {groups.length === 0 ? (
          <Text style={[styles.note, { color: p.muted }]}>Join a group to share it there.</Text>
        ) : groups.map((g) => {
          const on = !!live?.shared_groups?.includes(g.internal_id);
          return (
            <BuildSheetRow
              key={g.internal_id}
              carName={g.title ?? 'Group'}
              carPhoto={firstGalleryUrl(g.gallery, 'thumb') ?? firstGalleryUrl(g.banners, 'thumb')}
              sub={on ? 'Shared' : null}
              end={(
                <TouchableOpacity onPress={() => toGroup(g.internal_id, g.title ?? 'the group', on)} style={[styles.pill, { borderColor: p.edge }]} accessibilityRole="button">
                  <Text style={[styles.pillText, { color: p.ink }]}>{on ? 'Unshare' : 'Share'}</Text>
                </TouchableOpacity>
              )}
            />
          );
        })}

        <Text style={[styles.heading, { color: p.ink }]}>With a member</Text>
        <SearchBar value={q} onChange={setQ} placeholder="Find a member" />
        {isFetching ? <Spinner /> : members.map((u: any) => {
          const on = !!live?.shared_users?.includes(u.user_id);
          return (
            <BuildSheetRow
              key={u.user_id}
              carName={`@${u.username}`}
              carPhoto={firstGalleryUrl(u.gallery, 'thumb') ?? u.profilePicture}
              sub={on ? 'Shared' : null}
              end={on ? null : (
                <TouchableOpacity onPress={() => toMember(u.user_id, u.username)} style={[styles.pill, { borderColor: p.edge }]} accessibilityRole="button">
                  <Text style={[styles.pillText, { color: p.ink }]}>Share</Text>
                </TouchableOpacity>
              )}
            />
          );
        })}
        <View style={{ height: 40 }} />
      </PaneScroll>
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  heading:  { fontSize: 17, fontFamily: FONT_INTER.bold, marginTop: 4 },
  note:     { fontSize: 14, fontFamily: FONT_INTER.medium },
  pill:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  pillText: { fontSize: 13, fontFamily: FONT_INTER.bold },
});
