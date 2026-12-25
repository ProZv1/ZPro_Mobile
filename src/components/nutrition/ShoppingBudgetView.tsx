import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Check,
  Home,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { SurfaceCard } from '../common/SurfaceCard';
import {
  computeBudgetSummary,
  formatNum,
  hasArabicText,
} from '../../utils/nutritionUtils';
import type { NutritionShoppingItem } from '../../types/models';

type ShopFilter = 'all' | 'to_buy' | 'in_stock' | 'purchased';

interface ShopEditorState {
  mode: 'add' | 'edit';
  item?: NutritionShoppingItem;
}

export const ShoppingBudgetView: React.FC = () => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const insets = useSafeAreaInsets();
  const {
    state,
    updateNutritionPlanMeta,
    toggleShoppingItemPurchased,
    updateShoppingItem,
    addShoppingItem,
    deleteShoppingItem,
  } = useAppData();

  const plan = state.nutrition;
  const budget = useMemo(() => computeBudgetSummary(plan), [plan]);

  // Net cost excluding items marked as inHomeStock
  const netToBuyCost = useMemo(() => {
    let sum = 0;
    for (const item of plan.shoppingList) {
      if (item.inHomeStock || item.purchased) continue;
      sum +=
        Math.max(0, Number(item.buyQuantity) || 0) *
        Math.max(0, Number(item.unitPrice) || 0);
    }
    return sum;
  }, [plan.shoppingList]);

  const inStockCount = useMemo(
    () => plan.shoppingList.filter((i) => i.inHomeStock).length,
    [plan.shoppingList]
  );

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [capDraft, setCapDraft] = useState(String(plan.budgetCap));
  const [currencyDraft, setCurrencyDraft] = useState(plan.currency);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [editor, setEditor] = useState<ShopEditorState | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [catDraft, setCatDraft] = useState('');
  const [qtyDraft, setQtyDraft] = useState('1');
  const [unitDraft, setUnitDraft] = useState('جم');
  const [priceDraft, setPriceDraft] = useState('0');
  const [notesDraft, setNotesDraft] = useState('');

  const capPct = useMemo(() => {
    const cap = Math.max(1, plan.budgetCap);
    return Math.min(100, (budget.totalCost / cap) * 100);
  }, [budget.totalCost, plan.budgetCap]);

  const barStyle = useAnimatedStyle(() => ({
    width: withTiming(`${capPct}%`, {
      duration: 360,
      easing: Easing.out(Easing.cubic),
    }),
  }));

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plan.shoppingList.filter((item) => {
      if (filter === 'to_buy' && (item.purchased || item.inHomeStock)) return false;
      if (filter === 'in_stock' && !item.inHomeStock) return false;
      if (filter === 'purchased' && !item.purchased) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [plan.shoppingList, query, filter]);

  const openAddModal = () => {
    Haptics.selectionAsync().catch(() => {});
    setNameDraft('');
    setCatDraft('Groceries');
    setQtyDraft('1');
    setUnitDraft('كجم');
    setPriceDraft('0');
    setNotesDraft('');
    setEditor({ mode: 'add' });
  };

  const openEditModal = (item: NutritionShoppingItem) => {
    Haptics.selectionAsync().catch(() => {});
    setNameDraft(item.name);
    setCatDraft(item.category);
    setQtyDraft(String(item.buyQuantity));
    setUnitDraft(item.unit);
    setPriceDraft(String(item.unitPrice));
    setNotesDraft(item.notes ?? '');
    setEditor({ mode: 'edit', item });
  };

  const handleSaveSettings = () => {
    const nextCap = Math.max(0, Number(capDraft.replace(/[^0-9.]/g, '')) || 0);
    const nextCurr = currencyDraft.trim() || plan.currency;
    updateNutritionPlanMeta({ budgetCap: nextCap, currency: nextCurr });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setSettingsOpen(false);
  };

  const handleSaveItem = () => {
    const cleanName = nameDraft.trim();
    if (!cleanName || !editor) return;
    const buyQuantity = Math.max(0, Number(qtyDraft.replace(/[^0-9.]/g, '')) || 0);
    const unitPrice = Math.max(0, Number(priceDraft.replace(/[^0-9.]/g, '')) || 0);
    const category = catDraft.trim() || 'Groceries';
    const unit = unitDraft.trim() || 'unit';

    if (editor.mode === 'add') {
      addShoppingItem({
        name: cleanName,
        category,
        unit,
        buyQuantity,
        unitPrice,
        notes: notesDraft.trim(),
        inHomeStock: false,
      });
    } else if (editor.item) {
      updateShoppingItem(editor.item.id, {
        name: cleanName,
        category,
        unit,
        buyQuantity,
        unitPrice,
        notes: notesDraft.trim(),
      });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setEditor(null);
  };

  const confirmDelete = (item: NutritionShoppingItem) => {
    Alert.alert(
      t.nutrition.budget.deleteShopTitle,
      t.nutrition.budget.deleteShopBody.replace('{name}', item.name),
      [
        { text: t.nutrition.ocr.cancelBtn, style: 'cancel' },
        {
          text: t.nutrition.foodForm.deleteBtn,
          style: 'destructive',
          onPress: () => {
            deleteShoppingItem(item.id);
            setEditor(null);
          },
        },
      ]
    );
  };

  const filters: Array<{ id: ShopFilter; label: string; count: number }> = [
    { id: 'all', label: t.nutrition.foods.filterAll, count: plan.shoppingList.length },
    {
      id: 'to_buy',
      label: t.nutrition.budget.filterToBuy,
      count: plan.shoppingList.filter((i) => !i.purchased && !i.inHomeStock).length,
    },
    { id: 'in_stock', label: t.nutrition.budget.filterInStock, count: inStockCount },
    {
      id: 'purchased',
      label: t.nutrition.budget.filterPurchased,
      count: budget.purchasedItems,
    },
  ];

  return (
    <View style={styles.root}>
      {/* Budget Summary Card */}
      <SurfaceCard padding={14} style={styles.summaryCard}>
        <View style={[styles.summaryHeader, { flexDirection: rowDirection }]}>
          <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
            <Wallet size={16} color={palette.textPrimary} />
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {t.nutrition.budget.budgetTitle}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setCapDraft(String(plan.budgetCap));
              setCurrencyDraft(plan.currency);
              setSettingsOpen((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.editCapBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Pencil size={12} color={palette.textPrimary} />
            <Text style={[styles.editCapText, { color: palette.textPrimary }]}>
              {t.nutrition.budget.editCapBtn}
            </Text>
          </Pressable>
        </View>

        {settingsOpen && (
          <View
            style={[
              styles.settingsBox,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.settingsRow, { flexDirection: rowDirection }]}>
              <View style={styles.settingCol}>
                <Text style={[styles.settingLabel, { color: palette.textSecondary }]}>
                  {t.nutrition.budget.budgetCapLabel}
                </Text>
                <TextInput
                  value={capDraft}
                  onChangeText={setCapDraft}
                  keyboardType="decimal-pad"
                  style={[
                    styles.settingInput,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
              </View>
              <View style={styles.settingColSmall}>
                <Text style={[styles.settingLabel, { color: palette.textSecondary }]}>
                  {t.nutrition.budget.currencyLabel}
                </Text>
                <TextInput
                  value={currencyDraft}
                  onChangeText={setCurrencyDraft}
                  style={[
                    styles.settingInput,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>
            <Pressable
              onPress={handleSaveSettings}
              style={[styles.saveCapBtn, { backgroundColor: palette.primaryBg }]}
            >
              <Text style={[styles.saveCapText, { color: palette.primaryText }]}>
                {t.nutrition.budget.saveCapBtn}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={[styles.costRow, { flexDirection: rowDirection }]}>
          <Text style={[styles.costBig, { color: palette.textPrimary }]}>
            {formatNum(Math.round(budget.totalCost))} {plan.currency}
          </Text>
          <Text style={[styles.capText, { color: palette.textSecondary }]}>
            / {formatNum(Math.round(plan.budgetCap))} {plan.currency}
          </Text>
        </View>

        <View style={[styles.barTrack, { backgroundColor: palette.surface }]}>
          <Animated.View
            style={[styles.barFill, { backgroundColor: palette.primaryBg }, barStyle]}
          />
        </View>

        <View style={[styles.metaRow, { flexDirection: rowDirection }]}>
          <Text style={[styles.metaText, { color: palette.textSecondary }]}>
            {budget.isUnderCap
              ? `${t.nutrition.budget.underCapLabel}: ${formatNum(Math.round(budget.remainingUnderCap))} ${plan.currency}`
              : `${t.nutrition.budget.overCapLabel}: ${formatNum(Math.round(Math.abs(budget.remainingUnderCap)))} ${plan.currency}`}
          </Text>
          <Text style={[styles.metaText, { color: palette.textPrimary }]}>
            {t.nutrition.budget.netToBuyLabel}: {formatNum(Math.round(netToBuyCost))}{' '}
            {plan.currency}
          </Text>
        </View>
      </SurfaceCard>

      {/* Shopping Checklist Header & Controls */}
      <SurfaceCard padding={14} style={styles.listCard}>
        <View style={[styles.listHeader, { flexDirection: rowDirection }]}>
          <View style={[styles.titleWrap, { flexDirection: rowDirection }]}>
            <ShoppingBag size={16} color={palette.textPrimary} />
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              {t.nutrition.budget.shoppingTitle}
            </Text>
          </View>
          <Pressable
            onPress={openAddModal}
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
              {t.nutrition.budget.addItemBtn}
            </Text>
          </Pressable>
        </View>

        {/* Search */}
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
            placeholder={t.nutrition.budget.searchShopPlaceholder}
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

        {/* Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter(f.id);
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
                    styles.filterText,
                    { color: active ? palette.primaryText : palette.textPrimary },
                  ]}
                >
                  {f.label} ({f.count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Items */}
        <View style={styles.itemsList}>
          {filteredItems.map((item) => {
            const lineCost = Math.max(0, item.buyQuantity) * Math.max(0, item.unitPrice);
            return (
              <View
                key={item.id}
                style={[
                  styles.shopRow,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: item.purchased ? 0.68 : 1,
                  },
                ]}
              >
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    toggleShoppingItemPurchased(item.id);
                  }}
                  style={[
                    styles.checkBox,
                    {
                      backgroundColor: item.purchased
                        ? palette.primaryBg
                        : palette.card,
                      borderColor: item.purchased
                        ? palette.primaryBg
                        : palette.borderStrong,
                    },
                  ]}
                >
                  {item.purchased && (
                    <Check size={13} strokeWidth={2.8} color={palette.primaryText} />
                  )}
                </Pressable>

                <Pressable
                  onPress={() => openEditModal(item)}
                  style={styles.shopInfo}
                >
                  <Text
                    style={[
                      styles.shopName,
                      {
                        color: palette.textPrimary,
                        textDecorationLine: item.purchased ? 'line-through' : 'none',
                        textAlign: hasArabicText(item.name) ? 'right' : textAlign,
                      },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <Text style={[styles.shopMeta, { color: palette.textSecondary, textAlign }]}>
                    {item.buyQuantity} {item.unit} · {formatNum(Math.round(lineCost))}{' '}
                    {plan.currency}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    updateShoppingItem(item.id, { inHomeStock: !item.inHomeStock });
                  }}
                  style={[
                    styles.stockBtn,
                    {
                      backgroundColor: item.inHomeStock
                        ? palette.primaryBg
                        : palette.card,
                      borderColor: item.inHomeStock
                        ? palette.primaryBg
                        : palette.borderStrong,
                    },
                  ]}
                  accessibilityLabel={t.nutrition.budget.inStockToggle}
                >
                  <Home
                    size={13}
                    color={
                      item.inHomeStock ? palette.primaryText : palette.textSecondary
                    }
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      </SurfaceCard>

      {/* Add / Edit Shopping Item Modal */}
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
                    ? t.nutrition.budget.addItemBtn
                    : t.nutrition.budget.editItemTitle}
                </Text>
                <Pressable onPress={() => setEditor(null)} hitSlop={8}>
                  <X size={18} color={palette.textSecondary} />
                </Pressable>
              </View>

              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder={t.nutrition.budget.itemNamePlaceholder}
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

              <View style={[styles.twoCol, { flexDirection: rowDirection }]}>
                <TextInput
                  value={qtyDraft}
                  onChangeText={setQtyDraft}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.budget.qtyLabel}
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
                  value={unitDraft}
                  onChangeText={setUnitDraft}
                  placeholder={t.nutrition.foodForm.unitLabel}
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
                  value={priceDraft}
                  onChangeText={setPriceDraft}
                  keyboardType="decimal-pad"
                  placeholder={t.nutrition.budget.priceLabel}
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
                  value={catDraft}
                  onChangeText={setCatDraft}
                  placeholder={t.nutrition.budget.categoryLabel}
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
                {editor.mode === 'edit' && editor.item && (
                  <Pressable
                    onPress={() => confirmDelete(editor.item!)}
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
                  onPress={handleSaveItem}
                  style={[
                    styles.saveItemBtn,
                    { backgroundColor: palette.primaryBg },
                  ]}
                >
                  <Text style={[styles.saveItemText, { color: palette.primaryText }]}>
                    {t.nutrition.budget.saveItemBtn}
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
  summaryCard: { gap: 10 },
  summaryHeader: { alignItems: 'center', justifyContent: 'space-between' },
  titleWrap: { alignItems: 'center', gap: 7 },
  title: { fontSize: 15, fontWeight: '800' },
  editCapBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  editCapText: { fontSize: 11.5, fontWeight: '700' },
  settingsBox: { padding: 10, borderRadius: 12, borderWidth: 1, gap: 8 },
  settingsRow: { gap: 8 },
  settingCol: { flex: 2, gap: 4 },
  settingColSmall: { flex: 1, gap: 4 },
  settingLabel: { fontSize: 11, fontWeight: '700' },
  settingInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
  },
  saveCapBtn: { alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  saveCapText: { fontSize: 12.5, fontWeight: '800' },
  costRow: { alignItems: 'baseline', gap: 6 },
  costBig: { fontSize: 24, fontWeight: '900' },
  capText: { fontSize: 14, fontWeight: '700' },
  barTrack: { height: 9, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  metaRow: { alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  metaText: { fontSize: 11.5, fontWeight: '700' },
  listCard: { gap: 10 },
  listHeader: { alignItems: 'center', justifyContent: 'space-between' },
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
  filterRow: { gap: 7 },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontSize: 11.5, fontWeight: '700' },
  itemsList: { gap: 7 },
  shopRow: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopInfo: { flex: 1, gap: 2 },
  shopName: { fontSize: 13.5, fontWeight: '700' },
  shopMeta: { fontSize: 11.5, fontWeight: '600' },
  stockBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  saveItemBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveItemText: { fontSize: 13.5, fontWeight: '800' },
});
