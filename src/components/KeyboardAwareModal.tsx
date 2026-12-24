import React, { ReactNode } from 'react';
import {
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from 'react-native';
import { KeyboardAvoider } from './KeyboardAvoider';

interface KeyboardAwareModalProps {
    children: ReactNode;
    overlayStyle?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
    keyboardVerticalOffset?: number;
}

export function KeyboardAwareModal({
    children,
    overlayStyle,
    contentStyle,
    keyboardVerticalOffset = 0,
}: KeyboardAwareModalProps) {
    return (
        <KeyboardAvoider
            keyboardVerticalOffset={keyboardVerticalOffset}
            style={[styles.overlay, overlayStyle]}
        >
            <View style={contentStyle}>
                {children}
            </View>
        </KeyboardAvoider>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
    },
});
