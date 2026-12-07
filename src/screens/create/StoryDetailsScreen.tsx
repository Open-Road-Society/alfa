import React, { useRef, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { Text } from '../../theme/Text';
import FormScrollView, { KEYBOARD_GAP } from '../../keyboard/FormScrollView';
import KeyboardAvoidingView from '../../keyboard/KeyboardAvoidingView';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { uploadFile } from '../../utils/upload';
import { useNavigation } from '@react-navigation/native';
import { StackActions } from '@react-navigation/native';
import { useDispatch } from 'react-redux';
import { useCreatePostMutation } from '../../api/apiService';
import { apiService } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { colors } from '../../constants/colors';
import type { AppScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { TextField } from 'gandini';

type Props = AppScreenProps<'StoryDetails'>;

export default function StoryDetailsScreen({ route }: Props) {
  const { videoUri, thumbnailUri } = route.params;
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const colors = useColors();
  const [createPost, { isLoading }] = useCreatePostMutation();

  const [title, setTitle] = useState('');
  /** The caption, which return in the title moves to. */
  const captionRef = useRef<any>(null);
  const [body, setBody] = useState('');

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Title required', 'Please add a title to your story.');
      return;
    }

    try {
      const fd = new FormData();
      fd.append('type', 'story');
      fd.append('entry_type', 'post');
      fd.append('status', 'published');
      fd.append('title', title.trim());
      if (body.trim()) fd.append('body', body.trim());

      // Thumbnail as gallery[0]
      fd.append('gallery', uploadFile(thumbnailUri));

      // Video
      fd.append('video', uploadFile(videoUri));

      await createPost(fd).unwrap();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Refresh the stories row on the feed
      dispatch(apiService.util.invalidateTags(['Stories']));

      // Pop all story screens off the stack and return to MainTabs
      navigation.dispatch(StackActions.popToTop());
    } catch (err: any) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error', err?.data?.error ?? 'Something went wrong. Please try again.');
    }
  };

  const [footerH, setFooterH] = useState(0);

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      {/* The column shrinks by the keyboard's height so Post Story sits on it;
          the focused field is kept clear of that footer as well. */}
      <KeyboardAvoidingView style={styles.flex}>
        <FormScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          bottomOffset={KEYBOARD_GAP + footerH}
          showsVerticalScrollIndicator={false}
        >
          {/* Thumbnail preview */}
          <View style={styles.thumbContainer}>
            <Image
              source={{ uri: thumbnailUri }}
              style={styles.thumbnail}
              contentFit="cover"
            />
          </View>

          <View style={[styles.form, { backgroundColor: colors.card }]}>
            {/* Title */}
            <View style={styles.field}>
              <TextField
                label="Title"
                required
                value={title}
                onChange={setTitle}
                placeholder="Give your story a title…"
                maxLength={120}
                returnKey="next"
                onSubmit={() => captionRef.current?.focus()}
              />
            </View>

            {/* Caption */}
            <View style={styles.field}>
              <TextField
                label="Caption (optional)"
                value={body}
                onChange={setBody}
                placeholder="Add a caption…"
                multiline
                minLines={4}
                inputRef={captionRef}
              />
            </View>
          </View>
        </FormScrollView>

        {/* Submit button */}
        <View
          style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}
          onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
        >
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={isLoading || !title.trim()}
            style={[
              styles.submitBtn,
              { backgroundColor: colors.primaryAlt },
              (isLoading || !title.trim()) && styles.submitBtnDisabled,
            ]}
          >
            {isLoading ? (
              <ActivityIndicator color={COLOR_WHITE} size="small" />
            ) : (
              <Text style={styles.submitText}>Post Story</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex:             { flex: 1 },
  scroll:           { paddingBottom: 20 },

  thumbContainer:   { width: '100%', height: 200 },
  thumbnail:        { width: '100%', height: '100%' },

  form:             { marginTop: 16, marginHorizontal: 16, borderRadius: 12, padding: 16, gap: 16 },
  field:            { gap: 6 },

  footer:           {
    paddingHorizontal: 16, paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  submitBtn:        {
    borderRadius: COMMON_RADIUS, paddingVertical: 14, alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitText:       { color: COLOR_WHITE, fontFamily: FONT_INTER.bold, fontSize: 15 },
});
