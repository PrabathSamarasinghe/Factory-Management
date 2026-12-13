import React from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { LoginScreen } from '../src/screens/LoginScreen';

jest.mock('../src/storage/appStorage', () => ({
  getApiBaseUrl: jest.fn(async () => 'http://localhost:3000/api/v1'),
  getDeviceId: jest.fn(async () => 'device-1'),
  setApiBaseUrl: jest.fn(async () => undefined),
}));

jest.mock('../src/api/client', () => ({
  signIn: jest.fn(),
  verifyTwoFactor: jest.fn(),
}));

function text(renderer: ReactTestRenderer.ReactTestRenderer): string {
  return renderer.root
    .findAll(n => (n.type as unknown) === 'Text')
    .flatMap(n => n.props.children)
    .join(' ');
}

test('renders login screen initially', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <LoginScreen onSignedIn={() => undefined} />,
    );
  });
  const out = text(renderer);
  expect(out).toContain('Galatura Monitor');
  expect(out).toContain('Sign in');
});

test('completes sign-in with a two-factor challenge', async () => {
  const { signIn, verifyTwoFactor } = jest.requireMock('../src/api/client');
  signIn.mockResolvedValue({
    requires2fa: true,
    challengeToken: 'challenge-token',
  });
  verifyTwoFactor.mockResolvedValue({
    requires2fa: false,
    tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' },
  });
  const onSignedIn = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <LoginScreen onSignedIn={onSignedIn} />,
    );
  });

  const inputs = renderer.root.findAllByType(TextInput);
  await act(async () => {
    inputs.find(input => input.props.placeholder === 'employee.code')!.props.onChangeText('monitor');
    inputs.find(input => input.props.placeholder === 'Your password')!.props.onChangeText('Password1!');
  });
  const signInButton = renderer.root.findAllByType(Pressable).find(button =>
    button.findByType(Text).props.children === 'Sign in',
  )!;
  await act(async () => {
    signInButton.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(text(renderer)).toContain('Two-factor verification');

  const codeInput = renderer.root.findAllByType(TextInput).find(input =>
    input.props.placeholder === '000000',
  )!;
  await act(async () => {
    codeInput.props.onChangeText('123456');
  });
  const verifyButton = renderer.root.findAllByType(Pressable).find(button =>
    button.findByType(Text).props.children === 'Verify and continue',
  )!;
  await act(async () => {
    verifyButton.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(verifyTwoFactor).toHaveBeenCalledWith(
    'challenge-token',
    '123456',
    'device-1',
  );
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});
