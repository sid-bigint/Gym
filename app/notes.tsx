import React, { useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { format } from 'date-fns';
import { useTheme } from '../src/store/useTheme';
import { NotebookItem, useNotesStore } from '../src/store/useNotesStore';
import { borderRadius, fonts, spacing } from '../src/constants/theme';

type FilterType = 'all' | 'note' | 'task';

export default function NotesScreen() {
    const { colors, colorScheme } = useTheme();
    const { items, addItem, toggleTask, deleteItem } = useNotesStore();
    const [type, setType] = useState<'note' | 'task'>('note');
    const [filter, setFilter] = useState<FilterType>('all');
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');

    const filteredItems = useMemo(() => {
        if (filter === 'all') return items;
        return items.filter((item) => item.type === filter);
    }, [filter, items]);

    const taskStats = useMemo(() => {
        const tasks = items.filter((item) => item.type === 'task');
        const done = tasks.filter((item) => item.isDone).length;
        return { done, total: tasks.length };
    }, [items]);

    const handleAdd = () => {
        const safeTitle = title.trim();
        const safeBody = body.trim();

        if (!safeTitle && !safeBody) return;

        addItem({
            title: safeTitle || (type === 'task' ? 'Untitled task' : 'Untitled note'),
            body: safeBody,
            type,
        });
        setTitle('');
        setBody('');
    };

    const confirmDelete = (item: NotebookItem) => {
        Alert.alert('Delete item?', item.title, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => deleteItem(item.id) },
        ]);
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background.primary }]}
        >
            <StatusBar barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'} />

            <View style={styles.header}>
                <TouchableOpacity
                    style={[styles.iconButton, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    onPress={() => router.back()}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                >
                    <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>Notes and tasks</Text>
                <View style={[styles.statPill, { backgroundColor: colors.tint.accentBg }]}>
                    <Text style={[styles.statPillText, { color: colors.tint.accentText }]}>
                        {taskStats.done}/{taskStats.total} done
                    </Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={[styles.composer, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <View style={[styles.segment, { backgroundColor: colors.background.primary, borderColor: colors.border.primary }]}>
                        {(['note', 'task'] as const).map((itemType) => (
                            <TouchableOpacity
                                key={itemType}
                                style={[
                                    styles.segmentButton,
                                    type === itemType && { backgroundColor: colors.background.elevated },
                                ]}
                                onPress={() => setType(itemType)}
                            >
                                <Ionicons
                                    name={itemType === 'note' ? 'document-text-outline' : 'checkbox-outline'}
                                    size={17}
                                    color={type === itemType ? colors.tint.accentText : colors.text.tertiary}
                                />
                                <Text
                                    style={[
                                        styles.segmentText,
                                        { color: type === itemType ? colors.tint.accentText : colors.text.tertiary },
                                    ]}
                                >
                                    {itemType === 'note' ? 'Note' : 'Task'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <TextInput
                        style={[styles.titleInput, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                        placeholder={type === 'task' ? 'Task title' : 'Note title'}
                        placeholderTextColor={colors.text.tertiary}
                        value={title}
                        onChangeText={setTitle}
                    />
                    <TextInput
                        style={[styles.bodyInput, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                        placeholder={type === 'task' ? 'Add details, reps, habits, reminders...' : 'Write workout thoughts, ideas, cues...'}
                        placeholderTextColor={colors.text.tertiary}
                        value={body}
                        onChangeText={setBody}
                        multiline
                        textAlignVertical="top"
                    />

                    <TouchableOpacity
                        style={[styles.addButton, { backgroundColor: colors.accent.primary }]}
                        onPress={handleAdd}
                    >
                        <Ionicons name="add" size={20} color={colors.text.inverse} />
                        <Text style={[styles.addButtonText, { color: colors.text.inverse }]}>Add to notebook</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.filterRow}>
                    {(['all', 'note', 'task'] as const).map((filterType) => (
                        <TouchableOpacity
                            key={filterType}
                            style={[
                                styles.filterButton,
                                {
                                    backgroundColor: filter === filterType ? colors.accent.primary : colors.background.card,
                                    borderColor: filter === filterType ? colors.accent.primary : colors.border.primary,
                                },
                            ]}
                            onPress={() => setFilter(filterType)}
                        >
                            <Text
                                style={[
                                    styles.filterText,
                                    { color: filter === filterType ? colors.text.inverse : colors.text.secondary },
                                ]}
                            >
                                {filterType === 'all' ? 'All' : filterType === 'note' ? 'Notes' : 'Tasks'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {filteredItems.map((item) => (
                    <View key={item.id} style={[styles.itemCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <View style={styles.itemTop}>
                            <TouchableOpacity
                                disabled={item.type !== 'task'}
                                style={[
                                    styles.itemIcon,
                                    {
                                        backgroundColor:
                                            item.type === 'task'
                                                ? item.isDone
                                                    ? colors.accent.primary
                                                    : colors.tint.accentBg
                                                : colors.tint.blueBg,
                                    },
                                ]}
                                onPress={() => toggleTask(item.id)}
                            >
                                <Ionicons
                                    name={item.type === 'task' ? (item.isDone ? 'checkmark' : 'square-outline') : 'document-text-outline'}
                                    size={20}
                                    color={item.type === 'task' ? (item.isDone ? colors.text.inverse : colors.tint.accentText) : colors.tint.blueText}
                                />
                            </TouchableOpacity>
                            <View style={styles.itemBody}>
                                <Text
                                    style={[
                                        styles.itemTitle,
                                        {
                                            color: item.isDone ? colors.text.tertiary : colors.text.primary,
                                            textDecorationLine: item.isDone ? 'line-through' : 'none',
                                        },
                                    ]}
                                >
                                    {item.title}
                                </Text>
                                <Text style={[styles.itemMeta, { color: colors.text.tertiary }]}>
                                    {item.type === 'task' ? 'Task' : 'Note'} · {format(new Date(item.updatedAt), 'MMM d, h:mm a')}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => confirmDelete(item)} style={styles.deleteButton} accessibilityRole="button" accessibilityLabel="Delete item">
                                <Ionicons name="trash-outline" size={19} color={colors.text.tertiary} />
                            </TouchableOpacity>
                        </View>
                        {!!item.body && (
                            <Text style={[styles.itemContent, { color: colors.text.secondary }]}>{item.body}</Text>
                        )}
                    </View>
                ))}

                {filteredItems.length === 0 && (
                    <View style={styles.emptyState}>
                        <Ionicons name="book-outline" size={48} color={colors.text.disabled} />
                        <Text style={[styles.emptyTitle, { color: colors.text.primary }]}>No notebook items yet</Text>
                        <Text style={[styles.emptyCopy, { color: colors.text.tertiary }]}>
                            Add notes, reminders, task lists, or workout cues here.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + 18 : 58,
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 30, lineHeight: 36 },
    statPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: borderRadius.full },
    statPillText: { fontWeight: '700', fontSize: 13 },
    content: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: 40 },
    composer: { borderRadius: 24, borderWidth: 1, padding: spacing.lg, marginBottom: 14, gap: spacing.md },
    segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 4 },
    segmentButton: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    segmentText: { fontSize: 14, fontWeight: '600' },
    titleInput: { fontSize: 16, fontWeight: '600', height: 52, paddingHorizontal: spacing.lg, borderRadius: 16, borderWidth: 1 },
    bodyInput: { minHeight: 110, borderRadius: 16, borderWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: 15, lineHeight: 21 },
    addButton: { height: 50, borderRadius: borderRadius.full, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    addButtonText: { fontSize: 16, fontWeight: '700' },
    filterRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: 14 },
    filterButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: borderRadius.full, borderWidth: 1 },
    filterText: { fontSize: 13, fontWeight: '600' },
    itemCard: { borderRadius: 22, borderWidth: 1, padding: spacing.lg, marginBottom: spacing.md },
    itemTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    itemIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    itemBody: { flex: 1 },
    itemTitle: { fontSize: 16, fontWeight: '700', marginBottom: 3 },
    itemMeta: { fontSize: 12 },
    deleteButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    itemContent: { fontSize: 14, lineHeight: 21, marginTop: spacing.md },
    emptyState: { alignItems: 'center', paddingVertical: 42, paddingHorizontal: spacing.xl },
    emptyTitle: { fontFamily: fonts.heading, fontSize: 18, marginTop: spacing.md },
    emptyCopy: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: spacing.sm },
});
