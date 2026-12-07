import type { Person } from 'gandini';
import { imageUrl } from './image';

/** A member, as gandini draws them: username and photo, never a name. */
export function toPerson(user: any): Person | null {
  if (!user) return null;
  const photo = user.gallery?.[0]?.filename ?? user.profilePicture;
  return {
    username: user.username,
    avatarUri: imageUrl(photo, 'thumb'),
    user_id: user.user_id,
    avatarColor: user.avatarColor,
    pro: user.accountType === 'pro' || user.accountType === 'admin',
  };
}
