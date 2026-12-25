import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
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
import { Database, Plus, Search, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { SurfaceCard } from '../common/SurfaceCard';
import {
  computeFoodConsumptionMap,
  formatNum,
  hasArabicText,
  normalizeMetricUnit,
  type MetricNutritionUnit,
} from '../../utils/nutritionUtils';
import type { NutritionFoodItem } from '../../types/models';

interface FoodEditorState {
  mode: 'add' | 'edit';
  food?: NutritionFoodItem;
}

export const PlanFoodDbView: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();
  const {
    state,
    addPlanFoodItem,
    updatePlanFoodItem,
    deletePlanFoodItem,
  } = useAppData();

  const plan = state.nutrition;
  const consumptionMap = useMemo(() => computeFoodConsumptionMap(plan), [plan]);

  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<FoodEditorState | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [unitDraft, setUnitDraft] = useState<MetricNutritionUnit>('جم');
  const [kcal100, setKcal100] = useState('');
  const [p100, setP100] = useState('');
  const [c100, setC100] = useState('');
  const [f100, setF100] = useState('');
  const [notesDraft, setNotesDraft] = useState('');

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return plan.foods;
    return plan.foods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.notes?.toLowerCase().includes(q) ?? false)
    );
  }, [plan.foods, query]);

  const openAdd = () => {
    Haptics.selectionAsync().catch(() => {});
    setNameDraft('');
    setUnitDraft('جم');
    setKcal100('');
    setP100('');
    setC100('');
    setF100('');
    setNotesDraft('');
    setEditor({ mode: 'add' });
  };

  const openEdit = (food: NutritionFoodItem) => {
    Haptics.selectionAsync().catch(() => {});
    setNameDraft(food.name);
    setUnitDraft(normalizeMetricUnit(food.unit));
    setKcal100(String(Math.round(food.caloriesPerUnit * 100 * 10) / 10));
    setP100(String(Math.round(food.proteinPerUnit * 100 * 10) / 10));
    setC100(String(Math.round(food.carbsPerUnit * 100 * 10) / 10));
    setF100(String(Math.round(food.fatPerUnit * 100 * 10) / 10));
    setNotesDraft(food.notes ?? '');
    setEditor({ mode: 'edit', food });
  };

  const parseNum = (raw: string) => {
    const n = Number(raw.replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const handleSave = () => {
    const cleanName = nameDraft.trim();
    if (!cleanName || !editor) return;

    const payload: Omit<NutritionFoodItem, 'id'> = {
      name: cleanName,
      unit: normalizeMetricUnit(unitDraft),
      caloriesPerUnit: parseNum(kcal100) / 100,
      proteinPerUnit: parseNum(p100) / 100,
      carbsPerUnit: parseNum(c100) / 100,
      fatPerUnit: parseNum(f100) / 100,
      notes: notesDraft.trim(),
    };

    if (editor.mode === 'add') {
      addPlanFoodItem(payload);
    } else if (editor.food) {
      updatePlanFoodItem(editor.food.id, payload);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setEditor(null);
  };

  const confirmDelete = (food: NutritionFoodItem) => {
    const refCount = plan.days.reduce(
      (sum, d) => sum + d.items.filter((it) => it.foodId === food.id).length,
      0
    );
    const body =
      refCount > 0
        ? t.nutrition.budget.deleteFoodUsedBody
            .replace('{name}', food.name)
            .replace('{count}', String(refCount))
        : t.nutrition.budget.deleteFoodBody.replace('{name}', food.name);

    Alert.alert(t.nutrition.budget.deleteFoodTitle, body, [
      { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
      {
        text: t.nutrition.foodForm.deleteBtn,
        style: 'destructive',
        onPress: () => {
          deletePlanFoodItem(food.id);
          setEditor(null);
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <SurfaceCard padding={14} style={styles.card}>
        <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
          <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
            <Database size={16} color={palette.textPrimary} />
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {t.nutrition.budget.planDbTitle} ({plan.foods.length})
            </Text>
          </View>
          <Pressable
            onPress={openAdd}
            style={({ pressed }) => [
              styles.addBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.primaryBg,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Plus size={14} strokeWidth={2.5} color={palette.primaryText} />
            <Text style={[styles.addBtnText, { color: palette.primaryText }]}>
              {t.nutrition.foods.addFoodBtn}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.searchWrap,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <Search size={14} color={palette.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.nutrition.budget.searchPlanFoodPlaceholder}
            placeholderTextColor={palette.textMuted}
            style={[
              styles.searchInput,
              { color: palette.textPrimary, textAlign: isRTL ? 'right' : 'left' },
            ]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={6}>
              <X size={14} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        <View style={styles.list}>
          {filteredFoods.map((food) => {
            const unit = normalizeMetricUnit(food.unit);
            const totalUsed = Math.round(consumptionMap[food.id] ?? 0);
            return (
              <Pressable
                key={food.id}
                onPress={() => openEdit(food)}
                style={({ pressed }) => [
                  styles.foodRow,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={[styles.foodTop, { flexDirection: rowDirection }]}>
                  <Text
                    style={[
                      styles.foodName,
                      {
                        color: palette.textPrimary,
                        textAlign: hasArabicText(food.name) ? 'right' : textAlign,
                      },
                    ]}
                  >
                    {food.name}
                  </Text>
                  <View
                    style={[
                      styles.usedPill,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.usedText, { color: palette.textSecondary }]}>
                      {formatNum(totalUsed)} {unit}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.macroLine, { color: palette.textSecondary, textAlign }]}>
                  {Math.round(food.caloriesPerUnit * 100)} kcal / 100 {unit} · P{' '}
                  {Math.round(food.proteinPerUnit * 100)} · C{' '}
                  {Math.round(food.carbsPerUnit * 100)} · F{' '}
                  {Math.round(food.fatPerUnit * 100)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SurfaceCard>

      {editor && (
        <Modal
          visible
          transparent
          animationType="none"
          onRequestClose={() => setEditor(null)}
        >
          <Animated.View
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(130)}
            style={[styles.backdrop, { backgroundColor: palette.overlay }]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setEditor(null)}
            />
            <Animated.View
              entering={SlideInDown.springify().damping(22).stiffness(240)}
              exiting={SlideOutDown.duration(170)}
              style={[
                styles.sheet,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.borderStrong,
                  paddingBottom: Math.max(18, insets.bottom + 12),
                },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: palette.borderStrong }]} />
              <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
                <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
                  {editor.mode === 'add'
                    ? t.nutrition.foodForm.createTitle
                    : t.nutrition.foodForm.editTitle}
                </Text>
                <Pressable onPress={() => setEditor(null)} hitSlop={8}>
                  <X size={18} color={palette.textSecondary} />
                </Pressable>
              </View>

              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder={t.nutrition.foodForm.namePlaceholder}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    color: palette.textPrimary,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              />

              {/* Strict Metric Unit Toggle: جم | مل */}
              <View style={[styles.unitRow, { flexDirection: rowDirection }]}>
                {(['جم', 'مل'] as MetricNutritionUnit[]).map((u) => {
                  const active = unitDraft === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setUnitDraft(u);
                      }}
                      style={[
                        styles.unitBtn,
                        {
                          backgroundColor: active
                            ? palette.primaryBg
                            : palette.surface,
                          borderColor: active
                            ? palette.primaryBg
                            : palette.borderStrong,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitBtnText,
                          {
                            color: active
                              ? palette.primaryText
                              : palette.textPrimary,
                          },
                        ]}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.per100Hint, { color: palette.textMuted, textAlign }]}>
                {t.nutrition.budget.per100Label.replace('{unit}', unitDraft)}
              </Text>

              <View style={[styles.twoCol, { flexDirection: rowDirection }]}>
                <TextInput
                  value={kcal100}
                  onChangeText={setKcal100}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.rings.calories}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
                <TextInput
                  value={p100}
                  onChangeText={setP100}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.rings.protein}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
              </View>

              <View style={[styles.twoCol, { flexDirection: rowDirection }]}>
                <TextInput
                  value={c100}
                  onChangeText={setC100}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.rings.carbs}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
                <TextInput
                  value={f100}
                  onChangeText={setF100}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.rings.fat}
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
              </View>

              <View style={[styles.modalActions, { flexDirection: rowDirection }]}>
                {editor.mode === 'edit' && editor.food && (
                  <Pressable
                    onPress={() => confirmDelete(editor.food!)}
                    style={[
                      styles.deleteBtn,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Trash2 size={15} color={palette.textPrimary} />
                  </Pressable>
                )}
                <Pressable
                  onPress={handleSave}
                  style={[styles.saveBtn, { backgroundColor: palette.primaryBg }]}
                >
                  <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
                    {t.nutrition.foodForm.saveBtn}
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          </Animated.View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 12 },
  card: { gap: 10 },
  headerRow: { alignItems: 'center', justifyContent: 'space-between' },
  titleWrap: { alignItems: 'center', gap: 7 },
  title: { fontSize: 15, fontWeight: '800' },
  addBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: { fontSize: 12, fontWeight: '800' },
  searchWrap: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 0 },
  list: { gap: 7 },
  foodRow: { padding: 11, borderRadius: 12, borderWidth: 1, gap: 4 },
  foodTop: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  foodName: { flex: 1, fontSize: 13.5, fontWeight: '800' },
  usedPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  usedText: { fontSize: 10.5, fontWeight: '700' },
  macroLine: { fontSize: 11.5, fontWeight: '600' },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 99, alignSelf: 'center', marginBottom: 2 },
  modalHeader: { alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
  },
  unitRow: { gap: 8 },
  unitBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  unitBtnText: { fontSize: 13.5, fontWeight: '800' },
  per100Hint: { fontSize: 11.5, fontWeight: '600' },
  twoCol: { gap: 8 },
  flex1: { flex: 1 },
  modalActions: { gap: 8, marginTop: 4 },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800' },
});
