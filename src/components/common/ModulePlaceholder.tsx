import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Layers } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useAppData } from '../../context/AppDataContext';
import type { AccentColorKey } from '../../types/theme';
import { SurfaceCard } from './SurfaceCard';

interface FeatureItem {
  title: string;
  part: string;
  detail: string;
}

interface ModulePlaceholderProps {
  badge: string;
  title: string;
  subtitle: string;
  accentKey: AccentColorKey;
  features: FeatureItem[];
  rtlSample?: {
    title: string;
    subtitle: string;
    unitsNote: string;
  };
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  badge,
  title,
  subtitle,
  accentKey,
  features,
  rtlSample,
}) => {
  const { palette, getAccent } = useTheme();
  const { isRTL, rowDirection, textAlign, t } = useI18n();
  const { state, trackedFoods } = useAppData();
  const accent = getAccent(accentKey);

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.badgePill,
          {
            alignSelf: isRTL ? 'flex-end' : 'flex-start',
            flexDirection: rowDirection,
            backgroundColor: accent.softBg,
            borderColor: accent.border,
          },
        ]}
      >
        <Layers size={13} color={accent.text} />
        <Text style={[styles.badgeText, { color: accent.text }]}>{badge}</Text>
      </View>

      <Text style={[styles.title, { color: palette.textPrimary, textAlign }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary, textAlign }]}>
        {subtitle}
      </Text>

      {rtlSample && (
        <SurfaceCard style={styles.rtlPreviewCard}>
          <Text style={[styles.rtlTitle, { color: palette.textPrimary }]}>
            {rtlSample.title}
          </Text>
          <Text style={[styles.rtlSub, { color: palette.textSecondary }]}>
            {rtlSample.subtitle}
          </Text>
          <View
            style={[
              styles.unitTag,
              {
                backgroundColor: palette.primarySoftBg,
                borderColor: palette.primaryBorder,
              },
            ]}
          >
            <Text style={[styles.unitTagText, { color: palette.isBw ? palette.textPrimary : accent.text }]}>
              {rtlSample.unitsNote}
            </Text>
          </View>
        </SurfaceCard>
      )}

      <View style={styles.list}>
        {features.map((item) => (
          <SurfaceCard key={item.title} style={styles.featureCard}>
            <View style={[styles.featureHeader, { flexDirection: rowDirection }]}>
              <View style={[styles.featureTitleWrap, { flexDirection: rowDirection }]}>
                <CheckCircle2 size={16} color={accent.solid} />
                <Text
                  style={[
                    styles.featureTitle,
                    { color: palette.textPrimary, textAlign },
                  ]}
                >
                  {item.title}
                </Text>
              </View>
              <View
                style={[
                  styles.partChip,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={[styles.partChipText, { color: palette.textSecondary }]}>
                  {item.part}
                </Text>
              </View>
            </View>
            <Text style={[styles.featureDetail, { color: palette.textSecondary, textAlign }]}>
              {item.detail}
            </Text>
          </SurfaceCard>
        ))}
      </View>

      <SurfaceCard elevated style={styles.statusBanner}>
        <Text style={[styles.statusBannerText, { color: palette.textMuted, textAlign }]}>
          {t.partBadge} · {palette.mode.toUpperCase()} · {state.tables.length}T / {state.habits.length}H / {trackedFoods.length}F
        </Text>
      </SurfaceCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 120,
    gap: 12,
  },
  badgePill: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  rtlPreviewCard: {
    alignItems: 'flex-end',
    gap: 6,
  },
  rtlTitle: {
    fontSize: 16,
    fontWeight: '700',
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  rtlSub: {
    fontSize: 13,
    lineHeight: 19,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  unitTag: {
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  unitTagText: {
    fontSize: 12,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  list: {
    gap: 10,
  },
  featureCard: {
    gap: 8,
  },
  featureHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  featureTitleWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  featureTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  partChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  partChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  featureDetail: {
    fontSize: 13,
    lineHeight: 19,
  },
  statusBanner: {
    marginTop: 4,
    paddingVertical: 12,
  },
  statusBannerText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
