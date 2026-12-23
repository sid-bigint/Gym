'use no memo'; // the widget library cannot render components changed by the React Compiler

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export function FitnessWidget({ calories, protein, carbs, fats }: any) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#14181D',
        borderRadius: 24,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text="TODAY'S FOOD"
        style={{ fontSize: 12, color: '#F5F7FA', fontWeight: 'bold' }}
      />
      
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', marginTop: 12, alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
          <TextWidget text={`${calories}`} style={{ fontSize: 28, color: '#FFFFFF', fontWeight: 'bold' }} />
          <TextWidget text="kcal eaten" style={{ fontSize: 12, color: '#94A3B8' }} />
        </FlexWidget>

        <FlexWidget style={{ flex: 1, flexDirection: 'column', alignItems: 'flex-end' }}>
          <TextWidget text={`P: ${protein}g`} style={{ fontSize: 12, color: '#FF7A90', fontWeight: 'bold' }} />
          <TextWidget text={`C: ${carbs}g`} style={{ fontSize: 12, color: '#F5C542', fontWeight: 'bold' }} />
          <TextWidget text={`F: ${fats}g`} style={{ fontSize: 12, color: '#6EA8FF', fontWeight: 'bold' }} />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          marginTop: 16,
          backgroundColor: '#F5F7FA',
          borderRadius: 12,
          padding: 8,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'com.gymnative.app://nutrition/add' }}
      >
        <TextWidget text="+ LOG MEAL" style={{ fontSize: 12, color: '#14181D', fontWeight: 'bold' }} />
      </FlexWidget>
    </FlexWidget>
  );
}
