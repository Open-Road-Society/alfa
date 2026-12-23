import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { ExternalLink } from 'lucide-react-native';
import { Avatar, shortTimeAgo } from 'gandini';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { useColors } from '../../hooks/useColors';
import { toPerson } from '../../utils/person';
import { imageUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import { stripMentionTokens } from '../../utils/mentions';
import { notificationTarget, type NavTarget } from '../../utils/notificationTarget';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/** Why it was reported, in words — horacio's Report.reason. */
const REASON_LABEL: Record<string, string> = {
  inappropriate: 'Inappropriate', ai_generated: 'AI generated', off_topic: 'Off-topic', blocked: 'Blocked them',
};

const KIND: Record<string, string> = { post: 'post', garagecar: 'car', comment: 'comment', user: 'member' };
export const flaggedKind = (item: any): string => KIND[item?._content_type] ?? 'content';

/** A body as plain words: tags and mention tokens out. */
const plain = (body?: string | null) => stripMentionTokens(stripHtml(body ?? '')).trim();

/** What a comment was left on, in a line: `On the post “Sunday drive” by matt`. Null for anything else. */
export function flaggedContextLine(item: any): string | null {
  const on = item?._context;
  if (!on) return null;
  const name = on.title || plain(on.body).slice(0, 80);
  return `On the ${on.label}${name ? ` “${name}”` : ''}${on.user?.username ? ` by ${on.user.username}` : ''}`;
}

/** Who reported it, in a line. Null when we don't know — it was reported before names were kept. */
export function flaggedReporterLine(item: any): string | null {
  const reports: any[] = item?._reports ?? [];
  if (!reports.length) return null;
  const names = reports.map((r) => (r.user?.username ? `@${r.user.username}` : 'a former member'));
  return `Reported by ${names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ')}`;
}

/** The screen it's looked at on: its own, or for a comment the one it's on. */
function targetOf(item: any): NavTarget | null {
  if (item._content_type === 'comment') {
    const on = item._context;
    return on ? notificationTarget({ content_type: on.content_type, content_id: on.content_id, metadata: on.metadata }) : null;
  }
  return notificationTarget({ content_type: item._content_type, content_id: item.internal_id });
}

/**
 * One reported thing, looked at without leaving the queue: who reported it
 * and why, the whole of what was reported, and for a comment what it was left
 * on. Reported content is hidden everywhere else — a flagged comment isn't in
 * its own thread — so the words are shown here, not only linked to.
 *
 * Drawn in the queue's own sheet, in place of the list, rather than as a
 * second Modal over it: "Open" has to close everything before it navigates,
 * and iOS doesn't take two modals down at once cleanly.
 */
export default function FlaggedReview({ item, onOpen, actions }: {
  item: any;
  /** Go to its screen — the host closes the sheet first. */
  onOpen: (target: NavTarget) => void;
  /** Restore / Remove, the row's own. */
  actions: React.ReactNode;
}) {
  const c = useColors();
  const isUser = item._content_type === 'user';
  const isComment = item._content_type === 'comment';
  const reports: any[] = item._reports ?? [];
  const on = item._context;
  const title = isUser ? null : item.title || (item._content_type === 'garagecar' ? [item.year, item.make, item.model].filter(Boolean).join(' ') : null);
  const body = isUser ? '' : plain(item.body || item.description);
  const photos: string[] = isUser ? [] : [...new Set<string>([item.profile_image, ...(item.gallery ?? []).map((g: any) => g?.filename)].filter(Boolean))];
  const target = targetOf(item);
  const openLabel = isComment ? `Open the ${on?.label ?? 'page'}` : isUser ? 'Open their profile' : `Open the ${flaggedKind(item)}`;

  const face = (user: any, line: string) => (
    <View style={styles.face}>
      <Avatar person={toPerson(user)} size="list" />
      <View style={styles.fill}>
        <Text style={[styles.name, { color: c.fg }]} numberOfLines={1}>{user?.username ? `@${user.username}` : 'Former member'}</Text>
        {line ? <Text style={[styles.meta, { color: c.grey }]}>{line}</Text> : null}
      </View>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={[styles.label, { color: c.grey }]}>Reported by</Text>
      {reports.length ? reports.map((r, i) => (
        <React.Fragment key={r.user?.user_id ?? i}>
          {face(r.user, [REASON_LABEL[r.reason] ?? r.reason, shortTimeAgo(r.created_at)].filter(Boolean).join(' · '))}
        </React.Fragment>
      )) : (
        <Text style={[styles.meta, { color: c.grey }]}>Not recorded — this was reported before names were kept. The report email has it.</Text>
      )}

      <Text style={[styles.label, styles.next, { color: c.grey }]}>{isUser ? 'Member' : `The ${flaggedKind(item)}`}</Text>
      <View style={[styles.box, { backgroundColor: c.card }]}>
        {face(isUser ? item : item.user, !isUser && item.created_at ? shortTimeAgo(item.created_at) : '')}
        {item._reply_to ? (
          <Text style={[styles.quote, { color: c.grey, borderLeftColor: c.border }]} numberOfLines={3}>
            {`Replying to @${item._reply_to.user?.username ?? 'someone'}: ${plain(item._reply_to.body) || '(deleted)'}`}
          </Text>
        ) : null}
        {title ? <Text style={[styles.title, { color: c.fg }]}>{title}</Text> : null}
        {body ? <Text style={[styles.body, { color: c.fg }]} selectable>{body}</Text> : null}
        {photos.map((f) => (
          <Image key={f} source={{ uri: imageUrl(f, 'medium') ?? '' }} style={styles.photo} contentFit="cover" />
        ))}
        {!isUser && !title && !body && !photos.length ? <Text style={[styles.meta, { color: c.grey }]}>No words or photos.</Text> : null}
      </View>

      {isComment ? (
        <>
          <Text style={[styles.label, styles.next, { color: c.grey }]}>Left on</Text>
          {on ? (
            <View style={styles.face}>
              {on.image ? <Image source={{ uri: imageUrl(on.image, 'thumb') ?? '' }} style={styles.thumb} contentFit="cover" /> : null}
              <View style={styles.fill}>
                <Text style={[styles.name, { color: c.fg }]} numberOfLines={3}>{flaggedContextLine(item)}</Text>
                {on.deleted ? <Text style={[styles.meta, { color: c.grey }]}>Since deleted</Text> : null}
              </View>
            </View>
          ) : <Text style={[styles.meta, { color: c.grey }]}>What it was on is gone.</Text>}
        </>
      ) : null}

      {target ? (
        <TouchableOpacity
          style={[styles.open, { borderColor: c.border }]}
          onPress={() => onOpen(target)}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <ExternalLink size={15} color={c.fg} />
          <Text style={[styles.name, { color: c.fg }]}>{openLabel}</Text>
        </TouchableOpacity>
      ) : null}
      {actions}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill:   { flex: 1, minWidth: 0 },
  scroll: { padding: 16, paddingBottom: 40, gap: 10 },
  label:  { fontSize: 12, fontFamily: FONT_INTER.bold },
  next:   { marginTop: 14 },
  face:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name:   { fontSize: 14, fontFamily: FONT_INTER.semibold },
  meta:   { fontSize: 13, lineHeight: 18 },
  box:    { borderRadius: COMMON_RADIUS, padding: 12, gap: 10 },
  quote:  { fontSize: 13, lineHeight: 18, fontStyle: 'italic', borderLeftWidth: 2, paddingLeft: 8 },
  title:  { fontSize: 16, fontFamily: FONT_INTER.bold },
  body:   { fontSize: 15, lineHeight: 21 },
  photo:  { width: '100%', aspectRatio: 4 / 3, borderRadius: COMMON_RADIUS },
  thumb:  { width: 56, height: 56, borderRadius: 8 },
  open: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 44, borderRadius: COMMON_RADIUS, borderWidth: 1, marginTop: 14,
  },
});
