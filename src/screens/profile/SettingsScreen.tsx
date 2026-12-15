import React, { useState, useEffect, useRef } from 'react';
import { useLayout } from 'gandini';
import { Lanes } from '../../components/ui/Lanes';
import Reanimated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import {
  View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { Text } from '../../theme/Text';
import FormScrollView from '../../keyboard/FormScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { uploadFile } from '../../utils/upload';
import { Image } from '../../components/ui/AppImage';
import {
  Plus, Trash2, ChevronLeft, ChevronRight, Image as ImageIcon, UserRound, Link as LinkIcon,
  AtSign, Mail, Lock, ShieldCheck, LogOut, Share2,
} from 'lucide-react-native';
import {
  useGetLoggedInUserQuery,
  useUpdateUserSettingMutation,
  useUpdateUserSettingImageMutation,
  useCheckUsernameMutation,
  useCheckEmailMutation,
  useDeleteAccountMutation,
} from '../../api/apiService';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { setContentFilter } from '../../store/moderationSlice';
import { logout } from '../../store/authSlice';
import Avatar from '../../components/ui/Avatar';
import Spinner from '../../components/ui/Spinner';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import { validateUsername } from '../../utils/username';
import type { ProfileLink, ProfileSocials } from '../../types/api';
import { SOCIALS, socialLinks } from '../../utils/socials';
import SocialIcon from '../../components/members/SocialIcon';
import { ss } from '../../styles/shared';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { TextField, Switch } from 'gandini';
import ThemeSetting from '../../components/profile/ThemeSetting';

type SectionKey = 'photos' | 'profile' | 'socials' | 'links' | 'username' | 'email' | 'password';
type LucideIcon = React.ComponentType<{ size?: number; color?: string }>;

/** A settings field: gandini's, with the room under it these cards give every field. */
function Field(props: React.ComponentProps<typeof TextField>) {
  return (
    <View style={styles.fieldWrap}>
      <TextField autoCorrect={false} {...props} />
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const dispatch = useAppDispatch();
  const contentFilterEnabled = useAppSelector((s) => (s as any).moderation?.contentFilterEnabled ?? false);

  const { data: user, isLoading } = useGetLoggedInUserQuery();
  /** The section opened from the list; null is the list itself. */
  const [section, setSection] = useState<SectionKey | null>(null);
  const { isPhone, landscape } = useLayout();
  const sectionCols = isPhone ? 1 : landscape ? 3 : 2;
  // The list slides back in only on the way back, not when the panel opens.
  const opened = useRef(false);
  const [updateSetting] = useUpdateUserSettingMutation();
  const [updateImage, { isLoading: uploadingImage }] = useUpdateUserSettingImageMutation();
  const [checkUsername] = useCheckUsernameMutation();
  const [checkEmail] = useCheckEmailMutation();
  const [deleteAccount] = useDeleteAccountMutation();

  // Profile
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');
  /**
   * The links repeater. Held as a whole list because that's how it's saved —
   * the server rewrites the array on every write rather than patching rows.
   */
  const [links, setLinks] = useState<ProfileLink[]>([]);
  const [savingLinks, setSavingLinks] = useState(false);
  /** Social handles and website — one field each, saved together. */
  const [socials, setSocials] = useState<ProfileSocials>({});
  const [savingSocials, setSavingSocials] = useState(false);
  /**
   * The member's zip — private, and the one location they actually type.
   * Everything public comes from it: "Bothell, WA" on the profile, the region
   * every filter sorts by, the map tile, and the point "near me" measures from.
   */
  const [zip, setZip] = useState('');
  const [cityState, setCityState] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Username
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  // Email
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  /** Return in the new password moves to this one. */
  const confirmPasswordRef = useRef<any>(null);
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);


  useEffect(() => {
    if (user) {
      setFirstName(user.firstName ?? '');
      setLastName(user.lastName ?? '');
      setBio(user.bio ?? '');
      setLinks(user.links ?? []);
      setSocials(user.socials ?? {});
      setCityState(user.cityState ?? '');
      setZip(user.zip != null ? String(user.zip).padStart(5, '0') : '');
      setUsername(user.username ?? '');
      setEmail(user.email ?? '');
    }
  }, [user]);

  const userid = user?.user_id;

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateSetting({ type: 'name', userid, firstName, lastName }).unwrap();
      await updateSetting({ type: 'bio', userid, bio }).unwrap();

      // Only when it changed: the server re-geocodes and re-renders the map
      // tile, both of which are billed per call.
      const current = user?.zip != null ? String(user.zip).padStart(5, '0') : '';
      if (zip.trim() && zip.trim() !== current) {
        const saved: any = await updateSetting({ type: 'zip', zip: zip.trim() }).unwrap();
        if (saved?.cityState) setCityState(saved.cityState);
      }

      Alert.alert('Saved', 'Profile updated.');
    } catch (err: any) {
      // A zip the server couldn't find comes back worded — "check the number"
      // is more use than "failed to save".
      const message = err?.data?.error;
      Alert.alert('Error', message || 'Failed to save profile.');
      return;
    } finally {
      setSavingProfile(false);
    }
  };

  const setLinkField = (index: number, key: keyof ProfileLink) => (value: string) =>
    setLinks((prev) => prev.map((link, i) => (i === index ? { ...link, [key]: value } : link)));

  const addLink = () => setLinks((prev) => [...prev, { title: '', url: '' }]);
  const removeLink = (index: number) => setLinks((prev) => prev.filter((_, i) => i !== index));

  const handleSaveLinks = async () => {
    setSavingLinks(true);
    try {
      // Empty rows are dropped here as well as on the server, so what comes
      // back and what's on screen agree without a refetch race.
      const cleaned = links.filter((link) => link.url.trim());
      const res: any = await updateSetting({ type: 'links', links: cleaned }).unwrap();
      // The server normalises URLs (adds https://, drops anything unusable), so
      // the stored list is what goes back into the form.
      if (Array.isArray(res?.links)) setLinks(res.links);
      Alert.alert('Saved', 'Your links have been updated.');
    } catch {
      Alert.alert('Error', 'Failed to update links.');
    } finally {
      setSavingLinks(false);
    }
  };

  const handleSaveSocials = async () => {
    setSavingSocials(true);
    try {
      // All four go up, so a cleared field clears on the server too.
      const body = Object.fromEntries(SOCIALS.map(({ key }) => [key, socials[key]?.trim() ?? '']));
      const res: any = await updateSetting({ type: 'socials', socials: body }).unwrap();
      // The server reduces pasted URLs to handles and blanks anything unusable;
      // say so rather than letting a typed value silently vanish.
      if (res?.socials) {
        const dropped = SOCIALS.filter(({ key }) => body[key] && !res.socials[key]).map((s) => s.label);
        setSocials(res.socials);
        if (dropped.length) {
          Alert.alert('Saved', `Couldn't use what was entered for ${dropped.join(', ')} — check it and try again.`);
          return;
        }
      }
      Alert.alert('Saved', 'Your social links have been updated.');
    } catch {
      Alert.alert('Error', 'Failed to update social links.');
    } finally {
      setSavingSocials(false);
    }
  };

  const handleSaveUsername = async () => {
    setUsernameError('');
    // Same rules as registration — a handle changed here is just as public as
    // one chosen at sign-up.
    const problem = validateUsername(username);
    if (problem) { setUsernameError(problem); return; }
    if (username === user?.username) { Alert.alert('No change', 'That is already your username.'); return; }
    setSavingUsername(true);
    try {
      const { msg } = await checkUsername({ username }).unwrap();
      if (msg === 'true') { setUsernameError('That username is already taken.'); return; }
      await updateSetting({ type: 'username', userid, username }).unwrap();
      Alert.alert('Saved', 'Username updated.');
    } catch {
      Alert.alert('Error', 'Failed to update username.');
    } finally {
      setSavingUsername(false);
    }
  };

  const handleSaveEmail = async () => {
    setEmailError('');
    if (!email.trim()) { setEmailError('Email is required.'); return; }
    if (email === user?.email) { Alert.alert('No change', 'That is already your email.'); return; }
    setSavingEmail(true);
    try {
      const { msg } = await checkEmail({ email }).unwrap();
      if (msg === 'true') { setEmailError('An account with that email already exists.'); return; }
      const res = await updateSetting({ type: 'email', userid, email }).unwrap();
      // The new address needs verifying — the server says so, and that a code went to it.
      Alert.alert('Saved', res.message ?? 'Email updated.');
    } catch (err: any) {
      Alert.alert('Error', err?.data?.error ?? 'Failed to update email.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSavePassword = async () => {
    setPasswordError('');
    if (newPassword.length < 6) { setPasswordError('Password must be at least 6 characters.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('Passwords do not match.'); return; }
    setSavingPassword(true);
    try {
      await updateSetting({ type: 'password', userid, password: newPassword }).unwrap();
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Saved', 'Password updated.');
    } catch {
      Alert.alert('Error', 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };


  const pickAndUpload = async (type: 'gallery' | 'banners', aspect: [number, number]) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect,
      quality: 0.8,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const formData = new FormData();
    formData.append('file', uploadFile(asset.uri));
    formData.append('userid', userid ?? '');
    try {
      await updateImage({ type, formData }).unwrap();
    } catch {
      Alert.alert('Error', 'Failed to upload image.');
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert('Delete Account', 'This permanently deletes your account and all data. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Account', style: 'destructive',
        onPress: async () => { await deleteAccount(); dispatch(logout()); },
      },
    ]);
  };

  if (isLoading) return <Spinner fullScreen />;

  const bannerUri = user?.banners?.[0]?.filename ? imageUrl(user.banners[0].filename) : null;

  const confirmLogout = () => Alert.alert('Log Out', 'Are you sure?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log Out', style: 'destructive', onPress: () => dispatch(logout()) },
  ]);

  const linkCount = (user?.links ?? []).filter((l) => l.url).length;
  const socialsSet = socialLinks(user?.socials).map((s) => s.label);
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ');

  /** Each row's section, opened in place of the list. */
  const SECTIONS: Record<SectionKey, { title: string; Icon: LucideIcon; hint: string; body: () => React.ReactNode }> = {
    photos: {
      title: 'Photos', Icon: ImageIcon, hint: 'Avatar and banner',
      body: () => (
            <View style={[styles.photoRow, { backgroundColor: colors.bgDark }]}>
              <TouchableOpacity style={styles.photoItem} onPress={() => pickAndUpload('gallery', [1, 1])} disabled={uploadingImage}>
                <Avatar user={user} size={64} />
                <Text style={[styles.photoLabel, { color: colors.grey }]}>Avatar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoBanner} onPress={() => pickAndUpload('banners', [3, 1])} disabled={uploadingImage}>
                {bannerUri
                  ? <Image source={{ uri: bannerUri }} style={styles.bannerPreview} contentFit="cover" />
                  : <View style={[styles.bannerPreview, { backgroundColor: colors.primaryAlt }]} />
                }
                <Text style={[styles.photoLabel, { color: colors.grey }]}>Banner</Text>
              </TouchableOpacity>
              {uploadingImage && (
                <View style={styles.uploadingOverlay}>
                  <ActivityIndicator size="large" color={colors.primaryAlt} />
                </View>
              )}
            </View>
      ),
    },
    profile: {
      title: 'Profile', Icon: UserRound, hint: [fullName, cityState].filter(Boolean).join(' · ') || 'Name, bio and location',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Field label="First Name" value={firstName} onChange={setFirstName} placeholder="First name" autoCapitalize="words" autoComplete="given-name" />
                <Field label="Last Name" value={lastName} onChange={setLastName} placeholder="Last name" autoCapitalize="words" autoComplete="family-name" />
                <Field label="Bio" value={bio} onChange={setBio} placeholder="Tell us about yourself" multiline />
                {/* A zip rather than a typed city: it's what the region, the map
                    and "near me" are all worked out from, and it can't be
                    half-right the way free text can. The city it resolves to is
                    shown back, since that's the part other members see. */}
                <Field
                  label="Zip code"
                  value={zip}
                  onChange={(text) => setZip(text.replace(/[^0-9]/g, '').slice(0, 5))}
                  placeholder="98021"
                  keyboard="numeric"
                  autoComplete="postal-code"
                  hint={cityState
                    ? `Shown on your profile as ${cityState}. Your zip stays private.`
                    : 'Sets your region, your map tile and what "near me" measures from. Your zip stays private.'}
                />

              </View>
              <SaveButton label="Save Profile" onPress={handleSaveProfile} loading={savingProfile} />
            </View>
      ),
    },
    socials: {
      title: 'Social', Icon: Share2, hint: socialsSet.length ? socialsSet.join(', ') : 'Instagram, Facebook, YouTube, website',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Text style={[styles.fieldHint, { color: colors.grey, marginBottom: 8 }]}>
                  Just your username — or paste your profile link and we'll pull it out. These show as buttons on your profile.
                </Text>
                {SOCIALS.map(({ key, label, placeholder }) => (
                  <View key={key} style={styles.socialRow}>
                    <View style={styles.socialIcon}>
                      <SocialIcon network={key} size={18} color={colors.fg} />
                    </View>
                    <View style={styles.linkFields}>
                      <Field
                        label={label}
                        value={socials[key] ?? ''}
                        onChange={(v) => setSocials((prev) => ({ ...prev, [key]: v }))}
                        placeholder={placeholder}
                        autoCapitalize="none"
                      />
                    </View>
                  </View>
                ))}
              </View>
              <SaveButton label="Save Social" onPress={handleSaveSocials} loading={savingSocials} />
            </View>
      ),
    },
    links: {
      title: 'Links', Icon: LinkIcon, hint: linkCount ? `${linkCount} link${linkCount === 1 ? '' : 's'}` : 'None yet',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Text style={[styles.fieldHint, { color: colors.grey, marginBottom: 8 }]}>
                  These show as buttons under your bio. Drop the https:// if you like — we'll add it.
                </Text>

                {links.length === 0 ? (
                  <Text style={[styles.fieldHint, { color: colors.grey, marginBottom: 8 }]}>
                    No links yet.
                  </Text>
                ) : (
                  links.map((link, i) => (
                    <View key={i} style={[styles.linkRow, { borderColor: colors.borderDark }]}>
                      <View style={styles.linkFields}>
                        <Field
                          label="Title"
                          value={link.title}
                          onChange={setLinkField(i, 'title')}
                          placeholder="e.g. My Shop"
                          autoCapitalize="words"
                        />
                        <Field
                          label="URL"
                          value={link.url}
                          onChange={setLinkField(i, 'url')}
                          placeholder="e.g. instagram.com/yourhandle"
                          autoCapitalize="none"
                          keyboard="url"
                        />
                      </View>
                      <TouchableOpacity
                        onPress={() => removeLink(i)}
                        hitSlop={8}
                        style={styles.linkRemove}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove link ${i + 1}`}
                      >
                        <Trash2 size={16} color={colors.red} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}

                {links.length < MAX_PROFILE_LINKS && (
                  <TouchableOpacity
                    onPress={addLink}
                    style={[styles.addLinkBtn, { borderColor: colors.primaryAlt }]}
                    activeOpacity={0.8}
                  >
                    <Plus size={15} color={colors.primaryAlt} />
                    <Text style={[styles.addLinkText, { color: colors.primaryAlt }]}>Add Link</Text>
                  </TouchableOpacity>
                )}
              </View>
              <SaveButton label="Save Links" onPress={handleSaveLinks} loading={savingLinks} />
            </View>
      ),
    },
    username: {
      title: 'Username', Icon: AtSign, hint: user?.username ?? '',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Field
                  label="Username"
                  value={username}
                  // Spaces are dropped as they're typed — they can never be part
                  // of a handle, so there's nothing to tell someone about later.
                  onChange={(v) => { setUsername(v.replace(/\s+/g, '')); setUsernameError(''); }}
                  placeholder="username"
                  autoCapitalize="none"
                  autoComplete="username"
                  error={usernameError}
                  hint="Must be unique. Changing your username will update your public profile URL."
                />
              </View>
              <SaveButton label="Save Username" onPress={handleSaveUsername} loading={savingUsername} />
            </View>
      ),
    },
    email: {
      title: 'Email', Icon: Mail, hint: user?.email ?? '',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Field
                  label="Email"
                  value={email}
                  onChange={(v) => { setEmail(v); setEmailError(''); }}
                  placeholder="email@example.com"
                  autoCapitalize="none"
                  keyboard="email"
                  autoComplete="email"
                  error={emailError}
                />
              </View>
              <SaveButton label="Save Email" onPress={handleSaveEmail} loading={savingEmail} />
            </View>
      ),
    },
    password: {
      title: 'Password', Icon: Lock, hint: 'Change your password',
      body: () => (
            <View style={[styles.card, { backgroundColor: colors.bgDark }]}>
              <View style={styles.cardPad}>
                <Field
                  label="New Password"
                  value={newPassword}
                  onChange={(v) => { setNewPassword(v); setPasswordError(''); }}
                  placeholder="At least 6 characters"
                  secure
                  autoCapitalize="none"
                  autoComplete="new-password"
                  returnKey="next"
                  onSubmit={() => confirmPasswordRef.current?.focus()}
                />
                <Field
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(v) => { setConfirmPassword(v); setPasswordError(''); }}
                  placeholder="Repeat new password"
                  secure
                  autoCapitalize="none"
                  autoComplete="new-password"
                  returnKey="done"
                  inputRef={confirmPasswordRef}
                  onSubmit={handleSavePassword}
                  error={passwordError}
                />
              </View>
              <SaveButton label="Change Password" onPress={handleSavePassword} loading={savingPassword} />
            </View>
      ),
    },
  };
  const open = section ? SECTIONS[section] : null;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FormScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {open ? (
          // One section, in place of the list, with the way back above it.
          <Reanimated.View key={section} entering={FadeInRight.duration(200)}>
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => setSection(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back to settings"
            >
              <ChevronLeft size={22} color={colors.fg} />
              <Text style={[styles.backTitle, { color: colors.fg }]}>{open.title}</Text>
            </TouchableOpacity>
            {open.body()}
          </Reanimated.View>
        ) : (
          <Reanimated.View key="list" entering={section === null && opened.current ? FadeInLeft.duration(200) : undefined}>
            {/* A tablet: each section its own card, two across upright, three on its side. */}
            <Lanes count={sectionCols} gap={12} rowGap={sectionCols > 1 ? 12 : 0} style={sectionCols > 1 ? styles.tiles : [styles.group, { backgroundColor: colors.bgDark }]}>
              {(Object.keys(SECTIONS) as SectionKey[]).map((key, i) => {
                const { title, Icon, hint } = SECTIONS[key];
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.row,
                      sectionCols > 1
                        ? [styles.group, styles.tile, { backgroundColor: colors.bgDark }]
                        : i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    ]}
                    onPress={() => { opened.current = true; setSection(key); }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                  >
                    <Icon size={19} color={colors.fg} />
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: colors.fg }]}>{title}</Text>
                      {hint ? <Text style={[styles.rowHint, { color: colors.grey }]} numberOfLines={1}>{hint}</Text> : null}
                    </View>
                    <ChevronRight size={18} color={colors.grey} />
                  </TouchableOpacity>
                );
              })}
            </Lanes>

            {/* Dark, light or the phone's — applied as you tap. */}
            <ThemeSetting style={styles.group} />

            {/* A switch needs no page of its own. */}
            <View style={[styles.group, { backgroundColor: colors.bgDark }]}>
              <View style={styles.row}>
                <ShieldCheck size={19} color={colors.fg} />
                <View style={styles.rowText}>
                  <Switch
                    label="Filter objectionable content"
                    description="Hide potentially offensive content from your feed."
                    value={contentFilterEnabled}
                    onChange={(v) => { dispatch(setContentFilter(v)); }}
                    accent={colors.primaryAlt}
                  />
                </View>
              </View>
            </View>

            <View style={[styles.group, { backgroundColor: colors.bgDark }]}>
              <TouchableOpacity style={styles.row} onPress={confirmLogout} activeOpacity={0.7} accessibilityRole="button">
                <LogOut size={19} color={colors.fg} />
                <Text style={[styles.rowTitle, styles.rowText, { color: colors.fg }]}>Log Out</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
                onPress={handleDeleteAccount}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <Trash2 size={19} color={colors.red} />
                <Text style={[styles.rowTitle, styles.rowText, { color: colors.red }]}>Delete Account</Text>
              </TouchableOpacity>
            </View>
          </Reanimated.View>
        )}
      </FormScrollView>
    </SafeAreaView>
  );
}

function SaveButton({ label, onPress, loading, secondary }: { label: string; onPress: () => void; loading: boolean; secondary?: boolean }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.saveBtn, secondary && { backgroundColor: colors.cream, borderWidth: 1.5, borderColor: colors.primaryAlt }, loading && styles.saveBtnDisabled]}
      onPress={onPress}
      disabled={loading}
    >
      {loading
        ? <ActivityIndicator size="small" color={secondary ? colors.primaryAlt : COLOR_WHITE} />
        : <Text style={[styles.saveBtnText, secondary && { color: colors.primaryAlt }]}>{label}</Text>
      }
    </TouchableOpacity>
  );
}

/** Mirrors MAX_LINKS in horacio's helpers/profileLinks. */
const MAX_PROFILE_LINKS = 10;

const styles = StyleSheet.create({
  scroll:       { paddingTop: 8, paddingBottom: 40 },
  group:        { marginHorizontal: 16, marginBottom: 16, borderRadius: COMMON_RADIUS, overflow: 'hidden' },
  // A tablet's grid of section cards: the list's own side margin round it, none on each card.
  tiles:        { marginHorizontal: 16, marginBottom: 16 },
  tile:         { marginHorizontal: 0, marginBottom: 0 },
  row:          { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  rowText:      { flex: 1, minWidth: 0 },
  rowTitle:     { fontSize: 15, fontFamily: FONT_INTER.semibold },
  rowHint:      { fontSize: 12, marginTop: 2 },
  backRow:      { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingBottom: 12 },
  backTitle:    { fontSize: 17, fontFamily: FONT_INTER.bold },
  linkRow:      {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    paddingTop: 12, marginBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  linkFields:   { flex: 1 },
  socialRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  // Lines the icon up with the input, below the field's label.
  socialIcon:   { width: 22, alignItems: 'center', marginTop: 34 },
  linkRemove:   { padding: 8, marginTop: 22 },
  addLinkBtn:   {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 11, borderRadius: COMMON_RADIUS, borderWidth: 1.5, marginTop: 8,
  },
  addLinkText:  { fontSize: 14, fontFamily: FONT_INTER.bold },
  // A section's form, opened from its row — the list's rounded group shape.
  card:         { marginHorizontal: 16, borderRadius: COMMON_RADIUS, overflow: 'hidden' },
  cardPad:      { padding: 16, gap: 4 },

  fieldWrap:    { marginBottom: 12 },
  fieldHint:    { fontSize: 12, marginTop: 4, lineHeight: 16 },

  photoRow:     { flexDirection: 'row', gap: 16, padding: 16, marginHorizontal: 16, borderRadius: COMMON_RADIUS, overflow: 'hidden', position: 'relative' },
  photoItem:    { alignItems: 'center', gap: 6 },
  photoBanner:  { flex: 1, alignItems: 'center', gap: 6 },
  photoLabel:   { fontSize: 12, fontFamily: FONT_INTER.semibold },
  bannerPreview:{ width: '100%', height: 60, borderRadius: 8 },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center', justifyContent: 'center',
  },

  saveBtn:      { margin: 16, marginTop: 4, backgroundColor: colors.primaryAlt, borderRadius: COMMON_RADIUS, paddingVertical: 13, alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText:  { fontSize: 15, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },

});
