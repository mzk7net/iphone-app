import { useColorScheme } from 'react-native';

const light = {
  bg: '#FFFFFF',
  sunken: '#F2F4F7',
  text: '#121826',
  sub: '#5A6475',
  line: '#E1E5EB',
  accent: '#0B57C2',
  onAccent: '#FFFFFF',
  live: '#C8102E',
  star: '#B26A00',
  platform: { youtube: '#C4161C', twitch: '#6B34C9', twitcasting: '#00689D' } as Record<string, string>,
};
const dark: typeof light = {
  bg: '#0D1119',
  sunken: '#181E2A',
  text: '#EEF1F6',
  sub: '#9BA6B8',
  line: '#262E3D',
  accent: '#86B4FF',
  onAccent: '#0A1A33',
  live: '#FF6B7C',
  star: '#F3B34C',
  platform: { youtube: '#FF7B78', twitch: '#BD9BFF', twitcasting: '#5CC3F2' },
};

export type Palette = typeof light;
export const useTheme = (): Palette => (useColorScheme() === 'dark' ? dark : light);
