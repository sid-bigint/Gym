import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface BrandMarkProps {
    size?: number;
    color?: string;
}

/** The Atheon logo: three stacked arrows rising to a peak. Same shape as assets/images/logoicon.png. */
export function BrandMark({ size = 72, color = '#F5F7FA' }: BrandMarkProps) {
    return (
        <Svg width={size} height={size} viewBox="207 212 610 610" accessibilityLabel="Atheon logo">
            <Path
                d="M392 364.4 512 290 632 364.4M327 544.7 512 430 697 544.7M262 745 512 590 762 745"
                fill="none"
                stroke={color}
                strokeWidth={84}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </Svg>
    );
}
