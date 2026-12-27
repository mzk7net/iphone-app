import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type Idea = { id: string; text: string; done: boolean };

const STORAGE_KEY = 'ideas';

const palettes = {
  light: { bg: '#F4F6F3', card: '#FFFFFF', text: '#17211B', sub: '#5C6B62', accent: '#1F6B4A', onAccent: '#FFFFFF' },
  dark: { bg: '#101612', card: '#1C2520', text: '#EEF3EF', sub: '#9FB0A6', accent: '#7FD1A8', onAccent: '#0D2018' },
};

function tap() {
  if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
}

function IdeaBook() {
  const c = palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setIdeas(JSON.parse(raw));
        setLoaded(true);
      })
      .catch(() => Alert.alert('読み込めませんでした', 'アプリを開き直してください。'));
  }, []);

  const save = (next: Idea[]) => {
    setIdeas(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() =>
      Alert.alert('保存できませんでした', 'もう一度お試しください。'),
    );
  };

  const canAdd = loaded && draft.trim().length > 0;

  const add = () => {
    if (!canAdd) return;
    tap();
    save([{ id: String(Date.now()), text: draft.trim(), done: false }, ...ideas]);
    setDraft('');
  };

  const toggle = (id: string) => {
    tap();
    save(ideas.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
  };

  const remove = (idea: Idea) =>
    Alert.alert('削除しますか?', idea.text, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: () => save(ideas.filter((i) => i.id !== idea.id)) },
    ]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>アイデア帳</Text>
        <FlatList
          style={styles.fill}
          contentContainerStyle={styles.list}
          data={ideas}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            loaded ? (
              <Text style={[styles.empty, { color: c.sub }]}>作りたいアプリを下の欄に書いてみましょう。</Text>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => toggle(item.id)}
              onLongPress={() => remove(item)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.done }}
              accessibilityHint="長押しで削除します"
              style={[styles.row, { backgroundColor: c.card }]}
            >
              <View style={[styles.box, { borderColor: c.accent }, item.done && { backgroundColor: c.accent }]}>
                {item.done && <Text style={[styles.check, { color: c.onAccent }]}>✓</Text>}
              </View>
              <Text style={[styles.rowText, { color: item.done ? c.sub : c.text }, item.done && styles.done]}>
                {item.text}
              </Text>
            </Pressable>
          )}
        />
        {ideas.length > 0 && <Text style={[styles.hint, { color: c.sub }]}>タップで完了、長押しで削除</Text>}
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            placeholder="例: 筋トレの記録アプリ"
            placeholderTextColor={c.sub}
            returnKeyType="done"
            accessibilityLabel="新しいアイデア"
            style={[styles.input, { backgroundColor: c.card, color: c.text }]}
          />
          <Pressable
            onPress={add}
            disabled={!canAdd}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: c.accent, opacity: canAdd ? 1 : 0.45 }]}
          >
            <Text style={[styles.buttonText, { color: c.onAccent }]}>追加</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <IdeaBook />
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { fontSize: 32, fontWeight: '700', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  list: { paddingHorizontal: 20, gap: 10, paddingBottom: 16 },
  empty: { fontSize: 16, lineHeight: 24, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 14, fontWeight: '700' },
  rowText: { flex: 1, fontSize: 17, lineHeight: 24 },
  done: { textDecorationLine: 'line-through' },
  hint: { fontSize: 13, paddingHorizontal: 20, paddingBottom: 4 },
  inputRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 14, paddingHorizontal: 16, fontSize: 17 },
  button: { minHeight: 48, borderRadius: 14, paddingHorizontal: 20, justifyContent: 'center' },
  buttonText: { fontSize: 17, fontWeight: '600' },
});
