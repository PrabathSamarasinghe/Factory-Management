import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing } from '@galatura/mobile-core';
import { AppButton, Field, Card, Hint } from '../components/uiForm';
import { signIn, verifyTwoFactor } from '../api/client';
import {
  getApiBaseUrl,
  getDeviceId,
  setApiBaseUrl,
} from '../storage/appStorage';

export function LoginScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [server, setServer] = useState('');
  const [showServer, setShowServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getApiBaseUrl().then(setServer);
  }, []);

  async function submit() {
    setError(null);
    if (!challengeToken && (!username.trim() || !password)) {
      setError('Enter your username and password.');
      return;
    }
    if (challengeToken && !/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit authenticator code.');
      return;
    }
    setBusy(true);
    try {
      await setApiBaseUrl(server);
      const deviceId = await getDeviceId();
      const result = challengeToken
        ? await verifyTwoFactor(challengeToken, code.trim(), deviceId)
        : await signIn(username.trim(), password, deviceId);
      if (result.requires2fa && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setCode('');
        return;
      }
      if (!result.tokens) {
        setError('The server did not return an access token.');
        return;
      }
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>G</Text>
          </View>
          <Text style={styles.title}>Galatura Monitor</Text>
          <Text style={styles.subtitle}>Read-only factory dashboard.</Text>
        </View>
        <Card>
          {challengeToken ? (
            <>
              <Text style={styles.cardTitle}>Two-factor verification</Text>
              <Hint>
                Open your authenticator app and enter the current 6-digit code.
              </Hint>
              <Field
                label="Authenticator code"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="000000"
              />
            </>
          ) : (
            <>
              <Text style={styles.cardTitle}>Sign in</Text>
              <Field
                label="Username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                placeholder="employee.code"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                placeholder="Your password"
              />
            </>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <AppButton
            title={challengeToken ? 'Verify and continue' : 'Sign in'}
            onPress={() => {
              void submit();
            }}
            loading={busy}
          />
          {challengeToken ? (
            <AppButton
              title="Use a different account"
              variant="ghost"
              onPress={() => {
                setChallengeToken(null);
                setCode('');
                setError(null);
              }}
            />
          ) : (
            <AppButton
              title={showServer ? 'Hide server settings' : 'Server settings'}
              variant="ghost"
              onPress={() => setShowServer(c => !c)}
            />
          )}
          {showServer && !challengeToken ? (
            <Field
              label="API base URL"
              value={server}
              onChangeText={setServer}
              autoCapitalize="none"
              keyboardType="url"
            />
          ) : null}
        </Card>
        <Hint>
          C7 monitor is read-only. No offline writes or sensitive payloads are
          stored.
        </Hint>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.xl,
  },
  brand: { alignItems: 'center', gap: spacing.sm },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: colors.white, fontSize: 30, fontWeight: '800' },
  title: { color: colors.ink, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14 },
  cardTitle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 13 },
});
