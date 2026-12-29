import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { formatDistanceToNow } from 'date-fns';
import Avatar from '../ui/Avatar';
import ImageLightbox from '../ui/ImageLightbox';
import { usePalette } from 'gandini';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import type { GalleryItem, User } from '../../types/api';
import { COMMON_RADIUS, COLOR_BLACK } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * One message in a conversation — a direct message or a marketplace one.
 *
 * The two threads had grown the same bubble separately, and when photos came
 * to direct messages the marketplace's bubble already knew how to draw one.
 * This is that bubble, shared, so a picture looks the same whichever inbox it
 * was sent from.
 *
 * The photo sits above the words in its own rounded block rather than inside
 * the bubble: "is this the wheel you mean?" is usually a picture with a line
 * under it, and a picture boxed in a chat bubble's padding reads as an
 * attachment to something. Several photos tile smaller, so four don't stack
 * into a column taller than the screen.
 */
/** Their photo beside their messages — big enough to tell who's who. */
const THEM_FACE = 40;

/** A web address in a message: with or without the scheme, up to the next space. */
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)\]'"])/gi;

/**
 * The message's words, its links blue, underlined and tappable — opening in
 * the browser ("www." gets its https://). Everything else as typed.
 */
function Linked({ text, linkStyle }: { text: string; linkStyle: object }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? (
        <Text
          key={i}
          style={linkStyle}
          onPress={() => Linking.openURL(/^https?:/i.test(part) ? part : `https://${part}`).catch(() => {})}
          accessibilityRole="link"
        >
          {part}
        </Text>
      ) : part))}
    </>
  );
}

function ThreadBubble({ body, gallery, createdAt, isMe, sender, showTime }: {
  body?: string;
  gallery?: GalleryItem[] | null;
  createdAt?: string;
  isMe: boolean;
  /** Who wrote it — drawn beside their bubbles, never beside your own. */
  sender?: User;
  /** Only the newest message from each side is stamped — see the threads' `stampedIds`. */
  showTime: boolean;
}) {
  const c = useColors();
  const p = usePalette();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const photos = (gallery ?? [])
    .map((g) => imageUrl(g.filename))
    .filter((u): u is string => !!u);
  const timeAgo = createdAt ? formatDistanceToNow(new Date(createdAt), { addSuffix: true }) : '';
  const side = isMe ? styles.sideMe : styles.sideThem;

  return (
    <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
      {!isMe && <Avatar user={sender} size={THEM_FACE} edge={false} />}
      <View style={styles.bubbleBody}>
        {photos.length > 0 && (
          <View style={[styles.photoGrid, side]}>
            {photos.map((uri, i) => (
              <TouchableOpacity
                key={`${uri}_${i}`}
                onPress={() => setLightboxIndex(i)}
                activeOpacity={0.85}
                accessibilityRole="imagebutton"
                accessibilityLabel="View photo"
              >
                <Image
                  source={{ uri }}
                  style={[styles.photo, photos.length > 1 && styles.photoSmall]}
                  contentFit="cover"
                  transition={150}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
        {!!body && (
          <View style={[
            styles.bubbleContent,
            isMe
              ? styles.bubbleContentMe
              : { backgroundColor: c.card, alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
          ]}>
            <Text selectable style={[styles.bubbleText, { color: c.fg }, isMe && styles.bubbleTextMe]}>
              <Linked text={body} linkStyle={isMe || p.name === 'light' ? styles.linkMe : styles.linkThem} />
            </Text>
          </View>
        )}
        {showTime && timeAgo ? (
          <Text style={[styles.bubbleTime, { color: c.grey }, isMe && { textAlign: 'right' }]}>
            {timeAgo}
          </Text>
        ) : null}
      </View>

      <ImageLightbox
        images={photos}
        initialIndex={lightboxIndex ?? 0}
        visible={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />
    </View>
  );
}

/** Your bubble's fill. */
const ME_BUBBLE = '#A9DDF3';

const styles = StyleSheet.create({
  bubble:     { flexDirection: 'row', marginBottom: 12, gap: 8 },
  bubbleMe:   { flexDirection: 'row-reverse' },
  bubbleThem: {},
  bubbleBody: { flex: 1 },
  sideMe:     { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  sideThem:   { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  bubbleContent: {
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '85%',
  },
  // A light blue under black lettering — the bright blue with white was hard to read.
  bubbleContentMe: { backgroundColor: ME_BUBBLE, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleText:      { fontSize: 15, lineHeight: 21 },
  bubbleTextMe:    { color: COLOR_BLACK },
  // Links: a deep blue on your light bubble (and on theirs on the light theme's
  // white card), the bright blue on theirs on dark.
  linkMe:          { color: '#0A5A86', textDecorationLine: 'underline' },
  linkThem:        { color: '#5CC8F2', textDecorationLine: 'underline' },
  bubbleTime:      { fontSize: 11, marginTop: 3, paddingHorizontal: 4 },
  photoGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 4, maxWidth: '85%', marginBottom: 4 },
  photo:      { width: 200, height: 200, borderRadius: COMMON_RADIUS },
  // Two to a row once there's more than one.
  photoSmall: { width: 120, height: 120 },
});

/** Memoised: the reply is typed in the screen above, and every letter redrew every message. */
export default React.memo(ThreadBubble);
