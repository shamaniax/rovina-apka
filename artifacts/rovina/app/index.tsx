import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { LevelState, LevelTarget } from '@/components/LevelTarget';
import { useCalibration } from '@/context/CalibrationContext';
import { useColors } from '@/hooks/useColors';
import { useLevelSensor } from '@/hooks/useLevelSensor';

const LEVEL_THRESHOLD_DEG = 1.0;
const CLOSE_THRESHOLD_DEG = 3.0;
const HAPTIC_COOLDOWN_MS = 700;

function formatDegrees(val: number): string {
  const abs = Math.abs(val);
  const rounded = abs < 0.05 ? 0 : abs;
  return `${rounded.toFixed(1)}°`;
}

function getPitchDirection(pitch: number): string {
  if (Math.abs(pitch) < 0.1) return 'V rovině';
  return pitch > 0 ? 'Dozadu' : 'Dopředu';
}

function getRollDirection(roll: number): string {
  if (Math.abs(roll) < 0.1) return 'V rovině';
  return roll > 0 ? 'Doprava' : 'Doleva';
}

export default function LevelScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const {
    activeCalibration,
    savedSpots,
    saveCalibration,
    selectSpot,
    resetToFactoryZero,
  } = useCalibration();
  const { rawPitch, rawRoll, sensorAvailable, setSimulatedTilt } =
    useLevelSensor();

  const [locationInput, setLocationInput] = useState<string>('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Calibrated angles relative to saved zero (or factory 0.0°)
  const pitch = rawPitch - (activeCalibration?.pitchOffset ?? 0);
  const roll = rawRoll - (activeCalibration?.rollOffset ?? 0);

  const absPitch = Math.abs(pitch);
  const absRoll = Math.abs(roll);
  const maxTilt = Math.max(absPitch, absRoll);

  const isLevel =
    absPitch < LEVEL_THRESHOLD_DEG && absRoll < LEVEL_THRESHOLD_DEG;

  const levelState: LevelState = isLevel
    ? 'level'
    : maxTilt < CLOSE_THRESHOLD_DEG
      ? 'close'
      : 'steep';

  // Trigger a gentle haptic pulse when entering the ideal < 1.0° zone
  const wasLevelRef = useRef<boolean>(false);
  const lastHapticRef = useRef<number>(0);

  useEffect(() => {
    const now = Date.now();
    if (
      isLevel &&
      !wasLevelRef.current &&
      now - lastHapticRef.current > HAPTIC_COOLDOWN_MS
    ) {
      lastHapticRef.current = now;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
    }
    wasLevelRef.current = isLevel;
  }, [isLevel]);

  // Auto-clear temporary confirmation banner
  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = setTimeout(() => setFeedbackMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [feedbackMessage]);

  const handleSaveCalibration = async () => {
    Keyboard.dismiss();
    const label =
      locationInput.trim() || activeCalibration?.name || 'Moje rovina';
    const saved = await saveCalibration(label, rawPitch, rawRoll);
    setLocationInput('');
    setFeedbackMessage(`Uloženo jako rovina: ${saved.name}`);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const handleResetFactoryZero = async () => {
    Keyboard.dismiss();
    await resetToFactoryZero();
    setFeedbackMessage('Obnovena tovární nula (0.0°)');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleSelectSpot = async (id: string, name: string) => {
    Keyboard.dismiss();
    await selectSpot(id);
    setFeedbackMessage(`Načtena rovina: ${name}`);
    Haptics.selectionAsync().catch(() => {});
  };

  const statusColor =
    levelState === 'level'
      ? colors.levelGreen
      : levelState === 'close'
        ? colors.levelAmber
        : colors.levelRed;

  const statusBg =
    levelState === 'level'
      ? colors.levelGreenDim
      : levelState === 'close'
        ? colors.levelAmberDim
        : colors.levelRedDim;

  const statusLabel =
    levelState === 'level'
      ? 'IDEÁLNÍ ROVINA'
      : levelState === 'close'
        ? 'TĚSNĚ MIMO ROVINU'
        : 'VYROVNEJTE VOZIDLO';

  const targetSize = Math.min(272, Math.max(216, Math.floor(width - 96)));

  const topPadding = Platform.OS === 'web' ? 67 : insets.top + 10;
  const bottomPadding = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 16);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        bottomOffset={24}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Calibration Banner — always prominent */}
        <View
          style={[
            styles.calibrationBanner,
            {
              backgroundColor: colors.card,
              borderColor: activeCalibration
                ? colors.bezelStroke
                : colors.border,
            },
          ]}
        >
          <View style={styles.bannerTopRow}>
            <View style={styles.bannerTitleWrap}>
              <Text
                style={[
                  styles.bannerLabel,
                  { color: colors.mutedForeground },
                ]}
              >
                KALIBROVÁNO PRO
              </Text>
              <Text
                style={[
                  styles.bannerLocation,
                  {
                    color: activeCalibration
                      ? colors.foreground
                      : colors.mutedForeground,
                  },
                ]}
                numberOfLines={2}
                testID="calibrated-location-text"
              >
                {activeCalibration ? activeCalibration.name : 'Tovární nula'}
              </Text>
            </View>

            <View
              style={[
                styles.awakeBadge,
                {
                  backgroundColor: colors.muted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="sun" size={12} color={colors.levelGreen} />
              <Text
                style={[styles.awakeText, { color: colors.mutedForeground }]}
              >
                Displej nevypíná
              </Text>
            </View>
          </View>

          <View style={styles.bannerBottomRow}>
            <Text style={[styles.offsetHint, { color: colors.mutedForeground }]}>
              {activeCalibration
                ? `Posun: ${formatDegrees(activeCalibration.pitchOffset)} / ${formatDegrees(activeCalibration.rollOffset)}`
                : 'Výchozí nula čidla telefonu (0.0°)'}
            </Text>
            <Pressable
              onPress={handleResetFactoryZero}
              disabled={!activeCalibration}
              testID="reset-factory-button"
              style={({ pressed }) => [
                styles.resetButton,
                {
                  borderColor: activeCalibration
                    ? colors.bezelStroke
                    : colors.border,
                  backgroundColor: colors.secondary,
                  opacity: !activeCalibration ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Feather
                name="rotate-ccw"
                size={13}
                color={colors.secondaryForeground}
              />
              <Text
                style={[
                  styles.resetButtonText,
                  { color: colors.secondaryForeground },
                ]}
              >
                Resetovat na tovární nulu
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Status Pill */}
        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: statusBg,
              borderColor: statusColor,
            },
          ]}
          testID="level-status-pill"
        >
          <View
            style={[styles.statusDot, { backgroundColor: statusColor }]}
          />
          <Text style={[styles.statusText, { color: statusColor }]}>
            {statusLabel}
          </Text>
        </View>

        {/* Central Circular Bullseye Target */}
        <View style={styles.targetContainer}>
          <LevelTarget
            pitch={pitch}
            roll={roll}
            levelState={levelState}
            size={targetSize}
          />
        </View>

        {/* Two-Axis High-Contrast Degree Readouts */}
        <View style={styles.readoutsRow}>
          <View
            style={[
              styles.readoutCard,
              {
                backgroundColor: colors.card,
                borderColor:
                  absPitch < LEVEL_THRESHOLD_DEG
                    ? colors.levelGreen
                    : colors.border,
              },
            ]}
          >
            <View style={styles.readoutHeader}>
              <Feather
                name="arrow-up"
                size={14}
                color={colors.mutedForeground}
              />
              <Text
                style={[
                  styles.readoutAxisLabel,
                  { color: colors.mutedForeground },
                ]}
              >
                DOPŘEDU / DOZADU
              </Text>
            </View>
            <Text
              style={[
                styles.readoutValue,
                {
                  color:
                    absPitch < LEVEL_THRESHOLD_DEG
                      ? colors.levelGreen
                      : absPitch < CLOSE_THRESHOLD_DEG
                        ? colors.levelAmber
                        : colors.levelRed,
                },
              ]}
              testID="pitch-value"
            >
              {formatDegrees(pitch)}
            </Text>
            <Text
              style={[
                styles.readoutDirection,
                { color: colors.secondaryForeground },
              ]}
            >
              {getPitchDirection(pitch)}
            </Text>
          </View>

          <View
            style={[
              styles.readoutCard,
              {
                backgroundColor: colors.card,
                borderColor:
                  absRoll < LEVEL_THRESHOLD_DEG
                    ? colors.levelGreen
                    : colors.border,
              },
            ]}
          >
            <View style={styles.readoutHeader}>
              <Feather
                name="arrow-right"
                size={14}
                color={colors.mutedForeground}
              />
              <Text
                style={[
                  styles.readoutAxisLabel,
                  { color: colors.mutedForeground },
                ]}
              >
                DOLEVA / DOPRAVA
              </Text>
            </View>
            <Text
              style={[
                styles.readoutValue,
                {
                  color:
                    absRoll < LEVEL_THRESHOLD_DEG
                      ? colors.levelGreen
                      : absRoll < CLOSE_THRESHOLD_DEG
                        ? colors.levelAmber
                        : colors.levelRed,
                },
              ]}
              testID="roll-value"
            >
              {formatDegrees(roll)}
            </Text>
            <Text
              style={[
                styles.readoutDirection,
                { color: colors.secondaryForeground },
              ]}
            >
              {getRollDirection(roll)}
            </Text>
          </View>
        </View>

        {/* Calibration Save Panel */}
        <View
          style={[
            styles.calibrationCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Text
            style={[styles.sectionLabel, { color: colors.mutedForeground }]}
          >
            ULOŽENÍ NOVÉ ROVINY
          </Text>

          <TextInput
            value={locationInput}
            onChangeText={setLocationInput}
            placeholder="Např. Postel vzadu, Podlaha u kuchyňky, Palubní deska"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
            onSubmitEditing={handleSaveCalibration}
            testID="location-name-input"
            style={[
              styles.input,
              {
                backgroundColor: colors.input,
                borderColor: colors.inputBorder,
                color: colors.foreground,
              },
            ]}
          />

          <Pressable
            onPress={handleSaveCalibration}
            testID="save-calibration-button"
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              },
            ]}
          >
            <Feather
              name="crosshair"
              size={18}
              color={colors.primaryForeground}
            />
            <Text
              style={[
                styles.saveButtonText,
                { color: colors.primaryForeground },
              ]}
            >
              Uložit tuto polohu jako rovinu
            </Text>
          </Pressable>

          {feedbackMessage ? (
            <View
              style={[
                styles.feedbackRow,
                { backgroundColor: colors.levelGreenDim },
              ]}
            >
              <Feather name="check" size={14} color={colors.levelGreen} />
              <Text
                style={[styles.feedbackText, { color: colors.levelGreen }]}
              >
                {feedbackMessage}
              </Text>
            </View>
          ) : null}

          {savedSpots.length > 0 ? (
            <View style={styles.savedSpotsWrap}>
              <Text
                style={[
                  styles.savedSpotsTitle,
                  { color: colors.mutedForeground },
                ]}
              >
                ULOŽENÁ MÍSTA
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.savedSpotsList}
              >
                {savedSpots.map((spot) => {
                  const isActive = activeCalibration?.id === spot.id;
                  return (
                    <Pressable
                      key={spot.id}
                      onPress={() => handleSelectSpot(spot.id, spot.name)}
                      style={({ pressed }) => [
                        styles.spotChip,
                        {
                          backgroundColor: isActive
                            ? colors.levelGreenDim
                            : colors.secondary,
                          borderColor: isActive
                            ? colors.levelGreen
                            : colors.border,
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.spotChipText,
                          {
                            color: isActive
                              ? colors.levelGreen
                              : colors.secondaryForeground,
                          },
                        ]}
                      >
                        {spot.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </View>

        {/* Web-only simulator strip so browser preview can test tilt states */}
        {!sensorAvailable && Platform.OS === 'web' ? (
          <View
            style={[
              styles.webSimBar,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.webSimLabel, { color: colors.mutedForeground }]}>
              Webový náhled (na mobilu v Expo Go běží reálný akcelerometr):
            </Text>
            <View style={styles.webSimButtons}>
              <Pressable
                onPress={() => setSimulatedTilt(0.2, -0.3)}
                style={[
                  styles.webSimBtn,
                  { backgroundColor: colors.secondary, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.webSimBtnText, { color: colors.levelGreen }]}>
                  Rovina (0.2°)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSimulatedTilt(2.1, -1.4)}
                style={[
                  styles.webSimBtn,
                  { backgroundColor: colors.secondary, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.webSimBtnText, { color: colors.levelAmber }]}>
                  Mírný (2.1°)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSimulatedTilt(-4.8, 3.6)}
                style={[
                  styles.webSimBtn,
                  { backgroundColor: colors.secondary, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.webSimBtnText, { color: colors.levelRed }]}>
                  Velký (4.8°)
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 14,
  },
  calibrationBanner: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  bannerTitleWrap: {
    flex: 1,
    gap: 2,
  },
  bannerLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    letterSpacing: 1.1,
  },
  bannerLocation: {
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
    lineHeight: 28,
  },
  awakeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  awakeText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  bannerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  offsetHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  resetButtonText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  statusPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    letterSpacing: 1.2,
  },
  targetContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  readoutsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  readoutCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.25,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 4,
  },
  readoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  readoutAxisLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  readoutValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 36,
    lineHeight: 42,
    fontVariant: ['tabular-nums'],
  },
  readoutDirection: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  calibrationCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    letterSpacing: 1,
  },
  input: {
    borderWidth: 1.25,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  saveButtonText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  feedbackText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  savedSpotsWrap: {
    gap: 6,
    paddingTop: 2,
  },
  savedSpotsTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.9,
  },
  savedSpotsList: {
    gap: 8,
    paddingVertical: 2,
  },
  spotChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  spotChipText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
  webSimBar: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  webSimLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },
  webSimButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  webSimBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  webSimBtnText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
});
