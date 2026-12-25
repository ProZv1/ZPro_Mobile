import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Send,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { getTodayISO } from '../../utils/dateUtils';
import {
  buildWorkspaceContextSummary,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  sendAiMessage,
  speakTextSafe,
  type AiChatMessage,
  type AiConfig,
  type AiProviderPreset,
  type AiToolAction,
} from '../../services/aiService';
import type { MealType, NavTab, SessionSlot } from '../../types/models';

interface AiCopilotModalProps {
  visible: boolean;
  onClose: () => void;
}

const PROVIDER_DEFAULTS: Record<AiProviderPreset, { baseUrl: string; model: string }> = {
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  custom: {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
  },
};

export const AiCopilotModal: React.FC<AiCopilotModalProps> = ({
  visible,
  onClose,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();
  const {
    state,
    activeDateTotals,
    dailyMacroGoal,
    setActiveTab,
    addTask,
    toggleHabitCompletion,
    addCustomLogEntry,
  } = useAppData();

  const [config, setConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const scrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadAiConfig().then(setConfig).catch(() => {});
    setMessages((prev) =>
      prev.length > 0
        ? prev
        : [
            {
              id: 'welcome',
              role: 'assistant',
              text: t.ai.welcomeMsg,
              createdAt: new Date().toISOString(),
              mode: 'offline_intent',
            },
          ]
    );
  }, [visible, t.ai.welcomeMsg]);

  if (!visible) return null;

  const executeToolActions = async (actions: AiToolAction[]): Promise<string[]> => {
    const badges: string[] = [];
    const todayISO = getTodayISO();

    for (const action of actions) {
      if (action.type === 'switch_tab') {
        const tab = action.payload?.tab as NavTab | undefined;
        if (tab && ['planner', 'today', 'habits', 'nutrition', 'analytics'].includes(tab)) {
          setActiveTab(tab);
          badges.push(`${t.ai.toolSwitched}: ${tab}`);
        }
      } else if (action.type === 'add_task') {
        const text = String(action.payload?.text ?? '').trim();
        const tbl = state.tables.find((tb) => tb.type !== 'rolling_deadlines') ?? state.tables[0];
        const row = tbl?.rows[0];
        const col = tbl?.columns[0];
        if (text && tbl && row && col) {
          addTask(tbl.id, row.id, col.id, text, 'not_started');
          badges.push(`${t.ai.toolAddedTask}: ${text}`);
        }
      } else if (action.type === 'toggle_habit') {
        const habitId = String(action.payload?.habitId ?? '');
        const session = (action.payload?.session as SessionSlot) ?? 'morning';
        if (habitId) {
          toggleHabitCompletion(habitId, todayISO, session);
          badges.push(t.ai.toolToggledHabit);
        }
      } else if (action.type === 'log_calories') {
        const kcal = Number(action.payload?.calories) || 0;
        const name = String(action.payload?.name ?? 'Quick Meal');
        const mealType = (action.payload?.mealType as MealType) ?? 'snack';
        if (kcal > 0) {
          await addCustomLogEntry({
            logDate: todayISO,
            loggedAt: new Date().toISOString(),
            mealType,
            name,
            quantity: 1,
            servingUnit: 'جم',
            servingSize: 100,
            calories: kcal,
            proteinGrams: 0,
            carbsGrams: 0,
            fatGrams: 0,
          });
          badges.push(`${t.ai.toolLoggedFood}: ${kcal} kcal`);
        }
      } else if (action.type === 'daily_summary') {
        badges.push(t.ai.toolSummary);
      }
    }
    return badges;
  };

  const handleSend = async (explicitPrompt?: string) => {
    const prompt = (explicitPrompt ?? input).trim();
    if (!prompt || sending) return;
    Haptics.selectionAsync().catch(() => {});
    setInput('');
    setSending(true);

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const contextSummary = buildWorkspaceContextSummary({
        state,
        activeDateTotals,
        dailyMacroGoal,
        eventTagChoices: state.eventTagChoices,
      });

      const res = await sendAiMessage({
        config,
        prompt,
        history: messages,
        contextSummary,
        isRTL,
        state,
        activeDateTotals,
        dailyMacroGoal,
      });

      const toolBadges = await executeToolActions(res.actions);

      const botMsg: AiChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        createdAt: new Date().toISOString(),
        toolBadges,
        mode: res.mode,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (config.ttsEnabled) {
        speakTextSafe(res.reply);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: t.ai.errorMsg,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const handleSaveSettings = async (next: AiConfig) => {
    setConfig(next);
    await saveAiConfig(next);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setSettingsOpen(false);
  };

  const quickChips = isRTL
    ? ['ملخص اليوم', 'افتح التحليلات', 'سجل 350 سعرة بيض']
    : ["Today's summary", 'Open analytics', 'Log 350 kcal eggs'];

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(130)}
          style={[styles.backdrop, { backgroundColor: palette.overlay }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <Animated.View
            entering={SlideInDown.springify().damping(24).stiffness(260)}
            exiting={SlideOutDown.duration(180)}
            style={[
              styles.sheet,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
                paddingBottom: Math.max(14, insets.bottom + 10),
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />

            {/* Header */}
            <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
              <View style={[styles.titleRow, { flexDirection: rowDirection }]}>
                <Sparkles size={18} color={palette.textPrimary} />
                <View>
                  <Text style={[styles.title, { color: palette.textPrimary }]}>
                    {t.ai.modalTitle}
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.textMuted }]}>
                    {config.apiKey.trim()
                      ? `${config.provider.toUpperCase()} · ${t.ai.modeOnline}`
                      : t.ai.modeOffline}
                  </Text>
                </View>
              </View>

              <View style={[styles.headerActions, { flexDirection: rowDirection }]}>
                <Pressable
                  onPress={() => {
                    const next = { ...config, ttsEnabled: !config.ttsEnabled };
                    setConfig(next);
                    saveAiConfig(next).catch(() => {});
                  }}
                  style={[styles.iconBtn, { backgroundColor: palette.surface }]}
                >
                  {config.ttsEnabled ? (
                    <Volume2 size={16} color={palette.textPrimary} />
                  ) : (
                    <VolumeX size={16} color={palette.textMuted} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => setSettingsOpen((prev) => !prev)}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: settingsOpen
                        ? palette.primaryBg
                        : palette.surface,
                    },
                  ]}
                >
                  <Settings
                    size={16}
                    color={
                      settingsOpen ? palette.primaryText : palette.textPrimary
                    }
                  />
                </Pressable>
                <Pressable onPress={onClose} hitSlop={8}>
                  <X size={20} color={palette.textSecondary} />
                </Pressable>
              </View>
            </View>

            {/* BYOK Settings Panel */}
            {settingsOpen ? (
              <ScrollView style={styles.settingsScroll} contentContainerStyle={styles.settingsBox}>
                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.ai.providerLabel}
                </Text>
                <View style={[styles.providerRow, { flexDirection: rowDirection }]}>
                  {(['groq', 'openai', 'custom'] as AiProviderPreset[]).map((p) => {
                    const active = config.provider === p;
                    return (
                      <Pressable
                        key={p}
                        onPress={() =>
                          setConfig((prev) => ({
                            ...prev,
                            provider: p,
                            baseUrl: PROVIDER_DEFAULTS[p].baseUrl,
                            model: PROVIDER_DEFAULTS[p].model,
                          }))
                        }
                        style={[
                          styles.providerChip,
                          {
                            backgroundColor: active
                              ? palette.primaryBg
                              : palette.surface,
                            borderColor: active
                              ? palette.primaryBg
                              : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.providerText,
                            {
                              color: active
                                ? palette.primaryText
                                : palette.textPrimary,
                            },
                          ]}
                        >
                          {p.toUpperCase()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.ai.apiKeyLabel}
                </Text>
                <TextInput
                  value={config.apiKey}
                  onChangeText={(apiKey) => setConfig((prev) => ({ ...prev, apiKey }))}
                  secureTextEntry
                  placeholder={t.ai.apiKeyPlaceholder}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />

                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  {t.ai.modelLabel}
                </Text>
                <TextInput
                  value={config.model}
                  onChangeText={(model) => setConfig((prev) => ({ ...prev, model }))}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />

                <Text style={[styles.label, { color: palette.textSecondary, textAlign }]}>
                  Base URL
                </Text>
                <TextInput
                  value={config.baseUrl}
                  onChangeText={(baseUrl) => setConfig((prev) => ({ ...prev, baseUrl }))}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />

                <Pressable
                  onPress={() => handleSaveSettings(config)}
                  style={[styles.saveBtn, { backgroundColor: palette.primaryBg }]}
                >
                  <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
                    {t.ai.saveSettingsBtn}
                  </Text>
                </Pressable>
              </ScrollView>
            ) : (
              <>
                {/* Chat Thread */}
                <ScrollView
                  ref={scrollRef}
                  style={styles.chatScroll}
                  contentContainerStyle={styles.chatContent}
                >
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <View
                        key={msg.id}
                        style={[
                          styles.bubble,
                          {
                            alignSelf: isUser ? 'flex-end' : 'flex-start',
                            backgroundColor: isUser
                              ? palette.primaryBg
                              : palette.surface,
                            borderColor: isUser
                              ? palette.primaryBg
                              : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.bubbleText,
                            {
                              color: isUser
                                ? palette.primaryText
                                : palette.textPrimary,
                              textAlign,
                            },
                          ]}
                        >
                          {msg.text}
                        </Text>
                        {msg.toolBadges && msg.toolBadges.length > 0 && (
                          <View style={[styles.badgesWrap, { flexDirection: rowDirection }]}>
                            {msg.toolBadges.map((b, i) => (
                              <View
                                key={`${msg.id}-b-${i}`}
                                style={[
                                  styles.toolBadge,
                                  {
                                    backgroundColor: palette.card,
                                    borderColor: palette.borderStrong,
                                  },
                                ]}
                              >
                                <Text style={[styles.toolBadgeText, { color: palette.textSecondary }]}>
                                  {b}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                  {sending && (
                    <View style={[styles.loadingBubble, { backgroundColor: palette.surface }]}>
                      <ActivityIndicator size="small" color={palette.textPrimary} />
                    </View>
                  )}
                </ScrollView>

                {/* Quick Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {quickChips.map((chip) => (
                    <Pressable
                      key={chip}
                      onPress={() => handleSend(chip)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: palette.textPrimary }]}>
                        {chip}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {/* Input Row */}
                <View style={[styles.inputRow, { flexDirection: rowDirection }]}>
                  <TextInput
                    value={input}
                    onChangeText={setInput}
                    placeholder={t.ai.inputPlaceholder}
                    placeholderTextColor={palette.textMuted}
                    returnKeyType="send"
                    onSubmitEditing={() => handleSend()}
                    style={[
                      styles.chatInput,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                        textAlign: isRTL ? 'right' : 'left',
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => handleSend()}
                    disabled={sending}
                    style={[
                      styles.sendBtn,
                      {
                        backgroundColor: palette.primaryBg,
                        opacity: sending ? 0.6 : 1,
                      },
                    ]}
                  >
                    <Send size={16} color={palette.primaryText} />
                  </Pressable>
                </View>
              </>
            )}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    height: '78%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center' },
  headerRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 10.5, fontWeight: '600' },
  headerActions: { alignItems: 'center', gap: 7 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsScroll: { flex: 1 },
  settingsBox: { gap: 9, paddingBottom: 16 },
  label: { fontSize: 12, fontWeight: '700' },
  providerRow: { gap: 7 },
  providerChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  providerText: { fontSize: 12, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    marginTop: 6,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800' },
  chatScroll: { flex: 1 },
  chatContent: { gap: 9, paddingVertical: 4 },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  bubbleText: { fontSize: 13, lineHeight: 19, fontWeight: '500' },
  badgesWrap: { flexWrap: 'wrap', gap: 5 },
  toolBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  toolBadgeText: { fontSize: 10, fontWeight: '700' },
  loadingBubble: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  chipsRow: { gap: 7, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 11.5, fontWeight: '700' },
  inputRow: { alignItems: 'center', gap: 8 },
  chatInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
