import { StyleSheet, useColorScheme } from 'react-native';

const light = { bg: '#FBFAF7', card: '#FFFFFF', text: '#1C1B19', muted: '#6B675F', border: '#E6E2D9', accent: '#0F766E', accentText: '#FFFFFF', danger: '#B42318', ok: '#067647' };
const dark = { bg: '#121311', card: '#1C1D1B', text: '#ECEAE4', muted: '#A09C93', border: '#2E2F2C', accent: '#5EEAD4', accentText: '#0B1F1C', danger: '#F97066', ok: '#75E0A7' };

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const s = StyleSheet.create({
  screen: { flex: 1 },
  pad: { padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  h1: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  small: { fontSize: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  button: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600' },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4, marginRight: 6, marginBottom: 6 },
});
