import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

interface BannerProps {
  tone: 'warning' | 'danger' | 'info';
  message: string;
}

export const Banner: React.FC<BannerProps> = ({ tone, message }) => {
  const { colors, spacing } = useTheme();
  const background =
    tone === 'danger' ? colors.danger : tone === 'warning' ? colors.warning : colors.surfaceAlt;
  const textColor =
    tone === 'danger' ? colors.dangerText : tone === 'warning' ? colors.warningText : colors.textPrimary;

  return (
    <View
      style={[styles.container, { backgroundColor: background, padding: spacing.sm, borderRadius: 8 }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.text, { color: textColor }]} maxFontSizeMultiplier={2.5}>
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
});
