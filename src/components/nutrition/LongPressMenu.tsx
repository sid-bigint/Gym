import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';

interface LongPressMenuProps {
    visible: boolean;
    onClose: () => void;
    options: {
        label: string;
        icon: any;
        onPress: () => void;
        variant?: 'danger' | 'primary';
    }[];
    title?: string;
}

export const LongPressMenu: React.FC<LongPressMenuProps> = ({ visible, onClose, options, title }) => {
    const { colors } = useTheme();

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <Pressable style={styles.overlay} onPress={onClose}>
                <View style={[styles.content, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    {title && (
                        <View style={[styles.header, { borderBottomColor: colors.border.secondary }]}>
                            <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
                        </View>
                    )}
                    <View style={styles.options}>
                        {options.map((option, index) => (
                            <TouchableOpacity
                                key={index}
                                style={[
                                    styles.option,
                                    index < options.length - 1 && { borderBottomColor: colors.border.secondary, borderBottomWidth: 1 }
                                ]}
                                onPress={() => {
                                    option.onPress();
                                    onClose();
                                }}
                            >
                                <Ionicons 
                                    name={option.icon} 
                                    size={20} 
                                    color={option.variant === 'danger' ? colors.tint.redText : colors.text.primary} 
                                />
                                <Text style={[
                                    styles.optionLabel, 
                                    { color: option.variant === 'danger' ? colors.tint.redText : colors.text.primary }
                                ]}>
                                    {option.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: colors.background.elevated }]} onPress={onClose}>
                        <Text style={[styles.cancelText, { color: colors.text.secondary }]}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </Pressable>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        padding: 24,
    },
    content: { borderRadius: 26, borderWidth: 1, overflow: 'hidden' },
    header: { paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1 },
    title: { fontFamily: fonts.heading, fontSize: 18 },
    options: { paddingVertical: 4 },
    option: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, minHeight: 54, gap: 12 },
    optionLabel: { fontSize: 16, fontWeight: '600' },
    cancelBtn: { height: 48, marginHorizontal: 14, marginBottom: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    cancelText: { fontSize: 15, fontWeight: '700' },
});
