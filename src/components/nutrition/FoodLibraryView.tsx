import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BookOpen, Plus, ScanBarcode, Search, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { FoodFormModal, type FoodFormMode } from './FoodFormModal';
import {
  QuantityPickerModal,
  type QuantityPickerMode,
} from './QuantityPickerModal';
import { hasArabicText, normalizeMetricUnit } from '../../utils/nutritionUtils';
import { isMicronutrientsEmpty, type TrackedFoodItem } from '../../types/models';

type LibraryFilter = 'all' | 'custom' | 'barcode' | 'micros';

interface FoodLibraryViewProps {
  onNavigateToScan?: () => void;
}

export const FoodLibraryView: React.FC<FoodLibraryViewProps> = ({
  onNavigateToScan,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const {
    activeLogDate,
    trackedFoods,
    upsertTrackedFood,
    deleteTrackedFood,
    logFoodFromItem,
    updateLogEntryQuantity,
    deleteLogEntry,
  } = useAppData();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [formMode, setFormMode] = useState<FoodFormMode>(null);
  const [qtyMode, setQtyMode] = useState<QuantityPickerMode>(null);

  const counts = useMemo(() => {
    let custom = 0;
    let barcode = 0;
    let micros = 0;
    for (const f of trackedFoods) {
      if (f.isUserCreated) custom += 1;
      if (f.barcode && f.barcode.trim()) barcode += 1;
      if (!isMicronutrientsEmpty(f.micronutrients)) micros += 1;
    }
    return { all: trackedFoods.length, custom, barcode, micros };
  }, [trackedFoods]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trackedFoods.filter((f) => {
      if (filter === 'custom' && !f.isUserCreated) return false;
      if (filter === 'barcode' && !f.barcode?.trim()) return false;
      if (filter === 'micros' && isMicronutrientsEmpty(f.micronutrients)) return false;

      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.brand?.toLowerCase().includes(q) ?? false) ||
        (f.barcode?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [trackedFoods, query, filter]);

  const filters: Array<{ id: LibraryFilter; label: string; count: number }> = [
    { id: 'all', label: t.nutrition.foods.filterAll, count: counts.all },
    { id: 'custom', label: t.nutrition.foods.filterCustom, count: counts.custom },
    { id: 'barcode', label: t.nutrition.foods.filterBarcode, count: counts.barcode },
    { id: 'micros', label: t.nutrition.foods.filterMicros, count: counts.micros },
  ];

  const handleQuickLog = (food: TrackedFoodItem) => {
    Haptics.selectionAsync().catch(() => {});
    setQtyMode({
      kind: 'add',
      food,
      mealType: 'lunch',
      logDateISO: activeLogDate,
    });
  };

  return (
    <View style={styles.root}>
      {/* Library Header Card */}
      <SurfaceCard padding={14} style={styles.headerCard}>
        <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
          <View style={styles.headerTextCol}>
            <View style={[styles.titleRow, { flexDirection: rowDirection }]}>
              <BookOpen size={16} color={palette.textPrimary} />
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {t.nutrition.foods.title}
              </Text>
            </View>
            <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
              {trackedFoods.length} {t.nutrition.foods.savedCountLabel}
            </Text>
          </View>

          <View style={[styles.headerActionsRow, { flexDirection: rowDirection }]}>
            {onNavigateToScan && (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onNavigateToScan();
                }}
                style={({ pressed }) => [
                  styles.scanIconBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
                accessibilityLabel={t.nutrition.scan.title}
              >
                <ScanBarcode size={16} strokeWidth={2} color={palette.textPrimary} />
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFormMode({ kind: 'create' });
              }}
              style={({ pressed }) => [
                styles.createBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Plus size={15} strokeWidth={2.5} color={palette.primaryText} />
              <Text style={[styles.createBtnText, { color: palette.primaryText }]}>
                {t.nutrition.foods.addFoodBtn}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Search Input */}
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
          <Search size={15} color={palette.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.nutrition.foods.searchPlaceholder}
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.textPrimary, textAlign }]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={15} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterRow, { flexDirection: rowDirection }]}
        >
          {filters.map((item) => {
            const active = filter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter(item.id);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? palette.primaryBg : palette.surface,
                    borderColor: active ? palette.primaryBg : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color: active ? palette.primaryText : palette.textSecondary,
                      fontWeight: active ? '800' : '600',
                    },
                  ]}
                >
                  {item.label} ({item.count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SurfaceCard>

      {/* Alphabetical Foods List */}
      {filteredFoods.length === 0 ? (
        <SurfaceCard padding={24} style={styles.emptyCard}>
          <BookOpen size={30} color={palette.textMuted} />
          <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
            {t.nutrition.foods.emptyTitle}
          </Text>
          <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
            {query.trim()
              ? t.nutrition.foods.emptySearchDesc
              : t.nutrition.foods.emptyDbDesc}
          </Text>
        </SurfaceCard>
      ) : (
        <View style={styles.listStack}>
          {filteredFoods.map((food) => {
            const unit = normalizeMetricUnit(food.servingUnit);
            const hasMicros = !isMicronutrientsEmpty(food.micronutrients);
            const nameRtl = hasArabicText(food.name) || isRTL;

            return (
              <Pressable
                key={food.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFormMode({ kind: 'edit', food });
                }}
                style={({ pressed }) => [
                  styles.foodCard,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={styles.foodBody}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.foodName,
                      {
                        color: palette.textPrimary,
                        textAlign: nameRtl ? 'right' : 'left',
                      },
                    ]}
                  >
                    {food.name}
                  </Text>

                  <View style={[styles.badgesRow, { flexDirection: rowDirection }]}>
                    <View
                      style={[
                        styles.metaPill,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text style={[styles.metaPillText, { color: palette.textSecondary }]}>
                        {food.servingSize} {unit}
                      </Text>
                    </View>

                    {food.brand && (
                      <Text
                        numberOfLines={1}
                        style={[styles.brandText, { color: palette.textMuted }]}
                      >
                        {food.brand}
                      </Text>
                    )}

                    {food.barcode && (
                      <View
                        style={[
                          styles.barcodePill,
                          {
                            flexDirection: rowDirection,
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <ScanBarcode size={10} color={palette.textMuted} />
                        <Text style={[styles.barcodeText, { color: palette.textMuted }]}>
                          {food.barcode}
                        </Text>
                      </View>
                    )}

                    {food.isUserCreated && (
                      <View
                        style={[
                          styles.tagPill,
                          {
                            borderColor: palette.borderStrong,
                            backgroundColor: palette.surface,
                          },
                        ]}
                      >
                        <Text style={[styles.tagPillText, { color: palette.textSecondary }]}>
                          {t.nutrition.foods.customBadge}
                        </Text>
                      </View>
                    )}

                    {hasMicros && (
                      <View
                        style={[
                          styles.tagPill,
                          {
                            borderColor: palette.borderStrong,
                            backgroundColor: palette.surface,
                          },
                        ]}
                      >
                        <Text style={[styles.tagPillText, { color: palette.textSecondary }]}>
                          μ
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.macroLine,
                      {
                        color: palette.textSecondary,
                        textAlign: nameRtl ? 'right' : 'left',
                      },
                    ]}
                  >
                    {Math.round(food.calories)} {t.nutrition.rings.kcal} · P{' '}
                    {Math.round(food.proteinGrams)} · C {Math.round(food.carbsGrams)} · F{' '}
                    {Math.round(food.fatGrams)}
                  </Text>
                </View>

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    handleQuickLog(food);
                  }}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.quickLogBtn,
                    {
                      backgroundColor: palette.primarySoftBg,
                      borderColor: palette.primaryBorder,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t.nutrition.quantityPicker.logBtn}
                >
                  <Plus
                    size={16}
                    strokeWidth={2.5}
                    color={palette.isBw ? palette.textPrimary : palette.primaryBg}
                  />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Modals */}
      <FoodFormModal
        mode={formMode}
        onClose={() => setFormMode(null)}
        onSave={upsertTrackedFood}
        onDelete={deleteTrackedFood}
      />

      <QuantityPickerModal
        mode={qtyMode}
        onClose={() => setQtyMode(null)}
        onAddLog={logFoodFromItem}
        onUpdateLogQuantity={updateLogEntryQuantity}
        onDeleteLog={deleteLogEntry}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 12 },
  headerCard: { gap: 10 },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextCol: { flex: 1, gap: 2 },
  titleRow: { alignItems: 'center', gap: 7 },
  title: { fontSize: 15.5, fontWeight: '800' },
  subtitle: { fontSize: 11.5, fontWeight: '600' },
  headerActionsRow: {
    alignItems: 'center',
    gap: 8,
  },
  scanIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  createBtnText: { fontSize: 12, fontWeight: '800' },
  searchWrap: {
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  filterRow: { gap: 7 },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 11.5 },
  listStack: { gap: 8 },
  foodCard: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  foodBody: { flex: 1, gap: 5 },
  foodName: { fontSize: 14, fontWeight: '800' },
  badgesRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  metaPillText: { fontSize: 10.5, fontWeight: '700' },
  brandText: { fontSize: 10.5, fontWeight: '600', maxWidth: 110 },
  barcodePill: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  barcodeText: { fontSize: 9.5, fontWeight: '600' },
  tagPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagPillText: { fontSize: 9.5, fontWeight: '800' },
  macroLine: { fontSize: 11.5, fontWeight: '700' },
  quickLogBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyDesc: { fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
});
