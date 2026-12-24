import React, { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface KeyboardAvoiderProps {
    children: ReactNode;
    /** Must fill its parent (flex: 1): the space for the keyboard is made inside it. */
    style?: StyleProp<ViewStyle>;
    keyboardVerticalOffset?: number;
}

/**
 * Keeps its content above the keyboard.
 *
 * React Native's KeyboardAvoidingView works out its new height from its own current height. On Android that
 * left a gap when the keyboard closed, and in pop-ups it kept bouncing between two sizes (endless flicker).
 * Here the outer view never changes size, only its bottom padding does, so there is nothing to bounce.
 */
export function KeyboardAvoider({ children, style, keyboardVerticalOffset = 0 }: KeyboardAvoiderProps) {
    const view = useRef<View>(null);
    /** Top edge of the open keyboard, null when it is closed. */
    const keyboardTop = useRef<number | null>(null);
    const [space, setSpace] = useState(0);

    const update = useCallback(() => {
        if (keyboardTop.current === null) {
            setSpace(0);
            return;
        }
        view.current?.measureInWindow((_x, y, _width, height) => {
            if (keyboardTop.current === null) return; // closed while measuring
            setSpace(Math.max(0, Math.round(y + height - keyboardTop.current + keyboardVerticalOffset)));
        });
    }, [keyboardVerticalOffset]);

    useEffect(() => {
        if (Platform.OS === 'ios') return;
        const show = Keyboard.addListener('keyboardDidShow', event => {
            keyboardTop.current = event.endCoordinates.screenY;
            update();
        });
        const hide = Keyboard.addListener('keyboardDidHide', () => {
            keyboardTop.current = null;
            setSpace(0);
        });
        return () => {
            show.remove();
            hide.remove();
        };
    }, [update]);

    if (Platform.OS === 'ios') {
        return (
            <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={keyboardVerticalOffset} style={style}>
                {children}
            </KeyboardAvoidingView>
        );
    }

    const flat = StyleSheet.flatten(style) ?? {};
    const own = Number(flat.paddingBottom ?? flat.paddingVertical ?? flat.padding ?? 0) || 0;
    return (
        <View ref={view} collapsable={false} onLayout={update} style={[style, space > 0 && { paddingBottom: own + space }]}>
            {children}
        </View>
    );
}
