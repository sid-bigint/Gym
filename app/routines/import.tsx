import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../../src/store/useTheme';
import { fonts } from '../../src/constants/theme';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { parseRoutineCSV, parseRoutineTextBulk, ParsedExercise } from '../../src/utils/csvParser';

export default function ImportRoutineScreen() {
  const { colors } = useTheme();
  const [routineName, setRoutineName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [parsedExercises, setParsedExercises] = useState<ParsedExercise[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const addExercise = useWorkoutStore(s => s.addExercise);
  const createRoutine = useWorkoutStore(s => s.createRoutine);
  const existingExercises = useWorkoutStore(s => s.exercises);

  const handlePickCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/csv'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      setIsProcessing(true);
      const fileUri = result.assets[0].uri;
      const response = await fetch(fileUri);
      const text = await response.text();

      const parsed = await parseRoutineCSV(text);
      if (parsed.length === 0) {
        Alert.alert('Error', 'No exercises found in CSV. Make sure it has an Exercise column.');
      } else {
        setParsedExercises(parsed);
        if (!routineName) {
          setRoutineName(result.assets[0].name.replace('.csv', ''));
        }
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Parse Error', 'Failed to read the CSV file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleParseText = () => {
    if (!bulkText.trim()) return;
    const parsed = parseRoutineTextBulk(bulkText);
    if (parsed.length === 0) {
      Alert.alert('Error', 'Could not extract any exercises. Format example: Bench Press 3x10');
    } else {
      setParsedExercises(parsed);
    }
  };

  const handleSaveRoutine = async () => {
    if (!routineName.trim()) {
      Alert.alert('Missing Name', 'Please give your routine a name.');
      return;
    }

    if (parsedExercises.length === 0) {
      Alert.alert('Empty', 'No exercises found to import.');
      return;
    }

    setIsProcessing(true);

    try {
      const routineDataToSave: { exerciseId: number; sets: number; reps: number }[] = [];

      for (const item of parsedExercises) {
        // Find existing exercise (case insensitive)
        let ex = existingExercises.find(e => e.name.toLowerCase() === item.name.toLowerCase());
        
        // If not found, create a new custom exercise on the fly
        if (!ex) {
          ex = await addExercise({
            name: item.name,
            muscleGroup: 'Other',
            type: 'Other',
          });
        }

        routineDataToSave.push({
          exerciseId: ex.id,
          sets: item.targetSets,
          reps: item.targetReps,
        });
      }

      await createRoutine(routineName, routineDataToSave);
      Alert.alert('Success!', `Routine '${routineName}' created with ${routineDataToSave.length} exercises.`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to save routine to database.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const templateContent = `Exercise Name,Sets,Reps\nBench Press,3,10\nIncline Dumbbell Press,3,12\nChest Flyes,4,15\nOverhead Tricep Extension,3,12\nTricep Pushdowns,3,15`;
      const fileUri = FileSystem.documentDirectory + 'Routine_Template.csv';
      
      await FileSystem.writeAsStringAsync(fileUri, templateContent, {
        encoding: 'utf8',
      });

      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Error', 'Sharing is not available on this device');
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Download Routine Template',
        UTI: 'public.comma-separated-values-text'
      });
    } catch (e) {
      console.error('Error generating template:', e);
      Alert.alert('Error', 'Failed to generate template file.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          style={[styles.backBtn, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text.primary }]}>Import routine</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
          <Text style={[styles.label, { color: colors.text.tertiary }]}>Routine name</Text>
          <TextInput
            style={[styles.input, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
            placeholder="e.g. Push Day Heavy"
            placeholderTextColor={colors.text.tertiary}
            value={routineName}
            onChangeText={setRoutineName}
          />
        </View>

        {parsedExercises.length === 0 ? (
          <>
            <TouchableOpacity 
              style={[styles.uploadBox, { borderColor: colors.tint.accentBorder, backgroundColor: colors.background.card }]}
              onPress={handlePickCSV}
            >
              <View style={[styles.uploadIcon, { backgroundColor: colors.tint.accentBg }]}>
                <Ionicons name="document-text-outline" size={24} color={colors.tint.accentText} />
              </View>
              <Text style={[styles.uploadTitle, { color: colors.text.primary }]}>Upload CSV file</Text>
              <Text style={[styles.uploadSub, { color: colors.text.tertiary }]}>Format: Exercise, Sets, Reps</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.downloadBtn, { backgroundColor: colors.background.elevated }]}
              onPress={handleDownloadTemplate}
            >
              <Ionicons name="download-outline" size={20} color={colors.tint.accentText} />
              <Text style={[styles.secondaryBtnText, { color: colors.text.primary }]}>Download CSV template</Text>
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border.primary }]} />
              <Text style={[styles.dividerText, { color: colors.text.tertiary }]}>Or paste text</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border.primary }]} />
            </View>

            <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
              <TextInput
                style={[styles.textArea, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                placeholder="Bench Press 3x10&#10;Squats 4 sets 8 reps"
                placeholderTextColor={colors.text.tertiary}
                multiline
                numberOfLines={6}
                value={bulkText}
                onChangeText={setBulkText}
                textAlignVertical="top"
              />
              <TouchableOpacity style={[styles.parseBtn, { backgroundColor: colors.tint.accentBg }]} onPress={handleParseText}>
                <Text style={[styles.secondaryBtnText, { color: colors.tint.accentText }]}>Parse text</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={[styles.previewCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.previewHeader}>
              <Text style={[styles.previewTitle, { color: colors.text.primary }]}>Preview ({parsedExercises.length} exercises)</Text>
              <TouchableOpacity style={[styles.resetBtn, { backgroundColor: colors.background.elevated }]} onPress={() => setParsedExercises([])}>
                <Text style={[styles.secondaryBtnText, { color: colors.tint.accentText }]}>Reset</Text>
              </TouchableOpacity>
            </View>
            
            {parsedExercises.map((ex, idx) => (
              <View key={idx} style={[styles.previewRow, { borderTopColor: colors.border.primary }]}>
                <Text style={[styles.previewExName, { color: colors.text.primary }]}>{ex.name}</Text>
                <Text style={[styles.previewExTarget, { color: colors.text.secondary }]}>{ex.targetSets} × {ex.targetReps}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {parsedExercises.length > 0 && (
        <View style={[styles.footer, { backgroundColor: colors.background.secondary, borderTopColor: colors.border.primary }]}>
          <TouchableOpacity 
            style={[styles.saveBtn, { backgroundColor: colors.accent.primary, opacity: isProcessing ? 0.7 : 1 }]}
            onPress={handleSaveRoutine}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color={colors.text.inverse} />
            ) : (
              <Text style={[styles.saveBtnText, { color: colors.text.inverse }]}>Save routine</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 8 },
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
  scrollContent: { padding: 20, paddingTop: 12, paddingBottom: 120 },
  card: { padding: 16, borderRadius: 24, borderWidth: 1, marginBottom: 14 },
  label: { fontSize: 13, marginBottom: 8, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 16, minHeight: 50, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  uploadBox: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 24, padding: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  uploadIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  downloadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 24 },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' },
  uploadTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, marginTop: 12 },
  uploadSub: { fontSize: 13, marginTop: 2 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { paddingHorizontal: 14, fontSize: 13, fontWeight: '500' },
  textArea: { borderWidth: 1, borderRadius: 16, padding: 14, fontSize: 16, minHeight: 130 },
  parseBtn: { marginTop: 12, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  previewCard: { padding: 16, borderRadius: 24, borderWidth: 1, marginBottom: 14 },
  previewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 },
  previewTitle: { flex: 1, fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  resetBtn: { height: 44, paddingHorizontal: 18, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1 },
  previewExName: { flex: 1, fontSize: 16, fontWeight: '600' },
  previewExTarget: { fontFamily: fonts.heading, fontSize: 15 },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, borderTopWidth: 1 },
  saveBtn: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontSize: 16, fontWeight: '700' }
});
