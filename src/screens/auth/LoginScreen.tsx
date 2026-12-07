import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Alert, Image,
} from 'react-native';
import { Text } from '../../theme/Text';
import FormScrollView from '../../keyboard/FormScrollView';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TextField, useLayout, CONTENT_WIDTH } from 'gandini';
import { COLOR_ERROR_BG, COLOR_WHITE } from '../../constants/config';

import { useAppDispatch, useAppSelector } from '../../store/store';
import { userLogin, clearError, type LoginRejection } from '../../store/authSlice';
import Button from '../../components/ui/Button';
import CrossfadeBackground from '../../components/ui/CrossfadeBackground';
import { SPLASH_IMAGES } from '../../constants/splash';
import { colors } from '../../constants/colors';
import type { AuthScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import AppleSignInButton from '../../components/auth/AppleSignInButton';
import { FONT_INTER } from '../../constants/fonts';

export default function LoginScreen({ navigation }: AuthScreenProps<'Login'>) {
  const { height: screenHeight } = useLayout();
  const dispatch = useAppDispatch();
  const { loading, error, sessionExpired } = useAppSelector((s) => s.auth);
  /** Google's own failures, which never reach the auth slice's `error`. */
  const [googleError, setGoogleError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<any>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter your email and password.');
      return;
    }
    // No terms gate here. Accepting them is part of making an account, and a
    // member signing back in already did that — asking again every time read
    // as the app having forgotten, and the checkbox was one more thing between
    // a password and the feed.
    dispatch(clearError());
    const result = await dispatch(userLogin({ email: email.trim().toLowerCase(), password }));
    // Right password, unverified address — finish verifying rather than show
    // an error. This is also how someone who closed the app mid-verification
    // gets back to it.
    if (userLogin.rejected.match(result)) {
      const rejection = result.payload as LoginRejection | undefined;
      if (rejection?.needsVerification && rejection.email) {
        navigation.navigate('VerifyEmail', {
          email: rejection.email,
          password,
          verificationSent: rejection.verificationSent,
        });
      }
    }
  };

  return (
    <CrossfadeBackground
      sources={SPLASH_IMAGES}
      style={ss.fill}
    >
      <SafeAreaView style={[ss.fill, { backgroundColor: 'transparent' }]} edges={['top', 'bottom']}>
        <FormScrollView
          style={styles.flex}
          contentContainerStyle={[styles.container, { paddingBottom: screenHeight * 0.2 + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.logoTitle}>Open Road{'\n'}Society</Text>
          </View>

          <BlurView intensity={40} tint="dark" style={styles.form}>
            {/* Says why they're looking at this screen. Without it, being
                returned to a login form mid-session reads as the app having
                forgotten them for no reason. A real login error supersedes
                it — that's the more recent news. */}
            {sessionExpired && !error && (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>
                  Your session expired. Please sign in again.
                </Text>
              </View>
            )}

            {(error || googleError) && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error || googleError}</Text>
              </View>
            )}

            <View style={styles.field}>
              <TextField
                label="Email or Username"
                value={email}
                onChange={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                returnKey="next"
                onSubmit={() => passwordRef.current?.focus()}
              />
            </View>

            <View style={styles.field}>
              <TextField
                label="Password"
                value={password}
                onChange={setPassword}
                secure
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                returnKey="go"
                inputRef={passwordRef}
                onSubmit={handleLogin}
              />
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              style={styles.forgotLink}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            <View style={styles.actionRow}>
              <TouchableOpacity onPress={() => navigation.navigate('Register')} activeOpacity={0.7}>
                <Text style={styles.registerLink}>Create an account</Text>
              </TouchableOpacity>
              <Button
                label="Sign In"
                onPress={handleLogin}
                loading={loading}
                size="default"
                variant="dark"
              />
            </View>

            {/* Google sits below the form rather than above it. The email
                field is what returning members reach for, and a provider
                button at the top of a login screen reads as the primary path
                when it is the alternative one. */}
            <View style={styles.altRow}>
              <View style={styles.altLine} />
              <Text style={styles.altLabel}>or</Text>
              <View style={styles.altLine} />
            </View>

            <GoogleSignInButton
              label="Sign in with Google"
              onError={setGoogleError}
            />
            <AppleSignInButton onError={setGoogleError} />
          </BlurView>
        </FormScrollView>
      </SafeAreaView>

    </CrossfadeBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    // A tablet: the form keeps to a drawer's width, centred, over the full-bleed photo.
    width: '100%',
    maxWidth: CONTENT_WIDTH.drawer,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logo: {
    width: 180,
    height: 80,
  },
  logoTitle: {
    color: COLOR_WHITE,
    fontSize: 13,
    fontFamily: FONT_INTER.semibold,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 20,
  },
  form: {
    borderRadius: 24,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  noticeBox: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  noticeText: {
    color: COLOR_WHITE,
    fontSize: 14,
    fontFamily: FONT_INTER.medium,
  },
  altRow:   { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, marginBottom: 14 },
  altLine:  { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  altLabel: { fontSize: 12, fontFamily: FONT_INTER.bold, color: 'rgba(255,255,255,0.7)' },
  errorBox: {
    backgroundColor: COLOR_ERROR_BG,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: colors.red,
    fontSize: 14,
    fontFamily: FONT_INTER.medium,
  },
  field: { marginBottom: 12 },
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: 20,
    marginTop: -8,
  },
  forgotText: {
    fontSize: 13,
    color: colors.cream,
    fontFamily: FONT_INTER.medium,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  registerLink: {
    fontSize: 14,
    color: colors.cream,
    fontFamily: FONT_INTER.medium,
  },
});
