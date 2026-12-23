'use no memo'; // the widget library cannot render components changed by the React Compiler

import React from 'react';
import { format } from 'date-fns';
import { requestWidgetUpdate, WidgetTaskHandlerProps } from 'react-native-android-widget';
import { getDatabase } from '../db/database';
import { FitnessWidget } from './FitnessWidget';

/** Runs outside the app (no stores), so it reads today's food straight from the database. */
async function todaysWidget() {
  let totals = { calories: 0, protein: 0, carbs: 0, fats: 0 };
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<typeof totals>(
      `SELECT COALESCE(SUM(calories), 0) as calories, COALESCE(SUM(protein), 0) as protein,
              COALESCE(SUM(carbs), 0) as carbs, COALESCE(SUM(fats), 0) as fats
       FROM nutrition_logs WHERE date LIKE ? AND user_id = (SELECT id FROM users LIMIT 1)`,
      [`${format(new Date(), 'yyyy-MM-dd')}%`]
    );
    if (row) totals = row;
  } catch {
    // The app has not been opened yet, so there is no database
  }
  return (
    <FitnessWidget
      calories={Math.round(totals.calories)}
      protein={Math.round(totals.protein)}
      carbs={Math.round(totals.carbs)}
      fats={Math.round(totals.fats)}
    />
  );
}

export async function widgetTaskHandler({ renderWidget }: WidgetTaskHandlerProps) {
  renderWidget(await todaysWidget());
}

/** Call after food changes so the home screen shows it at once. */
export function refreshWidget() {
  requestWidgetUpdate({ widgetName: 'FitnessWidget', renderWidget: todaysWidget }).catch(() => {});
}
