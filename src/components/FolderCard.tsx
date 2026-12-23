import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../store/useTheme';
import { fonts } from '../constants/theme';

interface FolderCardProps {
    folder: { id: number, name: string };
    count: number;
    isExpanded: boolean;
    onToggle: (id: number) => void;
    onDelete?: (id: number) => void;
    onRename?: (id: number, currentName: string) => void;
}

export function FolderCard({ folder, count, isExpanded, onToggle, onDelete, onRename }: FolderCardProps) {
    const { colors } = useTheme();

    return (
        <TouchableOpacity 
            style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
            onPress={() => onToggle(folder.id)}
            activeOpacity={0.7}
        >
            <View style={styles.leftContent}>
                <View style={[styles.iconTile, { backgroundColor: colors.tint.blueBg }]}>
                    <Ionicons name={isExpanded ? "folder-open" : "folder"} size={20} color={colors.tint.blueText} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.name, { color: colors.text.primary }]}>{folder.name}</Text>
                    <Text style={[styles.count, { color: colors.text.tertiary }]}>{count} routines</Text>
                </View>
            </View>

            <View style={styles.rightContent}>
                {onRename && (
                    <TouchableOpacity onPress={() => onRename(folder.id, folder.name)} style={styles.action} accessibilityRole="button" accessibilityLabel="Rename folder">
                        <Ionicons name="pencil" size={18} color={colors.text.secondary} />
                    </TouchableOpacity>
                )}
                {onDelete && (
                    <TouchableOpacity onPress={() => onDelete(folder.id)} style={styles.action} accessibilityRole="button" accessibilityLabel="Delete folder">
                        <Ionicons name="trash" size={18} color={colors.tint.redText} />
                    </TouchableOpacity>
                )}
                <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color={colors.text.tertiary} />
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 22,
        borderWidth: 1,
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    action: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    leftContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    name: {
        fontFamily: fonts.heading,
        fontSize: 17,
        marginBottom: 2,
    },
    count: {
        fontSize: 13,
    },
    rightContent: {
        flexDirection: 'row',
        alignItems: 'center',
    }
});
