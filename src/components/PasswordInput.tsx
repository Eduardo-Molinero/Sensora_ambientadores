import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export default function PasswordInput({ style, editable, ...props }: Omit<TextInputProps, 'secureTextEntry'>) {
  const [visible, setVisible] = useState(false);
  const { marginTop, marginBottom, ...inputStyle } = StyleSheet.flatten(style) ?? {};

  return (
    <View style={{ marginTop, marginBottom, justifyContent: 'center' }}>
      <TextInput {...props} editable={editable} secureTextEntry={!visible} style={[inputStyle, styles.input]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        hitSlop={8}
        onPress={() => setVisible((current) => !current)}
        style={styles.toggle}
      >
        <Text style={styles.icon}>{visible ? '🙈' : '👁️'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { paddingRight: 48 },
  toggle: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 18 },
});
