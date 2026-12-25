import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  BookOpen,
  ClipboardList,
  ScanBarcode,
  ScanText,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import { BarcodeScannerView } from './BarcodeScannerView';
import { OcrLabelScannerView } from './OcrLabelScannerView';
import { FoodFormModal, type FoodFormMode } from './FoodFormModal';
import {
  QuantityPickerModal,
  type QuantityPickerMode,
} from './QuantityPickerModal';
import type { ParsedNutritionLabel } from '../../utils/ocr/types';
import type { MealType, TrackedFoodItem } from '../../types/models';

export type ScanModeId = 'barcode' | 'ocr';

interface ScanHubViewProps {
  isActive: boolean;
  onNavigateToLog: () => void;
  onNavigateToFoods: () => void;
}

export const ScanHubView: React.FC<ScanHubViewProps> = ({
  isActive,
  onNavigateToLog,
  onNavigateToFoods,
}) => {
  const { palette } = useTheme();
  const { rowDirection, t } = useI18n();
  const {
    activeLogDate,
    upsertTrackedFood,
    deleteTrackedFood,
    logFoodFromItem,
    updateLogEntryQuantity,
    deleteLogEntry,
  } = useAppData();

  const [mode, setMode] = useState<ScanModeId>('barcode');
  const [pendingBarcode, setPendingBarcode] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<FoodFormMode>(null);
  const [qtyMode, setQtyMode] = useState<QuantityPickerMode>(null);

  const handleSelectMode = (next: ScanModeId) => {
    Haptics.selectionAsync().catch(() => {});
    setMode(next);
  };

  const handleSendBarcodeToOcr = (barcode: string) => {
    Haptics.selectionAsync().catch(() => {});
    setPendingBarcode(barcode);
    setMode('ocr');
  };

  const handleOpenFoodFormWithParsed = (
    parsed: ParsedNutritionLabel,
    barcode: string | null
  ) => {
    Haptics.selectionAsync().catch(() => {});
    setFormMode({
      kind: 'create',
      barcode,
      initialServingSize: parsed.servingSize.value,
      initialServingUnit: parsed.servingUnit.value,
      initialCalories: parsed.calories.value,
      initialProteinGrams: parsed.proteinGrams.value,
      initialCarbsGrams: parsed.carbsGrams.value,
      initialFatGrams: parsed.fatGrams.value,
      initialMicronutrients: parsed.micronutrientsValue,
    });
  };

  const handleSavedAndContinue = (food: TrackedFoodItem, mealType?: MealType) => {
    setFormMode(null);
    setPendingBarcode(null);
    setQtyMode({
      kind: 'add',
      food,
      mealType: mealType ?? 'lunch',
      logDateISO: activeLogDate,
    });
  };

  return (
    <View style={styles.root}>
      {/* Segmented Mode Switch: Barcode <-> Label OCR */}
      <View
        style={[
          styles.modeSwitch,
          {
            flexDirection: rowDirection,
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
        ]}
      >
        <Pressable
          onPress={() => handleSelectMode('barcode')}
          style={[
            styles.modeBtn,
            {
              flexDirection: rowDirection,
              backgroundColor:
                mode === 'barcode' ? palette.primaryBg : 'transparent',
            },
          ]}
        >
          <ScanBarcode
            size={15}
            strokeWidth={mode === 'barcode' ? 2.3 : 1.9}
            color={
              mode === 'barcode' ? palette.primaryText : palette.textSecondary
            }
          />
          <Text
            style={[
              styles.modeText,
              {
                color:
                  mode === 'barcode'
                    ? palette.primaryText
                    : palette.textSecondary,
                fontWeight: mode === 'barcode' ? '800' : '600',
              },
            ]}
          >
            {t.nutrition.scan.tabBarcode}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleSelectMode('ocr')}
          style={[
            styles.modeBtn,
            {
              flexDirection: rowDirection,
              backgroundColor:
                mode === 'ocr' ? palette.primaryBg : 'transparent',
            },
          ]}
        >
          <ScanText
            size={15}
            strokeWidth={mode === 'ocr' ? 2.3 : 1.9}
            color={mode === 'ocr' ? palette.primaryText : palette.textSecondary}
          />
          <Text
            style={[
              styles.modeText,
              {
                color:
                  mode === 'ocr' ? palette.primaryText : palette.textSecondary,
                fontWeight: mode === 'ocr' ? '800' : '600',
              },
            ]}
          >
            {t.nutrition.scan.tabOcr}
          </Text>
        </Pressable>
      </View>

      {/* Quick Jump Strip */}
      <View style={[styles.quickRow, { flexDirection: rowDirection }]}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onNavigateToLog();
          }}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <ClipboardList size={13} color={palette.textSecondary} />
          <Text style={[styles.quickText, { color: palette.textSecondary }]}>
            {t.nutrition.scan.jumpToLog}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onNavigateToFoods();
          }}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <BookOpen size={13} color={palette.textSecondary} />
          <Text style={[styles.quickText, { color: palette.textSecondary }]}>
            {t.nutrition.scan.jumpToFoods}
          </Text>
        </Pressable>
      </View>

      {/* Active Mode View */}
      {mode === 'barcode' ? (
        <BarcodeScannerView
          isActive={isActive && mode === 'barcode'}
          onLogFood={(food) =>
            setQtyMode({
              kind: 'add',
              food,
              mealType: 'lunch',
              logDateISO: activeLogDate,
            })
          }
          onEditFood={(food) => setFormMode({ kind: 'edit', food })}
          onAddManualBarcode={(barcode) =>
            setFormMode({ kind: 'create', barcode })
          }
          onSendBarcodeToOcr={handleSendBarcodeToOcr}
        />
      ) : (
        <OcrLabelScannerView
          isActive={isActive && mode === 'ocr'}
          pendingBarcode={pendingBarcode}
          onClearPendingBarcode={() => setPendingBarcode(null)}
          onOpenFoodFormWithParsed={handleOpenFoodFormWithParsed}
        />
      )}

      {/* Food Form Modal (supports barcode + OCR prefill + save & log flow) */}
      <FoodFormModal
        mode={formMode}
        onClose={() => setFormMode(null)}
        onSave={upsertTrackedFood}
        onDelete={deleteTrackedFood}
        onSavedAndContinue={handleSavedAndContinue}
      />

      {/* Quantity Picker Modal (direct metric logging after scan or save) */}
      <QuantityPickerModal
        mode={qtyMode}
        onClose={() => setQtyMode(null)}
        onAddEntry={async (food, quantity, mealType, logDateISO) => {
          await logFoodFromItem({ food, quantity, mealType, logDateISO });
        }}
        onUpdateEntry={updateLogEntryQuantity}
        onDeleteEntry={deleteLogEntry}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  modeSwitch: {
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modeText: {
    fontSize: 13,
  },
  quickRow: {
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
