import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useTheme } from '../hooks/useTheme';

interface FormFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

const FormField = forwardRef<TextInput, FormFieldProps>(
  ({ label, error, secureTextEntry, style, ...props }, ref) => {
    const { colors } = useTheme();
    const [hidden, setHidden] = useState(secureTextEntry ?? false);
    const isPassword = secureTextEntry ?? false;

    return (
      <View style={styles.wrapper}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : colors.border,
            },
          ]}
        >
          <TextInput
            ref={ref}
            style={[styles.input, { color: colors.text }, style]}
            placeholderTextColor={colors.textDisabled}
            secureTextEntry={hidden}
            autoCapitalize="none"
            autoCorrect={false}
            {...props}
          />
          {isPassword && (
            <Pressable onPress={() => setHidden((h) => !h)} style={styles.eyeBtn} hitSlop={8}>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                {hidden ? 'Show' : 'Hide'}
              </Text>
            </Pressable>
          )}
        </View>
        {error ? (
          <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
        ) : null}
      </View>
    );
  }
);

FormField.displayName = 'FormField';
export default FormField;

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 13,
  },
  eyeBtn: {
    paddingLeft: 8,
  },
  error: {
    fontSize: 12,
    marginTop: 5,
  },
});
