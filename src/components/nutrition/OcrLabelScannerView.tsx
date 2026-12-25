import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  Camera,
  ClipboardPaste,
  FileText,
  ImagePlus,
  Info,
  ScanBarcode,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { OcrRawTextModal } from './OcrRawTextModal';
import {
  buildManualPasteOcrResult,
  disposePreprocessedImage,
  isOnDeviceMlKitAvailable,
  OcrAdapterError,
  parseNutritionLabel,
  preprocessLabelImage,
  recognizeLabelTextOnDevice,
  type FieldConfidence,
  type OcrRecognitionResult,
  type ParsedNutritionLabel,
  type PreprocessedImageResult,
} from '../../utils/ocr';

interface OcrLabelScannerViewProps {
  isActive: boolean;
  pendingBarcode: string | null;
  onClearPendingBarcode: () => void;
  onOpenFoodFormWithParsed: (
    parsed: ParsedNutritionLabel,
    barcode: string | null
  ) => void;
}

type ProcessingStage = 'idle' | 'preprocessing' | 'recognizing' | 'parsing';

export const OcrLabelScannerView: React.FC<OcrLabelScannerViewProps> = ({
  isActive,
  pendingBarcode,
  onClearPendingBarcode,
  onOpenFoodFormWithParsed,
}) => {
  const { palette } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();

  const [permission, requestPermission] = useCameraPermissions();
  const [appIsForeground, setAppIsForeground] = useState(
    AppState.currentState === 'active'
  );
  const cameraRef = useRef<CameraView | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteDraft, setPasteDraft] = useState('');

  const [stage, setStage] = useState<ProcessingStage>('idle');
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [preprocessedRef, setPreprocessedRef] =
    useState<PreprocessedImageResult | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [ocrResult, setOcrResult] = useState<OcrRecognitionResult | null>(null);
  const [parsed, setParsed] = useState<ParsedNutritionLabel | null>(null);
  const [rawModalOpen, setRawModalOpen] = useState(false);

  const mlkitLinked = isOnDeviceMlKitAvailable();

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setAppIsForeground(next === 'active');
    });
    return () => sub.remove();
  }, []);

  // Dispose temp JPEG when unmounting
  useEffect(() => {
    return () => {
      disposePreprocessedImage(preprocessedRef).catch(() => {});
    };
  }, [preprocessedRef]);

  const runImageOcrPipeline = useCallback(
    async (uri: string, width?: number, height?: number) => {
      setErrorBanner(null);
      setOcrResult(null);
      setParsed(null);

      try {
        setStage('preprocessing');
        const processed = await preprocessLabelImage(uri, width, height);
        setPreprocessedRef((prev) => {
          if (prev && prev.uri !== processed.uri) {
            disposePreprocessedImage(prev).catch(() => {});
          }
          return processed;
        });
        setPreviewUri(processed.uri);

        setStage('recognizing');
        const recognized = await recognizeLabelTextOnDevice(processed.uri);

        setStage('parsing');
        const parsedLabel = parseNutritionLabel(recognized);
        setOcrResult(recognized);
        setParsed(parsedLabel);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      } catch (err) {
        if (err instanceof OcrAdapterError) {
          if (err.code === 'NOT_LINKED') {
            setErrorBanner(t.nutrition.ocr.mlkitUnavailableMsg);
            setPasteOpen(true);
          } else if (err.code === 'EMPTY_TEXT') {
            setErrorBanner(t.nutrition.ocr.emptyTextMsg);
          } else {
            setErrorBanner(err.message);
          }
        } else {
          setErrorBanner(t.nutrition.ocr.genericErrorMsg);
        }
      } finally {
        setStage('idle');
      }
    },
    [t]
  );

  const handleOpenCamera = async () => {
    Haptics.selectionAsync().catch(() => {});
    if (!permission?.granted) {
      const next = await requestPermission();
      if (!next.granted) return;
    }
    setPasteOpen(false);
    setCameraOpen(true);
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        skipProcessing: false,
      });
      setCameraOpen(false);
      if (photo?.uri) {
        await runImageOcrPipeline(photo.uri, photo.width, photo.height);
      }
    } catch {
      setCameraOpen(false);
      setErrorBanner(t.nutrition.ocr.genericErrorMsg);
    }
  };

  const handlePickGallery = async () => {
    Haptics.selectionAsync().catch(() => {});
    setCameraOpen(false);
    setErrorBanner(null);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.95,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];
        await runImageOcrPipeline(asset.uri, asset.width, asset.height);
      }
    } catch {
      setErrorBanner(t.nutrition.ocr.genericErrorMsg);
    }
  };

  const handleParsePastedText = () => {
    const cleaned = pasteDraft.trim();
    if (!cleaned) {
      setErrorBanner(t.nutrition.ocr.emptyTextMsg);
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setErrorBanner(null);
    setStage('parsing');
    const result = buildManualPasteOcrResult(cleaned);
    const parsedLabel = parseNutritionLabel(result);
    setOcrResult(result);
    setParsed(parsedLabel);
    setStage('idle');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const renderConfidenceChip = (conf: FieldConfidence) => {
    const label =
      conf === 'high'
        ? t.nutrition.ocr.confHigh
        : conf === 'medium'
          ? t.nutrition.ocr.confMed
          : conf === 'low'
            ? t.nutrition.ocr.confLow
            : t.nutrition.ocr.confMissing;

    const strong = conf === 'high';
    return (
      <View
        style={[
          styles.confChip,
          {
            backgroundColor: strong ? palette.primaryBg : palette.surface,
            borderColor: strong ? palette.primaryBg : palette.border,
          },
        ]}
      >
        <Text
          style={[
            styles.confText,
            { color: strong ? palette.primaryText : palette.textSecondary },
          ]}
        >
          {label}
        </Text>
      </View>
    );
  };

  const stageLabel =
    stage === 'preprocessing'
      ? t.nutrition.ocr.stagePreprocessing
      : stage === 'recognizing'
        ? t.nutrition.ocr.stageRecognizing
        : t.nutrition.ocr.stageParsing;

  const reviewFields = parsed
    ? [
        {
          label: t.nutrition.foodForm.servingSizeLabel,
          value:
            parsed.servingSize.value !== null
              ? `${parsed.servingSize.value} ${parsed.servingUnit.value ?? 'جم'}`
              : '—',
          confidence: parsed.servingSize.confidence,
        },
        {
          label: t.nutrition.rings.calories,
          value:
            parsed.calories.value !== null ? `${parsed.calories.value} kcal` : '—',
          confidence: parsed.calories.confidence,
        },
        {
          label: t.nutrition.rings.protein,
          value:
            parsed.proteinGrams.value !== null
              ? `${parsed.proteinGrams.value} جم`
              : '—',
          confidence: parsed.proteinGrams.confidence,
        },
        {
          label: t.nutrition.rings.carbs,
          value:
            parsed.carbsGrams.value !== null
              ? `${parsed.carbsGrams.value} جم`
              : '—',
          confidence: parsed.carbsGrams.confidence,
        },
        {
          label: t.nutrition.rings.fat,
          value:
            parsed.fatGrams.value !== null ? `${parsed.fatGrams.value} جم` : '—',
          confidence: parsed.fatGrams.confidence,
        },
      ]
    : [];

  const detectedMicros = parsed
    ? (
        [
          { key: 'fiberGrams', label: t.nutrition.foodForm.fiber, unit: 'جم' },
          { key: 'sugarGrams', label: t.nutrition.foodForm.sugar, unit: 'جم' },
          { key: 'sodiumMg', label: t.nutrition.foodForm.sodium, unit: 'mg' },
          { key: 'potassiumMg', label: t.nutrition.foodForm.potassium, unit: 'mg' },
          { key: 'vitaminAMcg', label: t.nutrition.foodForm.vitaminA, unit: 'mcg' },
          { key: 'vitaminCMg', label: t.nutrition.foodForm.vitaminC, unit: 'mg' },
          { key: 'calciumMg', label: t.nutrition.foodForm.calcium, unit: 'mg' },
          { key: 'ironMg', label: t.nutrition.foodForm.iron, unit: 'mg' },
        ] as const
      ).filter((item) => parsed.micronutrients[item.key].value !== null)
    : [];

  return (
    <View style={styles.root}>
      {/* Attached Pending Barcode Pill */}
      {pendingBarcode && (
        <View
          style={[
            styles.barcodeAttachBanner,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.card,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <View style={[styles.barcodeAttachLeft, { flexDirection: rowDirection }]}>
            <ScanBarcode size={15} color={palette.textPrimary} />
            <Text style={[styles.barcodeAttachText, { color: palette.textPrimary }]}>
              {t.nutrition.ocr.attachedBarcodeLabel}: {pendingBarcode}
            </Text>
          </View>
          <Pressable onPress={onClearPendingBarcode} hitSlop={8}>
            <X size={15} color={palette.textSecondary} />
          </Pressable>
        </View>
      )}

      {/* Runtime ML Kit Status Note */}
      {!mlkitLinked && (
        <View
          style={[
            styles.infoBanner,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <Info size={15} color={palette.textSecondary} />
          <Text style={[styles.infoBannerText, { color: palette.textSecondary, textAlign }]}>
            {t.nutrition.ocr.mlkitHintBanner}
          </Text>
        </View>
      )}

      {/* Capture / Import / Paste Controls Card */}
      <SurfaceCard padding={14} style={styles.captureCard}>
        <Text style={[styles.cardTitle, { color: palette.textPrimary, textAlign }]}>
          {t.nutrition.ocr.title}
        </Text>
        <Text style={[styles.cardDesc, { color: palette.textSecondary, textAlign }]}>
          {t.nutrition.ocr.subtitle}
        </Text>

        <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
          <Pressable
            onPress={handleOpenCamera}
            style={({ pressed }) => [
              styles.sourceBtn,
              {
                backgroundColor: palette.primaryBg,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <Camera size={16} color={palette.primaryText} />
            <Text style={[styles.sourceBtnText, { color: palette.primaryText }]}>
              {t.nutrition.ocr.takePhotoBtn}
            </Text>
          </Pressable>

          <Pressable
            onPress={handlePickGallery}
            style={({ pressed }) => [
              styles.sourceBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
                borderWidth: 1,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <ImagePlus size={16} color={palette.textPrimary} />
            <Text style={[styles.sourceBtnText, { color: palette.textPrimary }]}>
              {t.nutrition.ocr.galleryBtn}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setCameraOpen(false);
              setPasteOpen((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.sourceBtn,
              {
                backgroundColor: pasteOpen ? palette.primaryBg : palette.surface,
                borderColor: pasteOpen ? palette.primaryBg : palette.borderStrong,
                borderWidth: 1,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <ClipboardPaste
              size={16}
              color={pasteOpen ? palette.primaryText : palette.textPrimary}
            />
            <Text
              style={[
                styles.sourceBtnText,
                { color: pasteOpen ? palette.primaryText : palette.textPrimary },
              ]}
            >
              {t.nutrition.ocr.pasteBtn}
            </Text>
          </Pressable>
        </View>

        {/* Live Camera Framing Guide for Nutrition Labels */}
        {cameraOpen && isActive && appIsForeground && (
          <View style={styles.cameraWrap}>
            <CameraView ref={cameraRef} style={styles.cameraView} facing="back" />
            <View style={styles.cameraGuideOverlay} pointerEvents="none">
              <View style={[styles.labelFrame, { borderColor: palette.textPrimary }]} />
              <Text style={[styles.guideText, { color: palette.textPrimary }]}>
                {t.nutrition.ocr.frameGuideText}
              </Text>
            </View>
            <View style={[styles.cameraFooter, { flexDirection: rowDirection }]}>
              <Pressable
                onPress={() => setCameraOpen(false)}
                style={[
                  styles.camCancelBtn,
                  { backgroundColor: palette.overlay, borderColor: palette.borderStrong },
                ]}
              >
                <Text style={[styles.camCancelText, { color: palette.textPrimary }]}>
                  {t.nutrition.ocr.cancelBtn}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleCapturePhoto}
                style={[styles.shutterBtn, { backgroundColor: palette.primaryBg }]}
              >
                <Camera size={20} color={palette.primaryText} />
              </Pressable>
              <View style={styles.camSpacer} />
            </View>
          </View>
        )}

        {/* Paste Raw Text Area */}
        {pasteOpen && (
          <View style={styles.pasteBox}>
            <TextInput
              multiline
              value={pasteDraft}
              onChangeText={setPasteDraft}
              placeholder={t.nutrition.ocr.pastePlaceholder}
              placeholderTextColor={palette.textMuted}
              style={[
                styles.pasteInput,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  color: palette.textPrimary,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            />
            <Pressable
              onPress={handleParsePastedText}
              style={({ pressed }) => [
                styles.parseBtn,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <Sparkles size={15} color={palette.primaryText} />
              <Text style={[styles.parseBtnText, { color: palette.primaryText }]}>
                {t.nutrition.ocr.parseNowBtn}
              </Text>
            </Pressable>
          </View>
        )}
      </SurfaceCard>

      {/* Processing Indicator */}
      {stage !== 'idle' && (
        <SurfaceCard padding={16} style={styles.loadingCard}>
          <ActivityIndicator size="small" color={palette.textPrimary} />
          <Text style={[styles.loadingText, { color: palette.textPrimary }]}>
            {stageLabel}
          </Text>
        </SurfaceCard>
      )}

      {/* Error / Fallback Banner */}
      {errorBanner && (
        <View
          style={[
            styles.errorBanner,
            {
              flexDirection: rowDirection,
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <AlertTriangle size={15} color={palette.textPrimary} />
          <Text style={[styles.errorText, { color: palette.textPrimary, textAlign }]}>
            {errorBanner}
          </Text>
        </View>
      )}

      {/* Thumbnail Preview */}
      {previewUri && (
        <SurfaceCard padding={10} style={styles.previewCard}>
          <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />
        </SurfaceCard>
      )}

      {/* Parsed Review Card */}
      {parsed && (
        <SurfaceCard padding={14} style={styles.reviewCard}>
          <View style={[styles.reviewHeader, { flexDirection: rowDirection }]}>
            <Text style={[styles.reviewTitle, { color: palette.textPrimary }]}>
              {t.nutrition.ocr.reviewTitle}
            </Text>
            <View
              style={[
                styles.countPill,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.countPillText, { color: palette.textSecondary }]}>
                {parsed.extractedFieldCount} {t.nutrition.ocr.fieldsFoundLabel}
              </Text>
            </View>
          </View>

          {/* Notices (kJ->kcal, Salt->Sodium, per serving, macro mismatch) */}
          {parsed.notices.map((noteKey) => (
            <View
              key={noteKey}
              style={[
                styles.noticePill,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <AlertTriangle size={13} color={palette.textPrimary} />
              <Text style={[styles.noticeText, { color: palette.textPrimary, textAlign }]}>
                {t.nutrition.ocr.notices[noteKey]}
              </Text>
            </View>
          ))}

          {/* Core Macro Fields */}
          <View style={styles.fieldsList}>
            {reviewFields.map((item) => (
              <View
                key={item.label}
                style={[
                  styles.fieldRow,
                  {
                    flexDirection: rowDirection,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  {item.label}
                </Text>
                <View style={[styles.fieldRight, { flexDirection: rowDirection }]}>
                  <Text style={[styles.fieldValue, { color: palette.textPrimary }]}>
                    {item.value}
                  </Text>
                  {renderConfidenceChip(item.confidence)}
                </View>
              </View>
            ))}
          </View>

          {/* Detected Micronutrients */}
          {detectedMicros.length > 0 && (
            <View style={styles.microSection}>
              <Text style={[styles.microTitle, { color: palette.textSecondary, textAlign }]}>
                {t.nutrition.ocr.detectedMicrosTitle}
              </Text>
              <View style={[styles.microWrap, { flexDirection: rowDirection }]}>
                {detectedMicros.map((m) => (
                  <View
                    key={m.key}
                    style={[
                      styles.microChip,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.microChipText, { color: palette.textPrimary }]}>
                      {m.label}: {parsed.micronutrients[m.key].value} {m.unit}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Review & Save / View Raw OCR Actions */}
          <View style={styles.reviewActions}>
            <Pressable
              onPress={() => onOpenFoodFormWithParsed(parsed, pendingBarcode)}
              style={({ pressed }) => [
                styles.primaryCta,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.primaryBg,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <Sparkles size={15} color={palette.primaryText} />
              <Text style={[styles.primaryCtaText, { color: palette.primaryText }]}>
                {t.nutrition.ocr.saveToFormBtn}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setRawModalOpen(true)}
              style={({ pressed }) => [
                styles.secondaryCta,
                {
                  flexDirection: rowDirection,
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <FileText size={15} color={palette.textPrimary} />
              <Text style={[styles.secondaryCtaText, { color: palette.textPrimary }]}>
                {t.nutrition.ocr.viewRawBtn}
              </Text>
            </Pressable>
          </View>
        </SurfaceCard>
      )}

      <OcrRawTextModal
        visible={rawModalOpen}
        ocrResult={ocrResult}
        parsed={parsed}
        onClose={() => setRawModalOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  barcodeAttachBanner: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  barcodeAttachLeft: {
    alignItems: 'center',
    gap: 7,
  },
  barcodeAttachText: {
    fontSize: 12,
    fontWeight: '700',
  },
  infoBanner: {
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
  captureCard: {
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  actionRow: {
    gap: 8,
  },
  sourceBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  sourceBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  cameraWrap: {
    height: 290,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    marginTop: 4,
  },
  cameraView: {
    ...StyleSheet.absoluteFillObject,
  },
  cameraGuideOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 40,
  },
  labelFrame: {
    width: '82%',
    height: 170,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  guideText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  cameraFooter: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  camCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  camCancelText: {
    fontSize: 12,
    fontWeight: '700',
  },
  shutterBtn: {
    width: 52,
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camSpacer: {
    width: 68,
  },
  pasteBox: {
    gap: 8,
    marginTop: 4,
  },
  pasteInput: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    textAlignVertical: 'top',
  },
  parseBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  parseBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  previewCard: {
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
  },
  reviewCard: {
    gap: 12,
  },
  reviewHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  noticePill: {
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  fieldsList: {
    gap: 2,
  },
  fieldRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  fieldRight: {
    alignItems: 'center',
    gap: 8,
  },
  fieldValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  confChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  confText: {
    fontSize: 10,
    fontWeight: '800',
  },
  microSection: {
    gap: 6,
  },
  microTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  microWrap: {
    flexWrap: 'wrap',
    gap: 6,
  },
  microChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  microChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reviewActions: {
    gap: 8,
  },
  primaryCta: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryCtaText: {
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryCta: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryCtaText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
