import React, { useCallback } from 'react';
import { PhotoCard } from 'gandini';
import { imageUrl } from '../../utils/image';
import { appConfig } from '../../constants/appConfig';
import { postMediaList } from '../../utils/postMedia';
import { stripHtml } from '../../utils/text';
import { toPerson } from '../../utils/person';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { Post } from '../../types/api';

/** The post's first photo, small (a tile is half the screen wide) — or a video's still. */
export function spotPhotoUri(post: Post): { uri: string | null; original: string | null } {
  const firstImage = (Array.isArray(post.gallery) ? post.gallery : [])
    .slice()
    .sort((a, b) => (Number(a?.index) || 0) - (Number(b?.index) || 0))
    .find((g) => g?.filename && !g.video_id && g.type !== 'video');
  const file = firstImage?.filename ?? null;
  if (file) return { uri: imageUrl(file, 'small'), original: `${appConfig().S3_BASE_URL}/${file}` };
  const lead = postMediaList(post)[0];
  return { uri: lead?.kind === 'video' ? lead.poster : null, original: null };
}

/**
 * A spotted car in Car Spotting's grid: gandini's PhotoCard with the post's
 * lead photo at its own shape (`ratio`, read by the grid before it's laid
 * out), whose spot it is as their photo on the corner (no name: it's on the
 * post), and the caption on the fade. Two fingers pinch the photo bigger. A
 * tap opens the whole post (PostSummaryModal): every photo, the author, the
 * likes and comments, and the rest of the action rail.
 */
function SpotTile({ post, ratio, onOpen }: {
  post: Post;
  /** Width ÷ height to draw it at. */
  ratio: number;
  onOpen: (post: Post, origin: SummaryOrigin | null) => void;
}) {
  const { uri, original } = spotPhotoUri(post);
  const caption = post.title || stripHtml(post.body) || 'Spotted';
  const onPress = useCallback((origin: SummaryOrigin | null) => onOpen(post, origin), [onOpen, post]);

  return (
    <PhotoCard
      car
      ratio={ratio}
      title={caption}
      photoUri={uri}
      // The original, if the CDN's resize fails.
      photoAlts={original ? [original] : undefined}
      owner={toPerson(post.user)}
      ownerAvatarOnly
      zoom
      onPress={onPress}
      label={caption}
    />
  );
}

export default React.memo(SpotTile);
