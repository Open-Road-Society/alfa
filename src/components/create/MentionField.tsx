import React, { useRef, useState } from 'react';
import { TextField, Dropdown } from 'gandini';
import { useSearchUsersQuery } from '../../api/apiService';
import { toPerson } from '../../utils/person';

/** How many members the list offers. */
const MAX_USERS = 4;

/**
 * The post forms' words field — gandini's TextField, a paragraph, with an @
 * opening a list of members over it (gandini's Dropdown). Picking one writes
 * their @username and tells `onMentionUser`, so the post tags them too.
 * Members only: a post tags its cars in the tag picker. murray's MentionField
 * is the same.
 */
export default function MentionField({ value, onChange, placeholder, onMentionUser }: {
  value: string;
  onChange: (text: string, mentionedUserIds: string[]) => void;
  placeholder?: string;
  onMentionUser?: (user: any) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const mentioned = useRef(new Set<string>());
  const { data } = useSearchUsersQuery(query ?? '', { skip: !query });
  const users: any[] = query ? (data?.entries ?? []) : [];

  const change = (text: string) => {
    // The last word an @mention: look them up.
    const match = text.match(/@(\w*)$/);
    setQuery(match ? match[1] : null);
    onChange(text, Array.from(mentioned.current));
  };

  const pick = (user: any) => {
    mentioned.current.add(user.user_id);
    setQuery(null);
    onChange(value.replace(/@(\w*)$/, `@${user.username} `), Array.from(mentioned.current));
    onMentionUser?.(user);
  };

  const rows = users.slice(0, MAX_USERS).map((u) => ({
    key: u.user_id,
    item: { id: u.user_id, label: u.username, person: toPerson(u) },
    onPress: () => pick(u),
  }));

  return (
    <TextField
      multiline
      minLines={4}
      maxLines={10}
      value={value}
      onChange={change}
      placeholder={placeholder}
      dropdown={rows.length ? <Dropdown rows={rows} /> : null}
    />
  );
}
