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
  Crop,
  FileText,
  ImagePlus,
  RotateCw,
  ScanBarcode,
  Settings,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { SurfaceCard } from '../common/SurfaceCard';
import { AppModalShell } from '../common/AppModalShell';
import { OcrRawTextModal } from './OcrRawTextModal';
import {
  buildManualPasteOcrResult,
  disposePreprocessedImage,
  isOnDeviceMlKitAvailable,
  loadOcrVisionConfig,
  normalizeParsedLabelToPer100,
  OcrAdapterError,
  parseNutritionLabel,
  preprocessLabelImage,
  recognizeLabelTextOnDevice,
  recognizeLabelWithBilingualVision,
  saveOcrVisionConfig,
  type FieldConfidence,
  type OcrRecognitionResult,
  type OcrVisionConfig,
  type ParsedNutritionLabel,
  type PreprocessedImageResult,
} from '../../utils/ocr';
import { normalizeMetricUnit, type MetricNutritionUnit } from '../../utils/nutritionUtils';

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
  const [rawImage, setRawImage] = useState<{
    uri: string;
    width?: number;
    height?: number;
  } | null>(null);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [centerCrop, setCenterCrop] = useState(false);

  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [preprocessedRef, setPreprocessedRef] =
    useState<PreprocessedImageResult | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [ocrResult, setOcrResult] = useState<OcrRecognitionResult | null>(null);
  const [parsed, setParsed] = useState<ParsedNutritionLabel | null>(null);
  const [normalized100, setNormalized100] = useState(false);
  const [rawModalOpen, setRawModalOpen] = useState(false);

  // Editable preview values before opening FoodFormModal
  const [editServingSize, setEditServingSize] = useState('');
  const [editServingUnit, setEditServingUnit] = useState<MetricNutritionUnit>('جم');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');

  const [ocrSettingsOpen, setOcrSettingsOpen] = useState(false);
  const [visionCfg, setVisionCfg] = useState<OcrVisionConfig>({
    mode: 'auto',
    visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    ocrSpaceApiKey: '',
  });

  useEffect(() => {
    loadOcrVisionConfig().then(setVisionCfg).catch(() => {});
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setAppIsForeground(next === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    return () => {
      disposePreprocessedImage(preprocessedRef).catch(() => {});
    };
  }, [preprocessedRef]);

  const syncEditableFields = useCallback((p: ParsedNutritionLabel) => {
    setEditServingSize(
      p.servingSize.value !== null ? String(p.servingSize.value) : '100'
    );
    setEditServingUnit(normalizeMetricUnit(p.servingUnit.value ?? 'جم'));
    setEditCalories(p.calories.value !== null ? String(p.calories.value) : '');
    setEditProtein(
      p.proteinGrams.value !== null ? String(p.proteinGrams.value) : ''
    );
    setEditCarbs(p.carbsGrams.value !== null ? String(p.carbsGrams.value) : '');
    setEditFat(p.fatGrams.value !== null ? String(p.fatGrams.value) : '');
  }, []);

  const runImageOcrPipeline = useCallback(
    async (
      uri: string,
      width?: number,
      height?: number,
      rot = 0,
      crop = false
    ) => {
      setErrorBanner(null);
      setOcrResult(null);
      setParsed(null);
      setNormalized100(false);

      try {
        setStage('preprocessing');
        const processed = await preprocessLabelImage(uri, width, height, {
          rotateDegrees: rot,
          centerCrop: crop,
          includeBase64: true,
        });
        setPreprocessedRef((prev) => {
          if (prev && prev.uri !== processed.uri) {
            disposePreprocessedImage(prev).catch(() => {});
          }
          return processed;
        });
        setPreviewUri(processed.uri);

        setStage('recognizing');
        // 1. Try Bilingual EN+AR Vision OCR first when API key is configured
        let recognized: OcrRecognitionResult | null = null;
        try {
          recognized = await recognizeLabelWithBilingualVision({
            imageUri: processed.uri,
            base64: processed.base64,
          });
        } catch {
          recognized = null;
        }

        // 2. Fallback / primary offline path: Linked Native Google ML Kit inside APK
        if (!recognized) {
          recognized = await recognizeLabelTextOnDevice(processed.uri);
        }

        setStage('parsing');
        const parsedLabel = parseNutritionLabel(recognized);
        setOcrResult(recognized);
        setParsed(parsedLabel);
        syncEditableFields(parsedLabel);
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
    [syncEditableFields, t]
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
        quality: 0.92,
        skipProcessing: false,
      });
      setCameraOpen(false);
      if (photo?.uri) {
        setRawImage({ uri: photo.uri, width: photo.width, height: photo.height });
        setRotateDeg(0);
        setCenterCrop(false);
        await runImageOcrPipeline(photo.uri, photo.width, photo.height, 0, false);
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
        allowsEditing: true,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];
        setRawImage({ uri: asset.uri, width: asset.width, height: asset.height });
        setRotateDeg(0);
        setCenterCrop(false);
        await runImageOcrPipeline(asset.uri, asset.width, asset.height, 0, false);
      }
    } catch {
      setErrorBanner(t.nutrition.ocr.genericErrorMsg);
    }
  };

  const handleRotateAndReprocess = () => {
    if (!rawImage || stage !== 'idle') return;
    Haptics.selectionAsync().catch(() => {});
    const nextRot = (rotateDeg + 90) % 360;
    setRotateDeg(nextRot);
    runImageOcrPipeline(
      rawImage.uri,
      rawImage.width,
      rawImage.height,
      nextRot,
      centerCrop
    );
  };

  const handleCropAndReprocess = () => {
    if (!rawImage || stage !== 'idle') return;
    Haptics.selectionAsync().catch(() => {});
    const nextCrop = !centerCrop;
    setCenterCrop(nextCrop);
    runImageOcrPipeline(
      rawImage.uri,
      rawImage.width,
      rawImage.height,
      rotateDeg,
      nextCrop
    );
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
    setNormalized100(false);
    syncEditableFields(parsedLabel);
    setStage('idle');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const handleToggleNormalize100 = () => {
    if (!parsed) return;
    Haptics.selectionAsync().catch(() => {});
    if (!normalized100) {
      const scaled = normalizeParsedLabelToPer100(parsed);
      setNormalized100(true);
      syncEditableFields(scaled);
    } else {
      setNormalized100(false);
      syncEditableFields(parsed);
    }
  };

  const handleSaveToForm = () => {
    if (!parsed) return;
    const base = normalized100 ? normalizeParsedLabelToPer100(parsed) : parsed;
    const parseOptNum = (s: string, fallback: number | null) => {
      const cleaned = Number(s.replace(/[^0-9.]/g, ''));
      return s.trim() && Number.isFinite(cleaned) ? cleaned : fallback;
    };
    const merged: ParsedNutritionLabel = {
      ...base,
      servingSize: {
        ...base.servingSize,
        value: parseOptNum(editServingSize, base.servingSize.value) ?? 100,
      },
      servingUnit: {
        ...base.servingUnit,
        value: editServingUnit,
      },
      calories: {
        ...base.calories,
        value: parseOptNum(editCalories, base.calories.value),
      },
      proteinGrams: {
        ...base.proteinGrams,
        value: parseOptNum(editProtein, base.proteinGrams.value),
      },
      carbsGrams: {
        ...base.carbsGrams,
        value: parseOptNum(editCarbs, base.carbsGrams.value),
      },
      fatGrams: {
        ...base.fatGrams,
        value: parseOptNum(editFat, base.fatGrams.value),
      },
    };
    onOpenFoodFormWithParsed(merged, pendingBarcode);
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

  const mlkitLinked = isOnDeviceMlKitAvailable();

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

      {/* Capture / Import / Paste Controls Card */}
      <SurfaceCard padding={14} style={styles.captureCard}>
        <View style={[styles.cardHeaderRow, { flexDirection: rowDirection }]}>
          <View style={styles.flex1}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary, textAlign }]}>
              {t.nutrition.ocr.title}
            </Text>
            <Text style={[styles.cardMeta, { color: palette.textMuted, textAlign }]}>
              {mlkitLinked
                ? t.nutrition.ocr.engineReadyHint
                : t.nutrition.ocr.engineFallbackHint}
            </Text>
          </View>
          <Pressable
            onPress={() => setOcrSettingsOpen(true)}
            style={[
              styles.gearBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            accessibilityLabel={t.nutrition.ocr.settingsTitle}
          >
            <Settings size={15} color={palette.textPrimary} />
          </Pressable>
        </View>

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

        {/* Clean Unscrambled Paste Raw Text Area */}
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
                  writingDirection: isRTL ? 'rtl' : 'ltr',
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
        <SurfaceCard padding={14} style={styles.loadingCard}>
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

      {/* Thumbnail Preview + Rotate / Center Crop Controls */}
      {previewUri && (
        <SurfaceCard padding={10} style={styles.previewCard}>
          <Image
            source={{ uri: previewUri }}
            style={styles.previewImage}
            resizeMode="contain"
          />
          {rawImage && (
            <View style={[styles.imgToolsRow, { flexDirection: rowDirection }]}>
              <Pressable
                onPress={handleRotateAndReprocess}
                style={[
                  styles.imgToolBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <RotateCw size={13} color={palette.textPrimary} />
                <Text style={[styles.imgToolText, { color: palette.textPrimary }]}>
                  {t.nutrition.ocr.rotateBtn}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleCropAndReprocess}
                style={[
                  styles.imgToolBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: centerCrop ? palette.primaryBg : palette.surface,
                    borderColor: centerCrop ? palette.primaryBg : palette.border,
                  },
                ]}
              >
                <Crop
                  size={13}
                  color={centerCrop ? palette.primaryText : palette.textPrimary}
                />
                <Text
                  style={[
                    styles.imgToolText,
                    { color: centerCrop ? palette.primaryText : palette.textPrimary },
                  ]}
                >
                  {t.nutrition.ocr.cropCenterBtn}
                </Text>
              </Pressable>
            </View>
          )}
        </SurfaceCard>
      )}

      {/* Editable Parsed Review Card */}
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

          {parsed.servingSize.value !== null &&
            parsed.servingSize.value !== 100 && (
              <Pressable
                onPress={handleToggleNormalize100}
                style={[
                  styles.normToggleBtn,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: normalized100
                      ? palette.primaryBg
                      : palette.surface,
                    borderColor: normalized100
                      ? palette.primaryBg
                      : palette.borderStrong,
                  },
                ]}
              >
                <Sparkles
                  size={14}
                  color={normalized100 ? palette.primaryText : palette.textPrimary}
                />
                <Text
                  style={[
                    styles.normToggleText,
                    {
                      color: normalized100 ? palette.primaryText : palette.textPrimary,
                    },
                  ]}
                >
                  {normalized100
                    ? t.nutrition.ocr.normalized100Active
                    : t.nutrition.ocr.normalize100Btn}
                </Text>
              </Pressable>
            )}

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

          {/* Editable Core Fields */}
          <View style={styles.fieldsList}>
            <View style={[styles.editRow, { flexDirection: rowDirection }]}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                {t.nutrition.foodForm.servingSizeLabel}
              </Text>
              <View style={[styles.editRight, { flexDirection: rowDirection }]}>
                <TextInput
                  value={editServingSize}
                  onChangeText={setEditServingSize}
                  keyboardType="decimal-pad"
                  style={[
                    styles.miniInput,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.textPrimary,
                    },
                  ]}
                />
                {(['جم', 'مل'] as MetricNutritionUnit[]).map((u) => {
                  const active = editServingUnit === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => setEditServingUnit(u)}
                      style={[
                        styles.unitPill,
                        {
                          backgroundColor: active ? palette.primaryBg : palette.surface,
                          borderColor: active ? palette.primaryBg : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitText,
                          { color: active ? palette.primaryText : palette.textPrimary },
                        ]}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {[
              {
                label: `${t.nutrition.rings.calories} (kcal)`,
                val: editCalories,
                setter: setEditCalories,
                conf: parsed.calories.confidence,
              },
              {
                label: `${t.nutrition.rings.protein} (جم)`,
                val: editProtein,
                setter: setEditProtein,
                conf: parsed.proteinGrams.confidence,
              },
              {
                label: `${t.nutrition.rings.carbs} (جم)`,
                val: editCarbs,
                setter: setEditCarbs,
                conf: parsed.carbsGrams.confidence,
              },
              {
                label: `${t.nutrition.rings.fat} (جم)`,
                val: editFat,
                setter: setEditFat,
                conf: parsed.fatGrams.confidence,
              },
            ].map((item) => (
              <View key={item.label} style={[styles.editRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  {item.label}
                </Text>
                <View style={[styles.editRight, { flexDirection: rowDirection }]}>
                  <TextInput
                    value={item.val}
                    onChangeText={item.setter}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.miniInput,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                        color: palette.textPrimary,
                      },
                    ]}
                  />
                  {renderConfidenceChip(item.conf)}
                </View>
              </View>
            ))}
          </View>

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

          <View style={styles.reviewActions}>
            <Pressable
              onPress={handleSaveToForm}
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

      {/* OCR Engine & Bilingual Vision Settings Modal */}
      <AppModalShell
        visible={ocrSettingsOpen}
        onClose={() => setOcrSettingsOpen(false)}
        sheetStyle={styles.settingsSheet}
      >
        <View style={[styles.settingsHeader, { flexDirection: rowDirection }]}>
          <Text style={[styles.reviewTitle, { color: palette.textPrimary }]}>
            {t.nutrition.ocr.settingsTitle}
          </Text>
          <Pressable onPress={() => setOcrSettingsOpen(false)} hitSlop={8}>
            <X size={18} color={palette.textSecondary} />
          </Pressable>
        </View>
        <Text style={[styles.cardDesc, { color: palette.textSecondary, textAlign }]}>
          {t.nutrition.ocr.settingsDesc}
        </Text>
        <Text style={[styles.microTitle, { color: palette.textSecondary, textAlign }]}>
          {t.nutrition.ocr.ocrSpaceKeyLabel}
        </Text>
        <TextInput
          value={visionCfg.ocrSpaceApiKey}
          onChangeText={(ocrSpaceApiKey) =>
            setVisionCfg((prev) => ({ ...prev, ocrSpaceApiKey }))
          }
          placeholder="OCR.space API key (optional)"
          placeholderTextColor={palette.textMuted}
          autoCapitalize="none"
          style={[
            styles.settingsInput,
            {
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
              color: palette.textPrimary,
            },
          ]}
        />
        <Pressable
          onPress={async () => {
            await saveOcrVisionConfig(visionCfg);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {}
            );
            setOcrSettingsOpen(false);
          }}
          style={[styles.primaryCta, { backgroundColor: palette.primaryBg }]}
        >
          <Text style={[styles.primaryCtaText, { color: palette.primaryText }]}>
            {t.planner.saveBtn}
          </Text>
        </Pressable>
      </AppModalShell>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 12 },
  flex1: { flex: 1 },
  barcodeAttachBanner: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  barcodeAttachLeft: { alignItems: 'center', gap: 7 },
  barcodeAttachText: { fontSize: 12, fontWeight: '700' },
  captureCard: { gap: 10 },
  cardHeaderRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  cardMeta: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  cardDesc: { fontSize: 12, lineHeight: 17 },
  gearBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: { gap: 8 },
  sourceBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  sourceBtnText: { fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  cameraWrap: {
    height: 290,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    marginTop: 4,
  },
  cameraView: { ...StyleSheet.absoluteFillObject },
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
  guideText: { fontSize: 11.5, fontWeight: '700' },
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
  camCancelText: { fontSize: 12, fontWeight: '700' },
  shutterBtn: {
    width: 52,
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camSpacer: { width: 68 },
  pasteBox: { gap: 8, marginTop: 4 },
  pasteInput: {
    minHeight: 110,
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
  parseBtnText: { fontSize: 13, fontWeight: '800' },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: { fontSize: 13, fontWeight: '700' },
  errorBanner: {
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  previewCard: { alignItems: 'center', gap: 8 },
  previewImage: { width: '100%', height: 180, borderRadius: 10 },
  imgToolsRow: { width: '100%', gap: 8 },
  imgToolBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  imgToolText: { fontSize: 11.5, fontWeight: '700' },
  reviewCard: { gap: 10 },
  reviewHeader: { alignItems: 'center', justifyContent: 'space-between' },
  reviewTitle: { fontSize: 15, fontWeight: '800' },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  countPillText: { fontSize: 11, fontWeight: '700' },
  normToggleBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  normToggleText: { fontSize: 12, fontWeight: '800' },
  noticePill: {
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  noticeText: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: 16 },
  fieldsList: { gap: 6 },
  editRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: { fontSize: 12.5, fontWeight: '600', flex: 1 },
  editRight: { alignItems: 'center', gap: 6 },
  miniInput: {
    width: 72,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  unitPill: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  unitText: { fontSize: 12, fontWeight: '800' },
  confChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    minWidth: 42,
    alignItems: 'center',
  },
  confText: { fontSize: 10, fontWeight: '800' },
  microSection: { gap: 6 },
  microTitle: { fontSize: 12, fontWeight: '700' },
  microWrap: { flexWrap: 'wrap', gap: 6 },
  microChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  microChipText: { fontSize: 11, fontWeight: '700' },
  reviewActions: { gap: 8 },
  primaryCta: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryCtaText: { fontSize: 13, fontWeight: '800' },
  secondaryCta: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryCtaText: { fontSize: 12.5, fontWeight: '700' },
  settingsSheet: { gap: 10 },
  settingsHeader: { alignItems: 'center', justifyContent: 'space-between' },
  settingsInput: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
});
