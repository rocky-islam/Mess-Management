import { vi } from 'vitest';

(globalThis as any).__DEV__ = true;

const memoryStore: Record<string, string> = {};

vi.mock('react-native', () => {
  const React = require('react');
  const mockComponent = (name: string) => {
    const Component = (props: any) => React.createElement(name, props, props.children);
    Component.displayName = name;
    return Component;
  };
  return {
    Platform: {
      OS: 'web',
      select: (obj: any) => obj.web ?? obj.default,
    },
    StyleSheet: {
      create: (styles: any) => styles,
      flatten: (styles: any) => (Array.isArray(styles) ? Object.assign({}, ...styles.flat(Infinity)) : styles || {}),
    },
    View: mockComponent('View'),
    Text: mockComponent('Text'),
    TextInput: mockComponent('TextInput'),
    TouchableOpacity: mockComponent('TouchableOpacity'),
    ScrollView: mockComponent('ScrollView'),
    Pressable: mockComponent('Pressable'),
    FlatList: (props: any) => React.createElement('FlatList', props, props.data?.map(props.renderItem)),
    ActivityIndicator: mockComponent('ActivityIndicator'),
    Modal: mockComponent('Modal'),
  };
});

vi.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    SafeAreaView: (props: any) => React.createElement('div', props, props.children),
    SafeAreaProvider: (props: any) => React.createElement('div', props, props.children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

vi.mock('@expo/vector-icons', () => {
  const React = require('react');
  return {
    Ionicons: (props: any) => React.createElement('span', props),
    MaterialIcons: (props: any) => React.createElement('span', props),
  };
});

vi.mock('expo-router', () => ({
  router: {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  },
  useLocalSearchParams: () => ({}),
  useSegments: () => [],
  Link: (props: any) => props.children,
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => memoryStore[key] ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      memoryStore[key] = value;
    }),
    removeItem: vi.fn(async (key: string) => {
      delete memoryStore[key];
    }),
    getAllKeys: vi.fn(async () => Object.keys(memoryStore)),
    clear: vi.fn(async () => {
      for (const k of Object.keys(memoryStore)) delete memoryStore[k];
    }),
  },
}));

vi.mock('expo-haptics', () => ({
  impactAsync: vi.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));

vi.mock('expo-print', () => ({
  printToFileAsync: vi.fn(async () => ({ uri: 'file:///tmp/statement.pdf' })),
}));

vi.mock('expo-sharing', () => ({
  isAvailableAsync: vi.fn(async () => true),
  shareAsync: vi.fn(),
}));
